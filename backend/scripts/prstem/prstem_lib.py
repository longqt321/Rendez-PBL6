import json
import math
import numpy as np
import scipy.sparse as sp


def load_prstem(prep_dir):
    places = []
    with open(f"{prep_dir}/places.jsonl", "r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if line:
                places.append(json.loads(line))
    trips = []
    with open(f"{prep_dir}/trips.jsonl", "r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if line:
                trips.append(json.loads(line))
    meta = {}
    try:
        with open(f"{prep_dir}/meta.json", "r", encoding="utf-8") as f:
            meta = json.load(f)
    except FileNotFoundError:
        meta = {}
    return places, trips, meta


def build_index(places, D):
    id_to_idx = {}
    place_tokens = []
    place_regions = []
    for i, p in enumerate(places):
        pid = p["id"]
        id_to_idx[pid] = i
        toks = np.asarray(p.get("tokens", []), dtype=np.int32)
        if toks.size > 0:
            toks = np.unique(toks)
            toks = toks[(toks >= 0) & (toks < D)]
        place_tokens.append(toks)
        place_regions.append(p["region"])
    region_to_indices = {}
    for i, r in enumerate(place_regions):
        region_to_indices.setdefault(r, []).append(i)
    region_to_indices = {r: np.asarray(v, dtype=np.int32) for r, v in sorted(region_to_indices.items())}
    return id_to_idx, place_tokens, place_regions, region_to_indices


def make_user_vector(home_idx, place_tokens, D):
    if not home_idx:
        return np.zeros(0, dtype=np.int32), np.zeros(0, dtype=np.float32)
    all_toks = []
    for i in home_idx:
        t = place_tokens[int(i)]
        if t.size:
            all_toks.append(t)
    if not all_toks:
        return np.zeros(0, dtype=np.int32), np.zeros(0, dtype=np.float32)
    cat = np.concatenate(all_toks)
    uniq, counts = np.unique(cat, return_counts=True)
    w = counts.astype(np.float64)
    w = w / w.sum()
    return uniq.astype(np.int32), w.astype(np.float32)


def build_region_data(region_to_indices, place_tokens):
    out = {}
    for region, indices in region_to_indices.items():
        toks_list = [place_tokens[int(i)] for i in indices]
        tmax = max((int(t.size) for t in toks_list), default=1)
        tmax = max(tmax, 1)
        arr = np.zeros((len(indices), tmax), dtype=np.int32)
        mask = np.zeros((len(indices), tmax), dtype=np.float32)
        for ci, t in enumerate(toks_list):
            if t.size:
                arr[ci, : t.size] = t
                mask[ci, : t.size] = 1.0
        g2l = {int(indices[i]): i for i in range(len(indices))}
        out[region] = {
            "indices": indices.astype(np.int32),
            "tokens": arr,
            "mask": mask,
            "global_to_local": g2l,
            "n": len(indices),
        }
    return out


def prepare_examples(trips, id_to_idx, place_regions, region_data, place_tokens, D):
    examples = []
    dropped_no_pos = 0
    for trip in trips:
        dest = trip.get("dest_region")
        if dest not in region_data:
            dropped_no_pos += 1
            continue
        home_ids = trip.get("home_places", []) or []
        home_idx = []
        seen_home = set()
        for h in home_ids:
            if h in id_to_idx:
                gi = id_to_idx[h]
                if gi not in seen_home:
                    seen_home.add(gi)
                    home_idx.append(gi)
        pos_idx = []
        seen_pos = set()
        for p in trip.get("positives", []) or []:
            if p in id_to_idx:
                gi = id_to_idx[p]
                if place_regions[gi] == dest and gi not in seen_pos:
                    seen_pos.add(gi)
                    pos_idx.append(gi)
        if not pos_idx:
            dropped_no_pos += 1
            continue
        ht, hw = make_user_vector(home_idx, place_tokens, D)
        g2l = region_data[dest]["global_to_local"]
        pos_local = np.asarray([g2l[gi] for gi in pos_idx], dtype=np.int32)
        examples.append({
            "id": trip.get("id"),
            "user_id": trip.get("user_id"),
            "split": trip.get("split"),
            "dest_region": dest,
            "home_region": trip.get("home_region"),
            "home_idx": home_idx,
            "home_tokens": ht,
            "home_weights": hw,
            "pos_idx": np.asarray(pos_idx, dtype=np.int32),
            "pos_local": pos_local,
        })
    return examples, dropped_no_pos


def build_place_csr(place_tokens, D):
    rows = []
    cols = []
    for i, t in enumerate(place_tokens):
        if t.size:
            rows.append(np.full(t.size, i, dtype=np.int32))
            cols.append(t.astype(np.int32))
    if rows:
        row_idx = np.concatenate(rows)
        col_idx = np.concatenate(cols)
    else:
        row_idx = np.zeros(0, dtype=np.int32)
        col_idx = np.zeros(0, dtype=np.int32)
    data = np.ones(row_idx.size, dtype=np.float32)
    return sp.csr_matrix((data, (row_idx, col_idx)), shape=(len(place_tokens), D))


def train_prior(place_csr, place_regions, region_to_indices, train_examples, D, seed=42, n_neg_per_pos=20, epochs=80, batch_size=4096, lr=0.01, l2=1e-3):
    rng = np.random.default_rng(seed)
    pos_set = set()
    for ex in train_examples:
        for gi in ex["pos_idx"]:
            pos_set.add(int(gi))
    positives = np.asarray(sorted(pos_set), dtype=np.int32)
    is_pos = np.zeros(len(place_regions), dtype=bool)
    is_pos[positives] = True
    rows_list = []
    y_list = []
    for gi in positives:
        r = place_regions[int(gi)]
        region_idx = region_to_indices[r]
        pool = region_idx[~is_pos[region_idx]]
        if pool.size == 0:
            continue
        k = min(n_neg_per_pos, pool.size)
        negs = rng.choice(pool, size=k, replace=False)
        rows_list.append(np.full(1 + k, gi, dtype=np.int32))
        y_list.append(np.concatenate([np.ones(1, dtype=np.float32), np.zeros(k, dtype=np.float32)]))
    if not rows_list:
        w = np.zeros(D, dtype=np.float32)
        b = 0.0
        return {"bias": 0.0, "w": w, "n_rows": 0, "n_pos": int(positives.size), "final_loss": 0.0}
    rows = np.concatenate(rows_list).astype(np.int32)
    y = np.concatenate(y_list).astype(np.float32)
    X = place_csr[rows]
    n_rows = X.shape[0]
    w = np.zeros(D, dtype=np.float32)
    b = np.float32(0.0)
    m_w = np.zeros(D, dtype=np.float32)
    v_w = np.zeros(D, dtype=np.float32)
    m_b = 0.0
    v_b = 0.0
    beta1 = 0.9
    beta2 = 0.999
    eps = 1e-8
    step = 0
    last_loss = 0.0
    for ep in range(epochs):
        perm = rng.permutation(n_rows)
        for start in range(0, n_rows, batch_size):
            idx = perm[start:start + batch_size]
            Xb = X[idx]
            yb = y[idx]
            z = Xb.dot(w) + b
            p = 1.0 / (1.0 + np.exp(-np.clip(z, -30.0, 30.0)))
            diff = p - yb
            loss = -np.mean(yb * np.log(np.clip(p, 1e-9, 1.0)) + (1.0 - yb) * np.log(np.clip(1.0 - p, 1e-9, 1.0)))
            loss += 0.5 * l2 * float(np.dot(w, w))
            last_loss = float(loss)
            gw = Xb.transpose().dot(diff) / float(len(idx)) + l2 * w
            gb = float(diff.mean())
            step += 1
            m_w = beta1 * m_w + (1.0 - beta1) * gw
            v_w = beta2 * v_w + (1.0 - beta2) * (gw * gw)
            m_b = beta1 * m_b + (1.0 - beta1) * gb
            v_b = beta2 * v_b + (1.0 - beta2) * (gb * gb)
            mhat_w = m_w / (1.0 - beta1 ** step)
            vhat_w = v_w / (1.0 - beta2 ** step)
            mhat_b = m_b / (1.0 - beta1 ** step)
            vhat_b = v_b / (1.0 - beta2 ** step)
            w -= lr * mhat_w / (np.sqrt(vhat_w) + eps)
            b -= np.float32(lr * mhat_b / (math.sqrt(vhat_b) + eps))
    return {"bias": float(b), "w": w, "n_rows": int(n_rows), "n_pos": int(positives.size), "final_loss": last_loss}


def prior_scores_all(prior, place_csr):
    return (place_csr.dot(prior["w"]) + np.float32(prior["bias"])).astype(np.float32)


def score_region_example(ex, region_data, prior_scores, personal, rank, A, B, D, idf=None, use_idf=False, use_length_norm=False):
    rd = region_data[ex["dest_region"]]
    prior_c = prior_scores[rd["indices"]]
    x = np.zeros(D, dtype=np.float32)
    if ex["home_tokens"].size:
        x[ex["home_tokens"]] = ex["home_weights"]
    contrib = personal["w"] * x
    if use_idf and idf is not None:
        contrib = contrib * idf
    tok = rd["tokens"]
    mask = rd["mask"]
    base = (contrib[tok] * mask).sum(axis=1)
    if use_length_norm:
        k = mask.sum(axis=1)
        base = base / np.sqrt(np.maximum(1.0, k))
    add = base + personal["bias"]
    scores = prior_c + add
    if rank > 0:
        u = A.dot(x)
        v = (B[:, tok] * mask[None, :, :]).sum(axis=2)
        scores = scores + u.dot(v)
    return scores.astype(np.float32), rd


def metrics_from_scores(scores, ex, rd, inv_log2, top_k=10):
    n = scores.size
    if n <= top_k:
        top = np.argsort(-scores, kind="stable")
    else:
        top = np.argsort(-scores, kind="stable")[:top_k]
    top = top[:top_k]
    pos = ex["pos_local"]
    rel = np.isin(top, pos)
    hits = int(rel.sum())
    pcount = int(pos.size)
    recall = hits / float(pcount) if pcount > 0 else 0.0
    dcg = float((rel.astype(np.float64) * inv_log2[: len(rel)]).sum())
    ideal_n = min(pcount, top_k)
    idcg = float(inv_log2[:ideal_n].sum())
    ndcg = dcg / idcg if idcg > 0 else 0.0
    if hits > 0:
        first = int(np.argmax(rel))
        mrr = 1.0 / float(first + 1)
    else:
        mrr = 0.0
    return recall, ndcg, mrr, top


def evaluate_examples(examples, region_data, prior_scores, personal, rank, A, B, D, seed=42, random_scores=False, return_top10=False, idf=None, use_idf=False, use_length_norm=False):
    inv_log2 = 1.0 / np.log2(np.arange(2, 12, dtype=np.float64))
    rr = np.zeros(len(examples), dtype=np.float32)
    nd = np.zeros(len(examples), dtype=np.float32)
    mr = np.zeros(len(examples), dtype=np.float32)
    rec_places = set()
    cand_places = set()
    rng = np.random.default_rng(seed)
    top10 = [] if return_top10 else None
    for i, ex in enumerate(examples):
        rd = region_data[ex["dest_region"]]
        if random_scores:
            scores = rng.random(rd["n"]).astype(np.float32)
        else:
            scores, rd = score_region_example(ex, region_data, prior_scores, personal, rank, A, B, D, idf=idf, use_idf=use_idf, use_length_norm=use_length_norm)
        recall, ndcg, mrr, top = metrics_from_scores(scores, ex, rd, inv_log2, 10)
        rr[i] = recall
        nd[i] = ndcg
        mr[i] = mrr
        gtop = rd["indices"][top]
        rec_places.update(int(g) for g in gtop)
        cand_places.update(int(g) for g in rd["indices"])
        if return_top10:
            top10.append(gtop)
    coverage = len(rec_places) / float(len(cand_places)) if cand_places else 0.0
    res = {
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
        "n_examples": len(examples),
    }
    if return_top10:
        res["top10"] = top10
    return res


def make_bootstrap_tools(n, seed=42, n_boot=10000):
    rng = np.random.default_rng(seed)
    boot_idx = rng.integers(0, n, size=(n_boot, n), dtype=np.int32)
    signs = rng.integers(0, 2, size=(n_boot, n), dtype=np.int8).astype(np.float32) * 2.0 - 1.0
    return boot_idx, signs


def paired_bootstrap_test(diff, boot_idx, signs, chunk=1000):
    diff = np.asarray(diff, dtype=np.float32)
    n_boot, n = boot_idx.shape
    obs = float(diff.mean())
    boot_means = np.empty(n_boot, dtype=np.float32)
    i = 0
    for start in range(0, n_boot, chunk):
        end = min(start + chunk, n_boot)
        idx = boot_idx[start:end]
        boot_means[i:i + (end - start)] = diff[idx].mean(axis=1)
        i += end - start
    lo, hi = np.percentile(boot_means, [2.5, 97.5])
    null_means = np.empty(n_boot, dtype=np.float32)
    i = 0
    for start in range(0, n_boot, chunk):
        end = min(start + chunk, n_boot)
        s = signs[start:end]
        null_means[i:i + (end - start)] = (s * diff[None, :]).mean(axis=1)
        i += end - start
    tol = 1e-12
    ge = int(np.sum(np.abs(null_means) >= abs(obs) - tol))
    p = float((1 + ge) / float(n_boot + 1))
    wins = int(np.sum(diff > tol))
    losses = int(np.sum(diff < -tol))
    ties = int(len(diff) - wins - losses)
    return {
        "delta": obs,
        "ci95": [float(lo), float(hi)],
        "p_raw": p,
        "wins": wins,
        "losses": losses,
        "ties": ties,
    }


def holm_adjust(pvals):
    items = sorted(pvals.items(), key=lambda kv: kv[1])
    m = len(items)
    out = {}
    prev = 0.0
    for rank, (k, p) in enumerate(items):
        adj = min(1.0, max(prev, p * float(m - rank)))
        prev = adj
        out[k] = adj
    return out
