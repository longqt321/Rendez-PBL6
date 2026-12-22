import argparse
import json
import os
import numpy as np

from prstem_lib import (
    load_prstem,
    build_index,
    build_region_data,
    prepare_examples,
    build_place_csr,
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


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--repo", default=os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..")))
    ap.add_argument("--model", default=None)
    ap.add_argument("--out", default=None)
    ap.add_argument("--groups", type=int, default=500)
    ap.add_argument("--seed", type=int, default=42)
    ap.add_argument("--bootstrap", type=int, default=10000)
    args = ap.parse_args()

    repo = args.repo
    prep_dir = os.path.join(repo, "backend/data/external/prstem")
    model_path = args.model or os.path.join(repo, "backend/data/models/pr-stem.json")
    out_path = args.out or os.path.join(repo, "backend/data/eval/pr-stem-group-eval.json")

    places, trips, meta = load_prstem(prep_dir)
    D = int(meta.get("D", 8192)) if meta else 8192
    id_to_idx, place_tokens, place_regions, region_to_indices = build_index(places, D)
    region_data = build_region_data(region_to_indices, place_tokens)
    test_examples, _ = prepare_examples([t for t in trips if t.get("split") == "test"], id_to_idx, place_regions, region_data, place_tokens, D)
    train_examples, _ = prepare_examples([t for t in trips if t.get("split") == "train"], id_to_idx, place_regions, region_data, place_tokens, D)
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

    test_by_region = {}
    for idx, ex in enumerate(test_examples):
        if ex.get("user_id") is None:
            continue
        test_by_region.setdefault(ex["dest_region"], []).append(idx)
    regions = sorted([r for r, ids in test_by_region.items() if len(ids) >= 3])
    if not regions:
        raise SystemExit("no test regions with >=3 examples")

    rng = np.random.default_rng(args.seed)
    groups = []
    attempts = 0
    while len(groups) < args.groups and attempts < args.groups * 50:
        attempts += 1
        reg = regions[int(rng.integers(0, len(regions)))]
        pool = test_by_region[reg]
        k = int(rng.integers(3, 6))
        order = rng.permutation(len(pool))[: min(k * 4, len(pool))]
        chosen = []
        seen_users = set()
        for pos in order:
            ei = pool[int(pos)]
            uid = test_examples[ei].get("user_id")
            if uid in seen_users:
                continue
            seen_users.add(uid)
            chosen.append(ei)
            if len(chosen) == k:
                break
        if len(chosen) < 3:
            continue
        groups.append({"dest_region": reg, "members": chosen})

    pos_lookup_by_region = {}
    for reg in regions:
        indices = region_to_indices[reg]
        pos_lookup_by_region[reg] = {int(g): i for i, g in enumerate(indices)}

    member_logits = {}
    member_vectors = {}
    for result_group in groups:
        for ei in result_group["members"]:
            if ei in member_logits:
                continue
            ex = test_examples[ei]
            x = dense_user_vector(ex)
            member_vectors[ei] = x
            indices = region_to_indices[ex["dest_region"]]
            member_logits[ei] = score_dense(x, indices)

    method_names = ["average_user_vector", "least_misery", "nash_adaptive", "popularity", "prior_only", "random"]
    metrics_by_method = {m: {"recall@10": [], "ndcg@10": [], "mrr@10": []} for m in method_names}
    dispersions = []
    strategy_counts = {"aligned": 0, "balanced": 0, "conflict": 0}
    sizes = []
    rng_eval = np.random.default_rng(args.seed + 1)

    for g in groups:
        reg = g["dest_region"]
        indices = region_to_indices[reg]
        lookup = pos_lookup_by_region[reg]
        members = g["members"]
        sizes.append(len(members))
        pos_global = set()
        for ei in members:
            for gi in test_examples[ei]["pos_idx"]:
                if int(gi) in lookup:
                    pos_global.add(int(gi))
        pos_local = np.asarray(sorted(lookup[gi] for gi in pos_global), dtype=np.int64)

        vecs = []
        for ei in members:
            x = member_vectors[ei].copy()
            s = x.sum()
            if s > 0:
                x = x / s
            vecs.append(x)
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
        dispersions.append(dispersion)
        if dispersion < 0.25:
            strategy = "aligned"
        elif dispersion < 0.55:
            strategy = "balanced"
        else:
            strategy = "conflict"
        strategy_counts[strategy] += 1

        sig_list = np.vstack([sigmoid(member_logits[ei] / temp) for ei in members])
        s_avg = sig_list.mean(axis=0)
        s_nash = np.exp(np.mean(np.log(sig_list + 0.05), axis=0))
        s_least = sig_list.min(axis=0)
        if strategy == "aligned":
            adaptive = 0.7 * s_avg + 0.3 * s_nash
        elif strategy == "balanced":
            adaptive = 0.4 * s_avg + 0.4 * s_nash + 0.2 * s_least
        else:
            adaptive = 0.25 * s_avg + 0.35 * s_nash + 0.4 * s_least

        pop_scores = np.asarray(place_csr[indices].dot(df)).ravel()
        prior_scores = prior_all[indices]
        rand_scores = rng_eval.random(len(indices))

        method_scores = {
            "average_user_vector": score_dense(avg_vec, indices),
            "least_misery": score_dense(min_vec, indices),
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

    n_groups = len(groups)
    boot_rng = np.random.default_rng(args.seed)
    boot_idx = boot_rng.integers(0, n_groups, size=(args.bootstrap, n_groups), dtype=np.int32)
    summary = {}
    for m in method_names:
        entry = {}
        for metric in ("recall@10", "ndcg@10", "mrr@10"):
            entry[metric] = bootstrap_ci(metrics_by_method[m][metric], boot_idx)
        summary[m] = entry

    disp_arr = np.asarray(dispersions, dtype=np.float64)
    output = {
        "protocol": {
            "purpose": "group simulation evaluation for GCE",
            "model_path": os.path.relpath(model_path, repo),
            "n_test_examples": len(test_examples),
            "n_groups": n_groups,
            "group_size_sampling": "uniform integer 3..5 via numpy default_rng(seed)",
            "group_constraints": "members from same dest_region, distinct user_id, sampled from test trips",
            "seed": args.seed,
            "bootstrap": {"n": args.bootstrap, "seed": args.seed, "ci": "percentile 95 over groups"},
            "group_positive_definition": "union of member positives in the dest_region",
            "metrics": ["recall@10", "ndcg@10", "mrr@10"],
            "methods": {
                "average_user_vector": "L1-normalized mean of member user vectors, scored by PR-STEM v2",
                "least_misery": "elementwise min of normalized member user vectors (fallback average), scored by PR-STEM v2",
                "nash_adaptive": "per-place sigmoid satisfaction with adaptive mean/nash/least-misery weights by dispersion",
                "popularity": "sum of train-region place token document frequencies over place tokens (no test region labels)",
                "prior_only": "PR-STEM prior head only",
                "random": "uniform random scores",
            },
            "dispersion_definition": "mean pairwise cosine distance between L1-normalized member user vectors; thresholds aligned<0.25, balanced<0.55, else conflict",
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
    }
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(output, f, indent=2)
    for m in method_names:
        print(m, json.dumps(summary[m]))
    print("dispersion", json.dumps(output["group_stats"]["dispersion"]))
    print("saved", out_path)


if __name__ == "__main__":
    main()
