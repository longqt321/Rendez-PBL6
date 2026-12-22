import argparse
import json
import os
import numpy as np
import scipy.sparse as sp


D_DEFAULT = 8192


def load_jsonl(path):
    rows = []
    with open(path, "r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if line:
                rows.append(json.loads(line))
    return rows


def load_data(prep_dir):
    places = load_jsonl(os.path.join(prep_dir, "places.jsonl"))
    trips = load_jsonl(os.path.join(prep_dir, "trips.jsonl"))
    meta = {}
    meta_path = os.path.join(prep_dir, "meta.json")
    if os.path.exists(meta_path):
        with open(meta_path, "r", encoding="utf-8") as f:
            meta = json.load(f)
    D = int(meta.get("D", D_DEFAULT))
    return places, trips, meta, D


def build_index(places, D):
    id_to_idx = {}
    regions = []
    tok_lists = []
    region_to_indices = {}
    for i, p in enumerate(places):
        id_to_idx[p["id"]] = i
        regions.append(p["region"])
        toks = np.asarray(p.get("tokens", []), dtype=np.int64)
        if toks.size:
            toks = np.unique(toks)
            toks = toks[(toks >= 0) & (toks < D)]
        tok_lists.append(toks)
        region_to_indices.setdefault(p["region"], []).append(i)
    region_to_indices = {r: np.asarray(v, dtype=np.int64) for r, v in region_to_indices.items()}
    rows = []
    cols = []
    oob = 0
    raw_dup = 0
    for i, p in enumerate(places):
        raw = p.get("tokens", []) or []
        if len(set(raw)) != len(raw):
            raw_dup += 1
        for t in raw:
            if not (0 <= int(t) < D):
                oob += 1
        if tok_lists[i].size:
            rows.append(np.full(tok_lists[i].size, i, dtype=np.int64))
            cols.append(tok_lists[i])
    if rows:
        row_idx = np.concatenate(rows)
        col_idx = np.concatenate(cols)
    else:
        row_idx = np.zeros(0, dtype=np.int64)
        col_idx = np.zeros(0, dtype=np.int64)
    csr = sp.csr_matrix((np.ones(row_idx.size, dtype=np.float64), (row_idx, col_idx)), shape=(len(places), D))
    stats = {"out_of_range_token_ids": oob, "places_with_duplicate_raw_tokens": raw_dup}
    return id_to_idx, regions, tok_lists, region_to_indices, csr, stats


def prepare_examples(trips, id_to_idx, regions, region_to_indices, split):
    examples = []
    for trip in trips:
        if trip.get("split") != split:
            continue
        dest = trip.get("dest_region")
        if dest not in region_to_indices:
            continue
        pos_idx = []
        seen = set()
        for p in trip.get("positives", []) or []:
            if p in id_to_idx:
                gi = id_to_idx[p]
                if regions[gi] == dest and gi not in seen:
                    seen.add(gi)
                    pos_idx.append(gi)
        if not pos_idx:
            continue
        home_idx = []
        seen_home = set()
        for h in trip.get("home_places", []) or []:
            if h in id_to_idx:
                gi = id_to_idx[h]
                if gi not in seen_home:
                    seen_home.add(gi)
                    home_idx.append(gi)
        examples.append({
            "id": trip.get("id"),
            "user_id": trip.get("user_id"),
            "home_region": trip.get("home_region"),
            "dest_region": dest,
            "home_idx": home_idx,
            "pos_idx": np.asarray(pos_idx, dtype=np.int64),
        })
    return examples


def make_user_csr(examples, tok_lists, D):
    rows = []
    cols = []
    vals = []
    for ei, ex in enumerate(examples):
        if not ex["home_idx"]:
            continue
        all_toks = [tok_lists[gi] for gi in ex["home_idx"] if tok_lists[gi].size]
        if not all_toks:
            continue
        cat = np.concatenate(all_toks)
        uniq, counts = np.unique(cat, return_counts=True)
        w = counts.astype(np.float64)
        w = w / w.sum()
        rows.append(np.full(uniq.size, ei, dtype=np.int64))
        cols.append(uniq)
        vals.append(w)
    if not rows:
        return sp.csr_matrix((len(examples), D), dtype=np.float64)
    return sp.csr_matrix(
        (np.concatenate(vals), (np.concatenate(rows), np.concatenate(cols))),
        shape=(len(examples), D),
        dtype=np.float64,
    )


def validate_model(model, places, D, model_path, tok_stats):
    issues = []
    info = {}
    if not isinstance(model, dict):
        return ["model is not a JSON object"], info
    if model.get("model") != "PR-STEM":
        issues.append(f"unexpected model field: {model.get('model')}")
    version = model.get("version")
    info["version"] = version
    if version not in (1, 2):
        issues.append(f"unsupported model version: {version}")
    if int(model.get("D", -1)) != D:
        issues.append(f"model D {model.get('D')} != data D {D}")
    rank = int(model.get("rank", 0))
    info["rank"] = rank
    if rank < 0:
        issues.append(f"negative rank {rank}")
    temp = float(model.get("temperature", 0.0))
    info["temperature"] = temp
    if not np.isfinite(temp) or temp <= 0:
        issues.append(f"invalid temperature {temp}")

    prior = model.get("prior") or {}
    personal = model.get("personal") or {}
    prior_bias = prior.get("bias")
    personal_bias = personal.get("bias")
    pw = np.asarray(prior.get("w", []), dtype=np.float64)
    sw = np.asarray(personal.get("w", []), dtype=np.float64)
    if pw.shape != (D,):
        issues.append(f"prior.w shape {pw.shape} != ({D},)")
    if sw.shape != (D,):
        issues.append(f"personal.w shape {sw.shape} != ({D},)")
    if prior_bias is None or not np.isfinite(float(prior_bias)):
        issues.append("invalid prior.bias")
    if personal_bias is None or not np.isfinite(float(personal_bias)):
        issues.append("invalid personal.bias")
    for arr_name, arr in [("prior.w", pw), ("personal.w", sw)]:
        if arr.size and not np.all(np.isfinite(arr)):
            issues.append(f"non-finite values in {arr_name}")
    weighting = model.get("weighting") if isinstance(model.get("weighting"), dict) else {}
    use_idf = bool(weighting.get("idf", False)) if version == 2 else False
    use_length_norm = bool(weighting.get("lengthNorm", False)) if version == 2 else False
    info["weighting"] = {"idf": use_idf, "lengthNorm": use_length_norm}
    idf_arr = np.ones(D, dtype=np.float64)
    if "idf" in personal and personal.get("idf") is not None:
        idf_arr = np.asarray(personal.get("idf", []), dtype=np.float64)
        if idf_arr.shape != (D,):
            issues.append(f"personal.idf shape {idf_arr.shape} != ({D},)")
        elif not np.all(np.isfinite(idf_arr)):
            issues.append("non-finite values in personal.idf")
    A = np.zeros((0, D), dtype=np.float64)
    B = np.zeros((0, D), dtype=np.float64)
    if rank > 0:
        A = np.asarray(personal.get("A", []), dtype=np.float64)
        B = np.asarray(personal.get("B", []), dtype=np.float64)
        if A.shape != (rank, D):
            issues.append(f"personal.A shape {A.shape} != ({rank},{D})")
        if B.shape != (rank, D):
            issues.append(f"personal.B shape {B.shape} != ({rank},{D})")
        if A.size and not np.all(np.isfinite(A)):
            issues.append("non-finite values in personal.A")
        if B.size and not np.all(np.isfinite(B)):
            issues.append("non-finite values in personal.B")
    n_params = int(pw.size + sw.size + A.size + B.size + 2 + (D if "idf" in personal else 0))
    info["n_params"] = n_params
    info["params_within_150k"] = n_params <= 150000
    if n_params > 150000:
        issues.append(f"parameter count {n_params} exceeds 150000")
    size_bytes = os.path.getsize(model_path) if os.path.exists(model_path) else None
    info["file_size_bytes"] = size_bytes
    info["file_size_mb"] = round(size_bytes / (1024.0 * 1024.0), 4) if size_bytes else None
    if size_bytes and size_bytes > 1.0 * 1024 * 1024:
        issues.append(f"model file size {size_bytes} exceeds 1MB")
    top_keys = sorted(model.keys())
    info["top_level_keys"] = top_keys
    for bad in ["poi_embeddings", "place_embeddings", "item_embeddings"]:
        if bad in model:
            issues.append(f"forbidden embedding key present: {bad}")
    training = model.get("training") or {}
    info["training_protocol_hash"] = training.get("protocol_hash")
    info["training_seed_list"] = training.get("seed_list")
    info["training_selected_hyperparams"] = training.get("selected_hyperparams")
    info["places_stats"] = tok_stats
    if tok_stats["out_of_range_token_ids"] > 0:
        issues.append(f"{tok_stats['out_of_range_token_ids']} out-of-range token ids in places")
    return issues, info


def score_examples(model, place_csr, user_csr, examples, region_to_indices, D, user_indices=None):
    prior = model.get("prior") or {}
    personal = model.get("personal") or {}
    rank = int(model.get("rank", 0))
    pw = np.asarray(prior.get("w", []), dtype=np.float64)
    pb = float(prior.get("bias", 0.0))
    sw = np.asarray(personal.get("w", []), dtype=np.float64)
    sb = float(personal.get("bias", 0.0))
    prior_all = np.asarray(place_csr.dot(pw)).ravel() + pb
    B_all = []
    A = np.zeros((0, D), dtype=np.float64)
    if rank > 0:
        A = np.asarray(personal.get("A", []), dtype=np.float64)
        B = np.asarray(personal.get("B", []), dtype=np.float64)
        for k in range(rank):
            B_all.append(np.asarray(place_csr.dot(B[k])).ravel())
    weighting = model.get("weighting") if isinstance(model.get("weighting"), dict) else {}
    use_idf = bool(weighting.get("idf", False)) if int(model.get("version", 1)) == 2 else False
    use_length_norm = bool(weighting.get("lengthNorm", False)) if int(model.get("version", 1)) == 2 else False
    idf_arr = np.ones(D, dtype=np.float64)
    if "idf" in personal and personal.get("idf") is not None:
        raw_idf = np.asarray(personal.get("idf", []), dtype=np.float64)
        if raw_idf.shape == (D,):
            idf_arr = raw_idf
    temp = float(model.get("temperature", 1.0))
    logits_list = []
    scores_list = []
    for ei, ex in enumerate(examples):
        src = ei if user_indices is None else int(user_indices[ei])
        row = user_csr.getrow(src)
        x = np.zeros(D, dtype=np.float64)
        if row.nnz:
            x[row.indices] = row.data
        indices = region_to_indices[ex["dest_region"]]
        candidate_place = place_csr[indices]
        swx = sw * x
        if use_idf:
            swx = swx * idf_arr
        base = np.asarray(candidate_place.dot(swx)).ravel()
        if use_length_norm:
            k = np.diff(candidate_place.indptr).astype(np.float64)
            base = base / np.sqrt(np.maximum(1.0, k))
        additive = base + sb
        logits = prior_all[indices] + additive
        if rank > 0:
            for k in range(rank):
                uk = float(np.dot(A[k], x))
                logits = logits + uk * B_all[k][indices]
        logits_list.append(logits)
        scores_list.append(1.0 / (1.0 + np.exp(-np.clip(logits / temp, -60.0, 60.0))))
    return logits_list, scores_list


def rank_metrics(scores, pos_local, top_k=10):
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
    return recall, ndcg, mrr, top


def evaluate_scores(scores_list, examples, region_to_indices):
    rows = len(examples)
    rr = np.zeros(rows, dtype=np.float64)
    nd = np.zeros(rows, dtype=np.float64)
    mr = np.zeros(rows, dtype=np.float64)
    rec_places = set()
    cand_places = set()
    top10 = []
    for ei, ex in enumerate(examples):
        indices = region_to_indices[ex["dest_region"]]
        scores = scores_list[ei]
        pos_lookup = {int(g): i for i, g in enumerate(indices)}
        pos_local = np.asarray([pos_lookup[int(gi)] for gi in ex["pos_idx"]], dtype=np.int64)
        recall, ndcg, mrr, top = rank_metrics(scores, pos_local, 10)
        rr[ei] = recall
        nd[ei] = ndcg
        mr[ei] = mrr
        gtop = [int(indices[t]) for t in top]
        top10.append(gtop)
        rec_places.update(gtop)
        cand_places.update(int(g) for g in indices)
    coverage = len(rec_places) / float(len(cand_places)) if cand_places else 0.0
    return {
        "metrics": {
            "recall@10": float(rr.mean()),
            "ndcg@10": float(nd.mean()),
            "mrr@10": float(mr.mean()),
            "coverage@10": float(coverage),
        },
        "per_example": {
            "recall@10": rr,
            "ndcg@10": nd,
            "mrr@10": mr,
        },
        "top10": top10,
    }


def make_bootstrap_tools(n, seed=42, n_boot=10000):
    rng = np.random.default_rng(seed)
    boot_idx = rng.integers(0, n, size=(n_boot, n), dtype=np.int32)
    signs = rng.integers(0, 2, size=(n_boot, n), dtype=np.int8).astype(np.float64) * 2.0 - 1.0
    return boot_idx, signs


def paired_stats(a, b, boot_idx, signs, chunk=1000):
    diff = np.asarray(a, dtype=np.float64) - np.asarray(b, dtype=np.float64)
    obs = float(diff.mean())
    n_boot = boot_idx.shape[0]
    boot_means = np.empty(n_boot, dtype=np.float64)
    for start in range(0, n_boot, chunk):
        end = min(start + chunk, n_boot)
        boot_means[start:end] = diff[boot_idx[start:end]].mean(axis=1)
    lo, hi = np.percentile(boot_means, [2.5, 97.5])
    null_means = np.empty(n_boot, dtype=np.float64)
    for start in range(0, n_boot, chunk):
        end = min(start + chunk, n_boot)
        null_means[start:end] = (signs[start:end] * diff[None, :]).mean(axis=1)
    tol = 1e-12
    ge = int(np.sum(np.abs(null_means) >= abs(obs) - tol))
    p = float((1 + ge) / float(n_boot + 1))
    wins = int(np.sum(diff > tol))
    losses = int(np.sum(diff < -tol))
    return {
        "delta": obs,
        "ci95": [float(lo), float(hi)],
        "p_raw": p,
        "wins": wins,
        "losses": losses,
        "ties": int(diff.size - wins - losses),
    }


def holm_adjust(pvals):
    items = sorted(pvals.items(), key=lambda kv: kv[1])
    m = len(items)
    out = {}
    prev = 0.0
    for rank_index, (key, p) in enumerate(items):
        adj = min(1.0, max(prev, p * float(m - rank_index)))
        prev = adj
        out[key] = adj
    return out


def normalize_metric_key(k):
    s = str(k).lower().replace("_", "@").replace("-", "@")
    if "recall" in s and "10" in s:
        return "recall@10"
    if "ndcg" in s and "10" in s:
        return "ndcg@10"
    if "mrr" in s and "10" in s:
        return "mrr@10"
    if "coverage" in s and "10" in s:
        return "coverage@10"
    return None


def extract_metric_dicts(obj, path="$"):
    found = []
    if isinstance(obj, dict):
        mapped = {}
        for k, v in obj.items():
            if isinstance(v, (int, float)) and not isinstance(v, bool):
                nk = normalize_metric_key(k)
                if nk:
                    mapped[nk] = float(v)
        if len(mapped) >= 2:
            found.append({"path": path, "metrics": mapped})
        for k, v in obj.items():
            if isinstance(v, (dict, list)):
                found.extend(extract_metric_dicts(v, f"{path}.{k}"))
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            if isinstance(v, (dict, list)):
                found.extend(extract_metric_dicts(v, f"{path}[{i}]"))
    return found


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--prep-dir", default="backend/data/external/prstem")
    parser.add_argument("--model", default="backend/data/models/pr-stem.json")
    parser.add_argument("--training", default="backend/data/eval/pr-stem-training.json")
    parser.add_argument("--baselines", default="backend/data/eval/pr-stem-baselines.json")
    parser.add_argument("--out", default="backend/data/eval/pr-stem-verification.json")
    parser.add_argument("--bootstrap", type=int, default=10000)
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()

    places, trips, meta, D = load_data(args.prep_dir)
    id_to_idx, regions, tok_lists, region_to_indices, place_csr, tok_stats = build_index(places, D)
    test_examples = prepare_examples(trips, id_to_idx, regions, region_to_indices, "test")
    if not test_examples:
        raise SystemExit("no test examples")

    with open(args.model, "r", encoding="utf-8") as f:
        model = json.load(f)

    issues, model_info = validate_model(model, places, D, args.model, tok_stats)
    user_csr = make_user_csr(test_examples, tok_lists, D)
    logits, scores = score_examples(model, place_csr, user_csr, test_examples, region_to_indices, D)
    eval_score = evaluate_scores(scores, test_examples, region_to_indices)
    eval_logit = evaluate_scores(logits, test_examples, region_to_indices)
    top10_score = eval_score["top10"]
    top10_logit = eval_logit["top10"]
    ranking_agreement = float(np.mean([a == b for a, b in zip(top10_score, top10_logit)])) if test_examples else 0.0
    score_saturation = int(sum(int(np.sum((s >= 1.0) | (s <= 0.0))) for s in scores))

    n_test = len(test_examples)
    boot_idx, signs = make_bootstrap_tools(n_test, seed=args.seed, n_boot=args.bootstrap)

    training_compare = None
    if os.path.exists(args.training):
        with open(args.training, "r", encoding="utf-8") as f:
            training_artifact = json.load(f)
        metric_dicts = extract_metric_dicts(training_artifact)
        test_candidates = [md for md in metric_dicts if "test" in md["path"].lower()]
        chosen = test_candidates[-1] if test_candidates else (metric_dicts[-1] if metric_dicts else None)
        selected_cfg = training_artifact.get("selected_config")
        if selected_cfg and isinstance(training_artifact.get("configs"), dict):
            cfg = training_artifact["configs"].get(selected_cfg)
            if isinstance(cfg, dict):
                seeds = cfg.get("seeds")
                if isinstance(seeds, dict) and "42" in seeds and isinstance(seeds["42"].get("test_metrics"), dict):
                    raw_metrics = seeds["42"]["test_metrics"]
                    mapped = {}
                    for mk, mv in raw_metrics.items():
                        nk = normalize_metric_key(mk)
                        if nk:
                            mapped[nk] = float(mv)
                    if mapped:
                        chosen = {
                            "path": f"$.configs.{selected_cfg}.seeds.42.test_metrics",
                            "metrics": mapped,
                            "selected_config": selected_cfg,
                            "seed": 42,
                        }
        training_compare = {
            "artifact_path": args.training,
            "found_metric_dicts": metric_dicts,
            "selected": chosen,
            "agreement_1e-4": None,
            "agreement_score_sigmoid": None,
            "agreement_logit": None,
            "discrepancies": [],
        }
        if chosen is not None:
            diffs_score = {}
            diffs_logit = {}
            ok_score = True
            ok_logit = True
            for k, v in chosen["metrics"].items():
                if k == "coverage@10":
                    continue
                ds = abs(eval_score["metrics"][k] - v)
                dl = abs(eval_logit["metrics"][k] - v)
                diffs_score[k] = ds
                diffs_logit[k] = dl
                if ds > 1e-4:
                    ok_score = False
                if dl > 1e-4:
                    ok_logit = False
            training_compare["agreement_score_sigmoid"] = ok_score
            training_compare["agreement_logit"] = ok_logit
            training_compare["agreement_1e-4"] = bool(ok_score or ok_logit)
            training_compare["agreement"] = bool(ok_score or ok_logit)
            training_compare["diffs_score_sigmoid"] = diffs_score
            training_compare["diffs_logit"] = diffs_logit
            if not training_compare["agreement_1e-4"]:
                training_compare["discrepancies"].append(
                    "Role B test metrics differ from independent scorer by >1e-4 under both sigmoid and logit ranking"
                )
            if chosen["metrics"].get("coverage@10") is not None:
                cov_diff = abs(eval_score["metrics"]["coverage@10"] - chosen["metrics"]["coverage@10"])
                training_compare["coverage_diff_score_sigmoid"] = cov_diff
                if cov_diff > 1e-4:
                    training_compare["coverage_diff_note"] = "coverage differs; check candidate universe definition"
    else:
        training_compare = {"artifact_path": args.training, "present": False}

    baseline_compare = None
    if os.path.exists(args.baselines):
        with open(args.baselines, "r", encoding="utf-8") as f:
            baselines = json.load(f)
        methods = baselines.get("methods", {})
        comparisons = {}
        pvals = {}
        for name, mobj in methods.items():
            pe = mobj.get("per_example", {})
            if len(pe.get("ndcg@10", [])) != n_test:
                continue
            for metric in ["recall@10", "ndcg@10", "mrr@10"]:
                key = f"pr_stem__vs__{name}__{metric}"
                stat = paired_stats(
                    eval_score["per_example"][metric],
                    pe[metric],
                    boot_idx,
                    signs,
                )
                comparisons[key] = stat
                pvals[key] = stat["p_raw"]
        holm = holm_adjust(pvals)
        for key in comparisons:
            comparisons[key]["p_holm"] = float(holm[key])
        baseline_compare = {
            "baselines_path": args.baselines,
            "best_baseline": baselines.get("best_baseline"),
            "comparisons": comparisons,
            "holm_family_size": len(pvals),
        }
    else:
        baseline_compare = {"baselines_path": args.baselines, "present": False}

    shift = 1 % n_test if n_test > 1 else 0
    cyclic_indices = [(i + shift) % n_test for i in range(n_test)]
    shuffle_results = {}
    for shuffle_name, shuffled_user_indices in [
        ("cyclic_shift_user_profile_by_1", cyclic_indices),
        ("rng_permutation_seed42", np.random.default_rng(args.seed).permutation(n_test).tolist()),
    ]:
        shuffled_logits, shuffled_scores = score_examples(
            model, place_csr, user_csr, test_examples, region_to_indices, D, user_indices=shuffled_user_indices
        )
        eval_shuffled = evaluate_scores(shuffled_scores, test_examples, region_to_indices)
        shuffle_results[shuffle_name] = {
            "method": shuffle_name,
            "original": eval_score["metrics"],
            "shuffled": eval_shuffled["metrics"],
            "hometown_shuffle_delta_ndcg@10": float(eval_score["metrics"]["ndcg@10"] - eval_shuffled["metrics"]["ndcg@10"]),
            "hometown_shuffle_delta_recall@10": float(eval_score["metrics"]["recall@10"] - eval_shuffled["metrics"]["recall@10"]),
            "hometown_shuffle_delta_mrr@10": float(eval_score["metrics"]["mrr@10"] - eval_shuffled["metrics"]["mrr@10"]),
        }
    shuffle_diag = dict(shuffle_results["cyclic_shift_user_profile_by_1"])
    shuffle_diag["all_variants"] = shuffle_results;

    ci90 = None
    ci_by_metric = {}
    for metric in ["recall@10", "ndcg@10", "mrr@10"]:
        arr = eval_score["per_example"][metric]
        boot_means = np.empty(args.bootstrap, dtype=np.float64)
        for start in range(0, args.bootstrap, 1000):
            end = min(start + 1000, args.bootstrap)
            boot_means[start:end] = arr[boot_idx[start:end]].mean(axis=1)
        lo, hi = np.percentile(boot_means, [2.5, 97.5])
        ci_by_metric[metric] = {"mean": float(arr.mean()), "ci95": [float(lo), float(hi)]}

    tfidf_comparison = None
    if isinstance(baseline_compare, dict):
        comps = baseline_compare.get("comparisons", {})
        tfidf_comparison = {
            "baseline": "tfidf_content_cosine",
            "batched_bootstrap": {"n": args.bootstrap, "seed": args.seed},
            "metrics": {
                metric: comps.get(f"pr_stem__vs__tfidf_content_cosine__{metric}")
                for metric in ["recall@10", "ndcg@10", "mrr@10"]
            },
            "holm_family_size": baseline_compare.get("holm_family_size"),
            "holm_family": "all baselines in pr-stem-baselines.json x recall@10/ndcg@10/mrr@10",
            "delta_sign": "pr_stem minus tfidf_content_cosine",
        }
    verification = eval_score["metrics"]
    output = {
        "protocol": {
            "spec": "PR-STEM v2 independent verification",
            "prep_dir": args.prep_dir,
            "model_path": args.model,
            "D": D,
            "n_places": len(places),
            "n_trips": len(trips),
            "n_test_examples": n_test,
            "metrics_definition": {
                "recall@10": "hits in top10 / number of positives",
                "ndcg@10": "DCG@10 rel in {0,1} / IDCG@min(10, positives)",
                "mrr@10": "1/rank first hit in top10 or 0",
                "coverage@10": "unique recommended / unique candidates across test",
                "ranking_ties": "stable descending score over places.jsonl order within region",
            },
            "bootstrap": {"n": args.bootstrap, "seed": args.seed, "ci": "percentile 95"},
            "permutation": {"n": args.bootstrap, "seed": args.seed, "type": "paired sign-flip"},
        },
        "model_validation": {
            "issues": issues,
            "info": model_info,
            "sigmoid_saturated_scores": score_saturation,
            "top10_agreement_score_vs_logit": ranking_agreement,
        },
        "agreement_with_role_b_training_artifact": training_compare,
        "metrics": verification,
        "metrics_logit_ranking": eval_logit["metrics"],
        "bootstrap_ci": ci_by_metric,
        "per_example": {
            "recall@10": [round(float(v), 8) for v in eval_score["per_example"]["recall@10"]],
            "ndcg@10": [round(float(v), 8) for v in eval_score["per_example"]["ndcg@10"]],
            "mrr@10": [round(float(v), 8) for v in eval_score["per_example"]["mrr@10"]],
        },
        "comparisons_vs_baselines": baseline_compare,
        "comparison_prstem_vs_tfidf_content_cosine": tfidf_comparison,
        "diagnostics": {
            "hometown_shuffle": shuffle_diag,
        },
        "verification_passed": bool(len(issues) == 0),
    }
    os.makedirs(os.path.dirname(args.out), exist_ok=True)
    with open(args.out, "w", encoding="utf-8") as f:
        json.dump(output, f, indent=2)
    print("pr_stem", json.dumps(output["metrics"]))
    print("issues", issues)
    if training_compare:
        print("agreement", training_compare.get("agreement_1e-4"), training_compare.get("diffs_score_sigmoid"), training_compare.get("diffs_logit"))
    print("shuffle_delta_ndcg", shuffle_diag["hometown_shuffle_delta_ndcg@10"])
    print("saved", args.out)


if __name__ == "__main__":
    main()
