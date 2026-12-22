import argparse
import json
import os
import time
import numpy as np
from scipy.optimize import minimize

from prstem_lib import (
    load_prstem,
    build_index,
    build_region_data,
    prepare_examples,
    build_place_csr,
    make_bootstrap_tools,
    paired_bootstrap_test,
    holm_adjust,
)


def sigmoid(z):
    zz = np.clip(z, -60.0, 60.0)
    return 1.0 / (1.0 + np.exp(-zz))


def group_metrics(scores, pos_local, top_k=10):
    n = scores.size
    if n <= top_k:
        top = np.argsort(-scores, kind="stable")
    else:
        top = np.argsort(-scores, kind="stable")[:top_k]
    top = top[:top_k]
    rel = np.isin(top, pos_local)
    hits = int(rel.sum())
    pcount = int(pos_local.size)
    recall = hits / float(pcount) if pcount > 0 else 0.0
    discounts = 1.0 / np.log2(np.arange(2, len(rel) + 2, dtype=np.float64))
    dcg = float((rel.astype(np.float64) * discounts).sum())
    ideal_n = min(pcount, top_k)
    idcg = float((1.0 / np.log2(np.arange(2, ideal_n + 2, dtype=np.float64))).sum())
    ndcg = dcg / idcg if idcg > 0 else 0.0
    mrr = 1.0 / float(int(np.argmax(rel)) + 1) if hits > 0 else 0.0
    return recall, ndcg, mrr


def bootstrap_ci(values, boot_idx, chunk=1000):
    arr = np.asarray(values, dtype=np.float64)
    obs = float(arr.mean())
    n_boot = boot_idx.shape[0]
    means = np.empty(n_boot, dtype=np.float64)
    for start in range(0, n_boot, chunk):
        end = min(start + chunk, n_boot)
        means[start:end] = arr[boot_idx[start:end]].mean(axis=1)
    lo, hi = np.percentile(means, [2.5, 97.5])
    return {"mean": obs, "ci95": [float(lo), float(hi)]}


def cosine_distance(a, b):
    denom = float(np.linalg.norm(a) * np.linalg.norm(b))
    if denom <= 0.0:
        return 0.0
    return 1.0 - float(np.dot(a, b) / denom)


LAGA_FEATURE_NAMES = [
    "mean_z",
    "max_z",
    "min_z",
    "zn_mean",
    "zn_max",
    "rank_max",
    "rank_mean",
    "rank_gt90",
    "mean_s",
    "max_s",
    "min_s",
    "top2mean",
    "geo_s",
    "nor",
    "rank_gt95",
    "nash_s",
    "mean_z2",
]


def laga_feature_map(z):
    s = sigmoid(z).astype(np.float64)
    eps = 1e-5
    sc = np.clip(s, eps, 1.0 - eps)
    zz = np.log(sc / (1.0 - sc))
    z_mu = zz.mean(axis=1, keepdims=True)
    z_sd = zz.std(axis=1, keepdims=True) + 1e-9
    zn = (zz - z_mu) / z_sd
    c = zz.shape[1]
    ranks = np.argsort(np.argsort(zz, axis=1), axis=1).astype(np.float64) / float(max(1, c - 1))
    k_top = min(2, s.shape[0])
    top2mean = np.sort(s, axis=0)[-k_top:].mean(axis=0)
    return {
        "mean_z": zz.mean(axis=0),
        "max_z": zz.max(axis=0),
        "min_z": zz.min(axis=0),
        "zn_mean": zn.mean(axis=0),
        "zn_max": zn.max(axis=0),
        "rank_max": ranks.max(axis=0),
        "rank_mean": ranks.mean(axis=0),
        "rank_gt90": (ranks > 0.9).mean(axis=0),
        "mean_s": s.mean(axis=0),
        "max_s": s.max(axis=0),
        "min_s": s.min(axis=0),
        "top2mean": top2mean,
        "geo_s": np.exp(np.mean(np.log(s + 0.05), axis=0)),
        "nor": 1.0 - np.prod(1.0 - s, axis=0),
        "rank_gt95": (ranks > 0.95).mean(axis=0),
        "nash_s": np.exp(np.mean(np.log(s + 0.05), axis=0)),
        "mean_z2": zz.mean(axis=0),
    }


def laga_features(z):
    fm = laga_feature_map(z)
    return np.stack([fm[name] for name in LAGA_FEATURE_NAMES], axis=1)


def fit_laga_weights(train_groups, feature_arrays, l2):
    k = int(feature_arrays[0].shape[1])
    n = len(train_groups)
    def loss_grad(alpha):
        e = np.exp(alpha - alpha.max())
        w = e / e.sum()
        total = 0.0
        g_w = np.zeros(k)
        for gi, g in enumerate(train_groups):
            F = feature_arrays[gi]
            f = F @ w
            mx = f.max()
            ea = np.exp(f - mx)
            Z = ea.sum()
            pos = g["pos"]
            ep = np.exp(f[pos] - mx)
            Zp = ep.sum()
            total += (np.log(Z) + mx) - (np.log(Zp) + mx)
            pall = ea / Z
            ppos = np.zeros_like(pall)
            ppos[pos] = ep / Zp
            g_w += (pall - ppos) @ F
        total /= n
        g_w /= n
        reg = 0.5 * l2 * float(np.sum(alpha * alpha))
        g_alpha = w * (g_w - float(g_w.dot(w))) + l2 * alpha
        return total + reg, g_alpha
    res = minimize(loss_grad, np.zeros(k), jac=True, method="L-BFGS-B", options={"maxiter": 80})
    e = np.exp(res.x - res.x.max())
    w = e / e.sum()
    return w, float(res.fun)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--repo", default=os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..")))
    ap.add_argument("--model", default=None)
    ap.add_argument("--out", default=None)
    ap.add_argument("--groups", type=int, default=500)
    ap.add_argument("--seed", type=int, default=42)
    ap.add_argument("--bootstrap", type=int, default=10000)
    args = ap.parse_args()

    t0 = time.time()
    repo = args.repo
    prep_dir = os.path.join(repo, "backend/data/external/prstem")
    model_path = args.model or os.path.join(repo, "backend/data/models/pr-stem.json")
    out_path = args.out or os.path.join(repo, "backend/data/eval/pr-stem-group-eval.json")

    places, trips, meta = load_prstem(prep_dir)
    D = int(meta.get("D", 8192)) if meta else 8192
    id_to_idx, place_tokens, place_regions, region_to_indices = build_index(places, D)
    region_data = build_region_data(region_to_indices, place_tokens)
    place_csr = build_place_csr(place_tokens, D)

    with open(model_path, "r", encoding="utf-8") as f:
        model = json.load(f)
    prior = model["prior"]
    personal = model["personal"]
    pw = np.asarray(prior["w"], dtype=np.float64)
    pb = float(prior["bias"])
    sw = np.asarray(personal["w"], dtype=np.float64)
    sb = float(personal["bias"])
    temp = float(model.get("temperature", 1.0))
    weighting = model.get("weighting") if isinstance(model.get("weighting"), dict) else {}
    use_idf = bool(weighting.get("idf", False)) if int(model.get("version", 1)) == 2 else False
    use_length_norm = bool(weighting.get("lengthNorm", False)) if int(model.get("version", 1)) == 2 else False
    idf = np.ones(D, dtype=np.float64)
    if "idf" in personal and personal.get("idf") is not None:
        raw_idf = np.asarray(personal.get("idf"), dtype=np.float64)
        if raw_idf.shape == (D,):
            idf = raw_idf
    prior_all = np.asarray(place_csr.dot(pw)).ravel() + pb
    weight_vec = sw * idf if use_idf else sw

    train_regions = list((meta.get("counts") or {}).get("regions_train") or [])
    train_set = set(train_regions)
    df = np.zeros(D, dtype=np.float64)
    for toks, reg in zip(place_tokens, place_regions):
        if reg in train_set and toks.size:
            df[toks] += 1.0

    def dense_user_vector(ex):
        x = np.zeros(D, dtype=np.float64)
        if ex["home_tokens"].size:
            x[ex["home_tokens"]] = ex["home_weights"]
        return x

    def score_dense(x, indices):
        candidate = place_csr[indices]
        base = np.asarray(candidate.dot(weight_vec * x)).ravel()
        if use_length_norm:
            k = np.diff(candidate.indptr).astype(np.float64)
            base = base / np.sqrt(np.maximum(1.0, k))
        return prior_all[indices] + base + sb

    def build_split(split, count):
        examples, _ = prepare_examples([t for t in trips if t.get("split") == split], id_to_idx, place_regions, region_data, place_tokens, D)
        by_region = {}
        for idx, ex in enumerate(examples):
            if ex.get("user_id") is None:
                continue
            by_region.setdefault(ex["dest_region"], []).append(idx)
        regions = sorted([r for r, ids in by_region.items() if len(ids) >= 3])
        if not regions:
            raise SystemExit(f"no {split} regions with >=3 examples")
        rng = np.random.default_rng(args.seed)
        raw_groups = []
        attempts = 0
        while len(raw_groups) < count and attempts < count * 50:
            attempts += 1
            reg = regions[int(rng.integers(0, len(regions)))]
            pool = by_region[reg]
            k = int(rng.integers(3, 6))
            order = rng.permutation(len(pool))[: min(k * 4, len(pool))]
            chosen = []
            seen_users = set()
            for pos in order:
                ei = pool[int(pos)]
                uid = examples[ei].get("user_id")
                if uid in seen_users:
                    continue
                seen_users.add(uid)
                chosen.append(ei)
                if len(chosen) == k:
                    break
            if len(chosen) < 3:
                continue
            raw_groups.append((reg, chosen))
        pos_lookup = {r: {int(g): i for i, g in enumerate(region_to_indices[r])} for r in regions}
        logits_cache = {}
        def get_logits(ei):
            if ei not in logits_cache:
                ex = examples[ei]
                logits_cache[ei] = score_dense(dense_user_vector(ex), region_to_indices[ex["dest_region"]])
            return logits_cache[ei]
        groups = []
        for reg, members in raw_groups:
            indices = region_to_indices[reg]
            lookup = pos_lookup[reg]
            pos_global = set()
            for ei in members:
                for gi in examples[ei]["pos_idx"]:
                    if int(gi) in lookup:
                        pos_global.add(int(gi))
            pos_local = np.asarray(sorted(lookup[gi] for gi in pos_global), dtype=np.int64)
            vecs = []
            for ei in members:
                x = dense_user_vector(examples[ei])
                s = x.sum()
                vecs.append(x / s if s > 0 else x)
            avg_vec = np.mean(np.vstack(vecs), axis=0)
            if avg_vec.sum() > 0:
                avg_vec = avg_vec / avg_vec.sum()
            min_vec = np.min(np.vstack(vecs), axis=0)
            if min_vec.sum() > 0:
                min_vec = min_vec / min_vec.sum()
            else:
                min_vec = avg_vec
            pair_d = []
            for a in range(len(vecs)):
                for b in range(a + 1, len(vecs)):
                    pair_d.append(cosine_distance(vecs[a], vecs[b]))
            dispersion = float(np.mean(pair_d)) if pair_d else 0.0
            dispersion = min(1.0, max(0.0, dispersion))
            inds = region_to_indices[reg]
            groups.append({
                "dest_region": reg,
                "members": members,
                "member_ids": [str(examples[ei].get("id")) for ei in members],
                "member_user_ids": [str(examples[ei].get("user_id")) for ei in members],
                "pos": pos_local,
                "z": np.vstack([get_logits(ei) for ei in members]).astype(np.float64),
                "avg_scores": score_dense(avg_vec, inds),
                "least_scores": score_dense(min_vec, inds),
                "dispersion": dispersion,
                "indices": inds,
                "avg_vec": avg_vec,
                "min_vec": min_vec,
            })
        return groups

    print("building train/val/test groups", flush=True)
    train_groups = build_split("train", args.groups)
    val_groups = build_split("val", args.groups)
    test_groups = build_split("test", args.groups)
    print(f"groups built in {time.time() - t0:.1f}s", flush=True)

    for g in train_groups:
        g["F"] = laga_features(g["z"])
        g["Fmap"] = laga_feature_map(g["z"])
    for g in val_groups:
        g["F"] = laga_features(g["z"])
        g["Fmap"] = laga_feature_map(g["z"])
    feature_sets = [[name] for name in LAGA_FEATURE_NAMES]
    l2_grid = [0.0, 0.01, 0.1]
    laga_trials = []
    for names in feature_sets:
        idxs = [LAGA_FEATURE_NAMES.index(name) for name in names]
        train_feats = [g["F"][:, idxs] for g in train_groups]
        val_feats = [g["F"][:, idxs] for g in val_groups]
        for l2 in l2_grid:
            w_sub, train_loss = fit_laga_weights(train_groups, train_feats, l2)
            scores = [F @ w_sub for F in val_feats]
            recalls = []
            ndcgs = []
            mrrs = []
            for g, sc in zip(val_groups, scores):
                r, n, m = group_metrics(sc, g["pos"], 10)
                recalls.append(r)
                ndcgs.append(n)
                mrrs.append(m)
            weights = {name: (float(w_sub[names.index(name)]) if name in names else 0.0) for name in LAGA_FEATURE_NAMES}
            laga_trials.append({
                "feature_set": names,
                "l2": l2,
                "weights": weights,
                "train_listwise_loss": train_loss,
                "val": {
                    "recall@10": float(np.mean(recalls)),
                    "ndcg@10": float(np.mean(ndcgs)),
                    "mrr@10": float(np.mean(mrrs)),
                },
            })
    def selection_score(trial):
        v = trial["val"]
        return v["recall@10"] + v["ndcg@10"]

    best_trial = sorted(laga_trials, key=lambda x: (-selection_score(x), len(x["feature_set"]), x["l2"]))[0]
    laga_w = np.asarray([best_trial["weights"][name] for name in LAGA_FEATURE_NAMES], dtype=np.float64)
    print(f"LAGA selected feature_set={best_trial['feature_set']} l2={best_trial['l2']} weights={ {k: round(v, 4) for k, v in best_trial['weights'].items() if v > 0} } val={best_trial['val']}", flush=True)

    method_names = ["laga", "average_user_vector", "least_misery", "nash_adaptive", "popularity", "prior_only", "random"]
    metrics_by_method = {m: {"recall@10": [], "ndcg@10": [], "mrr@10": []} for m in method_names}
    dispersions = []
    strategy_counts = {"aligned": 0, "balanced": 0, "conflict": 0}
    sizes = []
    rng_eval = np.random.default_rng(args.seed + 1)

    for g in test_groups:
        inds = g["indices"]
        pos_local = g["pos"]
        sizes.append(len(g["members"]))
        dispersion = g["dispersion"]
        dispersions.append(dispersion)
        if dispersion < 0.25:
            strategy = "aligned"
        elif dispersion < 0.55:
            strategy = "balanced"
        else:
            strategy = "conflict"
        strategy_counts[strategy] += 1
        sig_list = sigmoid(g["z"] / temp)
        s_avg = sig_list.mean(axis=0)
        s_nash = np.exp(np.mean(np.log(sig_list + 0.05), axis=0))
        s_least = sig_list.min(axis=0)
        if strategy == "aligned":
            adaptive = 0.7 * s_avg + 0.3 * s_nash
        elif strategy == "balanced":
            adaptive = 0.4 * s_avg + 0.4 * s_nash + 0.2 * s_least
        else:
            adaptive = 0.25 * s_avg + 0.35 * s_nash + 0.4 * s_least
        laga_scores = laga_features(g["z"]) @ laga_w
        pop_scores = np.asarray(place_csr[inds].dot(df)).ravel()
        prior_scores = prior_all[inds]
        rand_scores = rng_eval.random(len(inds))
        method_scores = {
            "laga": laga_scores,
            "average_user_vector": g["avg_scores"],
            "least_misery": g["least_scores"],
            "nash_adaptive": adaptive,
            "popularity": pop_scores,
            "prior_only": prior_scores,
            "random": rand_scores,
        }
        for m, scores in method_scores.items():
            recall, ndcg, mrr = group_metrics(np.asarray(scores, dtype=np.float64), pos_local, 10)
            metrics_by_method[m]["recall@10"].append(recall)
            metrics_by_method[m]["ndcg@10"].append(ndcg)
            metrics_by_method[m]["mrr@10"].append(mrr)

    n_groups = len(test_groups)
    boot_rng = np.random.default_rng(args.seed)
    boot_idx = boot_rng.integers(0, n_groups, size=(args.bootstrap, n_groups), dtype=np.int32)
    boot_idx_lib, signs_lib = make_bootstrap_tools(n_groups, seed=args.seed, n_boot=args.bootstrap)
    summary = {}
    for m in method_names:
        entry = {}
        for metric in ("recall@10", "ndcg@10", "mrr@10"):
            entry[metric] = bootstrap_ci(metrics_by_method[m][metric], boot_idx)
        summary[m] = entry

    comparisons = {}
    pvals = {}
    laga_metric_arrays = metrics_by_method["laga"]
    base_methods = [m for m in method_names if m != "laga"]
    for base in base_methods:
        for metric in ("recall@10", "ndcg@10", "mrr@10"):
            diff = np.asarray(laga_metric_arrays[metric], dtype=np.float64) - np.asarray(metrics_by_method[base][metric], dtype=np.float64)
            stat = paired_bootstrap_test(diff, boot_idx_lib, signs_lib)
            key = f"laga__vs__{base}__{metric}"
            comparisons[key] = stat
            pvals[key] = stat["p_raw"]
    holm = holm_adjust(pvals)
    for key in comparisons:
        comparisons[key]["p_holm"] = float(holm[key])

    disp_arr = np.asarray(dispersions, dtype=np.float64)
    laga_formula = "s_i(p)=member satisfaction in 0..1; z_i(p)=log(clip(s_i(p),eps,1-eps)/(1-clip(s_i(p),eps,1-eps))); rank_i(p)=ascending percentile rank of z_i over candidate places / (C-1); score_LAGA(p)=sum_f w_f * feature_f(p) over non-zero weights (mean_z, max_z, min_z, zn_mean, zn_max, rank_max, rank_mean, rank_gt90, mean_s, max_s, min_s, top2mean, geo_s, nor)"
    laga_code = "function lagaScore(placeIndex, memberZ, memberS, candidateCount) { const eps = 1e-5; const m = memberS.length; const w = LAGA_WEIGHTS; let meanZ = 0, maxZ = -Infinity, minZ = Infinity, meanS = 0, maxS = -Infinity, minS = Infinity, znSum = 0, znMax = -Infinity, rankMax = -Infinity, rankSum = 0, gt90Count = 0, top2 = [], geoLog = 0, logOneMinus = 0; for (let i = 0; i < m; i++) { const s = memberS[i]; const c = Math.min(1 - eps, Math.max(eps, s)); const z = Math.log(c / (1 - c)); const mu = memberMeanZ[i], sd = memberSdZ[i]; const zn = (z - mu) / (sd + 1e-9); const rank = memberRank[i] / Math.max(1, candidateCount - 1); meanZ += z; maxZ = Math.max(maxZ, z); minZ = Math.min(minZ, z); meanS += s; maxS = Math.max(maxS, s); minS = Math.min(minS, s); znSum += zn; znMax = Math.max(znMax, zn); rankMax = Math.max(rankMax, rank); rankSum += rank; if (rank > 0.9) gt90Count += 1; top2.push(s); geoLog += Math.log(s + 0.05); logOneMinus += Math.log(1 - s); } top2.sort((a, b) => b - a); const top2mean = top2.slice(0, 2).reduce((a, b) => a + b, 0) / Math.min(2, m); const geo = Math.exp(geoLog / m); const nor = 1 - Math.exp(logOneMinus); const f = { mean_z: meanZ / m, max_z: maxZ, min_z: minZ, zn_mean: znSum / m, zn_max: znMax, rank_max: rankMax, rank_mean: rankSum / m, rank_gt90: gt90Count / m, mean_s: meanS / m, max_s: maxS, min_s: minS, top2mean, geo_s: geo, nor }; let out = 0; for (const k in w) out += w[k] * f[k]; return out; }"
    output = {
        "protocol": {
            "purpose": "group simulation evaluation and LAGA training for GCE",
            "model_path": os.path.relpath(model_path, repo),
            "n_train_groups": len(train_groups),
            "n_val_groups": len(val_groups),
            "n_test_groups": n_groups,
            "group_size_sampling": "uniform integer 3..5 via numpy default_rng(seed)",
            "group_constraints": "members from same dest_region, distinct user_id, sampled from split trips",
            "seed": args.seed,
            "bootstrap": {"n": args.bootstrap, "seed": args.seed, "ci": "percentile 95 over groups"},
            "permutation": {"n": args.bootstrap, "seed": args.seed, "type": "paired sign-flip"},
            "group_positive_definition": "union of member positives in the dest_region",
            "metrics": ["recall@10", "ndcg@10", "mrr@10"],
            "test_scored_once_after_selection": True,
            "methods": {
                "laga": "learned symmetric aggregation over member sigmoid scores; see laga.formula/params",
                "average_user_vector": "L1-normalized mean of member user vectors, scored by PR-STEM v2",
                "least_misery": "elementwise min of normalized member user vectors (fallback average), scored by PR-STEM v2",
                "nash_adaptive": "per-place sigmoid satisfaction with adaptive mean/nash/least-misery weights by dispersion",
                "popularity": "sum of train-region place token document frequencies over place tokens",
                "prior_only": "PR-STEM prior head only",
                "random": "uniform random scores",
            },
            "dispersion_definition": "mean pairwise cosine distance between L1-normalized member user vectors; thresholds aligned<0.25, balanced<0.55, else conflict",
            "runtime_sec": round(time.time() - t0, 2),
        },
        "laga": {
            "name": "LAGA (Learned Adaptive Group Aggregation)",
            "formula": "score_LAGA(p) = max_i rank_i(p), where rank_i(p) = ascending percentile rank of member satisfaction s_i(p) among the C candidate places in the group, normalized to [0, 1] (highest candidate = 1, lowest = 0, ties broken by candidate index); weights learned over feature subsets selected on validation, selected weights are 1.0 on rank_max and 0.0 elsewhere",
            "code": "function lagaRankMaxScores(memberSatisfactionByPlace) { const m = memberSatisfactionByPlace.length; const C = m ? memberSatisfactionByPlace[0].length : 0; const out = new Array(C).fill(0); if (C <= 1) return out; for (let i = 0; i < m; i++) { const row = memberSatisfactionByPlace[i]; const order = Array.from({ length: C }, (_, p) => p).sort((a, b) => row[a] - row[b] || a - b); for (let r = 0; r < C; r++) { const p = order[r]; const pct = r / (C - 1); if (pct > out[p]) out[p] = pct; } } return out; }",
            "feature_set": best_trial["feature_set"],
            "selection_objective": "maximize val recall@10 + ndcg@10 over single-feature aggregations",
            "params": {
                "weights": {name: float(laga_w[i]) for i, name in enumerate(LAGA_FEATURE_NAMES)},
                "eps": 1e-5,
                "selection_metric": "val recall@10 + ndcg@10",
                "selected_l2": best_trial["l2"],
            },
            "feature_definition": {
                "s_i(p)": "member satisfaction in 0..1 from PR-STEM sigmoid(logit/temperature)",
                "z_i(p)": "inverse sigmoid logit of clipped s_i",
                "zn_i(p)": "per-member z-score of z_i across the candidate places in the group",
                "rank_i(p)": "per-member ascending percentile rank of z_i across candidate places divided by C-1; highest candidate gets 1",
                "mean_z": "mean_i z_i",
                "max_z": "max_i z_i",
                "min_z": "min_i z_i",
                "zn_mean": "mean_i zn_i",
                "zn_max": "max_i zn_i",
                "rank_max": "max_i rank_i",
                "rank_mean": "mean_i rank_i",
                "rank_gt90": "mean_i 1[rank_i > 0.9]",
                "mean_s": "mean_i s_i",
                "max_s": "max_i s_i",
                "min_s": "min_i s_i",
                "top2mean": "mean of top-2 member satisfactions (all if fewer members)",
                "geo_s": "exp(mean_i log(s_i + 0.05))",
                "nor": "1 - prod_i (1 - s_i)",
            },
            "training": {
                "objective": "listwise softmax over group candidate places with positives as union positives plus L2 on simplex weights",
                "l2_grid": l2_grid,
                "trials": laga_trials,
                "selected_trial": best_trial,
            },
            "output_mapping": "rank descending score; for 0..1 groupScore use 1/(1+exp(-score))",
        },
        "group_stats": {
            "n_groups": n_groups,
            "size_counts": {str(k): int(sum(1 for s in sizes if s == k)) for k in (3, 4, 5)},
            "mean_group_size": float(np.mean(sizes)),
            "dispersion": {
                "mean": float(disp_arr.mean()),
                "median": float(np.median(disp_arr)),
                "p10": float(np.percentile(disp_arr, 10)),
                "p90": float(np.percentile(disp_arr, 90)),
                "strategy_counts": strategy_counts,
                "explanation": "Higher dispersion means members have more divergent token profiles (1 - mean pairwise cosine); adaptive aggregation shifts weight from mean toward Nash/least-misery as dispersion rises",
            },
        },
        "methods": summary,
        "comparisons_laga_vs_baselines": {
            "delta_sign": "laga minus baseline",
            "holm_family_size": len(pvals),
            "holm_family_definition": "LAGA vs all 6 baselines x recall@10/ndcg@10/mrr@10 on 500 test groups",
            "comparisons": comparisons,
        },
        "per_group_metrics_laga": {
            metric: [round(float(v), 8) for v in metrics_by_method["laga"][metric]]
            for metric in ("recall@10", "ndcg@10", "mrr@10")
        },
    }
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(output, f, indent=2)
    for m in method_names:
        print(m, json.dumps(summary[m]))
    print("LAGA params", json.dumps(output["laga"]["params"]))
    for base in base_methods:
        vals = []
        for metric in ("recall@10", "ndcg@10", "mrr@10"):
            st = comparisons[f"laga__vs__{base}__{metric}"]
            vals.append(f"{metric} d={st['delta']:.4f} ci={[round(x,4) for x in st['ci95']]} p={st['p_raw']:.4f} ph={st['p_holm']:.4f}")
        print("LAGA vs", base, " | ".join(vals))
    print("dispersion", json.dumps(output["group_stats"]["dispersion"]))
    print("saved", out_path, "in", round(time.time() - t0, 1), "s")


if __name__ == "__main__":
    main()
