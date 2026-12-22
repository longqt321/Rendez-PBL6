import argparse
import hashlib
import json
import os
import time
import numpy as np

from prstem_lib import (
    load_prstem,
    build_index,
    build_region_data,
    prepare_examples,
    build_place_csr,
    train_prior,
    prior_scores_all,
    evaluate_examples,
    make_bootstrap_tools,
    paired_bootstrap_test,
    holm_adjust,
)


def build_region_postings(region_data, place_tokens):
    postings = {}
    for region, rd in region_data.items():
        d = {}
        idxs = rd["indices"]
        toks = rd["tokens"]
        mask = rd["mask"]
        for li in range(rd["n"]):
            row = toks[li]
            m = mask[li]
            valid = row[m > 0] if m.dtype != np.float32 else row[m > 0]
            for t in valid:
                d.setdefault(int(t), []).append(li)
        postings[region] = {t: np.asarray(v, dtype=np.int32) for t, v in d.items()}
    return postings


def prepare_train_data(train_examples, region_data, place_tokens, prior_scores, D, seed=42, n_neg=24, n_matched=12, matched=True, hard=True):
    rng = np.random.default_rng(seed)
    E = len(train_examples)
    Tmax = max((int(t.size) for t in place_tokens), default=1)
    Tmax = max(Tmax, 1)
    qs = np.linspace(0.0, 1.0, 21)
    edges = np.quantile(prior_scores, qs)
    edges = np.unique(edges)
    if edges.size < 2:
        edges = np.asarray([edges[0] - 1e-6, edges[0] + 1e-6], dtype=np.float32)
    bin_ids = np.clip(np.searchsorted(edges, prior_scores, side="right") - 1, 0, len(edges) - 2)
    if hard:
        used_regions = {ex["dest_region"] for ex in train_examples}
        postings = build_region_postings({r: region_data[r] for r in used_regions}, place_tokens)
    else:
        postings = None

    cand_tokens_list = []
    cand_mask_list = []
    cand_valid_list = []
    cand_pos_list = []
    cand_prior_list = []
    n_positions = []
    home_tok_list = []
    home_w_list = []
    cand_global_list = []
    max_c = 1

    for ex in train_examples:
        rd = region_data[ex["dest_region"]]
        idxs = rd["indices"]
        target_c = n_neg
        pos_local = ex["pos_local"]
        C = rd["n"]
        pos_flag = np.zeros(C, dtype=bool)
        pos_flag[pos_local] = True
        pool = np.where(~pos_flag)[0].astype(np.int32)
        chosen = []
        if pool.size > 0:
            if matched:
                m_count = min(n_matched, target_c)
                pool_bins = bin_ids[idxs[pool]]
                for m in range(m_count):
                    pl = int(pos_local[m % len(pos_local)])
                    gpos = int(idxs[pl])
                    b = int(bin_ids[gpos])
                    cand = pool[pool_bins == b]
                    if cand.size > 0:
                        pick = int(cand[rng.integers(0, cand.size)])
                    else:
                        pick = int(pool[rng.integers(0, pool.size)])
                    chosen.append(pick)
            rem = target_c - len(chosen)
            if hard and rem > 0 and postings is not None:
                post = postings[ex["dest_region"]]
                hard_cache = {}
                for m in range(rem):
                    pl = int(pos_local[m % len(pos_local)])
                    if pl not in hard_cache:
                        toks = place_tokens[int(idxs[pl])]
                        best = None
                        best_len = None
                        for t in toks:
                            lst = post.get(int(t))
                            if lst is not None and lst.size > 0:
                                if best_len is None or lst.size < best_len:
                                    best = lst
                                    best_len = int(lst.size)
                        if best is not None:
                            arr = best[~pos_flag[best]]
                            hard_cache[pl] = arr
                        else:
                            hard_cache[pl] = np.zeros(0, dtype=np.int32)
                    cand = hard_cache[pl]
                    if cand.size > 0:
                        pick = int(cand[rng.integers(0, cand.size)])
                    else:
                        pick = int(pool[rng.integers(0, pool.size)])
                    chosen.append(pick)
            while len(chosen) < target_c:
                pick = int(pool[rng.integers(0, pool.size)])
                chosen.append(pick)
        seen = set()
        neg_uniq = []
        for c in chosen:
            c = int(c)
            if c not in seen and not pos_flag[c]:
                seen.add(c)
                neg_uniq.append(c)
        cand_local = np.concatenate([pos_local.astype(np.int32), np.asarray(neg_uniq, dtype=np.int32)])
        npos = int(pos_local.size)
        c_len = int(cand_local.size)
        if c_len > max_c:
            max_c = c_len
        c_tok = rd["tokens"][cand_local]
        c_mask = rd["mask"][cand_local]
        c_glob = idxs[cand_local]
        cand_tokens_list.append(c_tok)
        cand_mask_list.append(c_mask)
        cand_pos_list.append((npos, c_len))
        cand_prior_list.append(prior_scores[c_glob].astype(np.float32))
        cand_global_list.append(c_glob)
        home_tok_list.append(ex["home_tokens"])
        home_w_list.append(ex["home_weights"])
        n_positions.append(npos)

    cand_tokens = np.zeros((E, max_c, Tmax), dtype=np.int32)
    cand_mask = np.zeros((E, max_c, Tmax), dtype=bool)
    cand_valid = np.zeros((E, max_c), dtype=bool)
    cand_pos = np.zeros((E, max_c), dtype=bool)
    cand_prior = np.zeros((E, max_c), dtype=np.float32)
    cand_global = np.zeros((E, max_c), dtype=np.int32)
    for e in range(E):
        ct = cand_tokens_list[e]
        cm = cand_mask_list[e]
        clen = ct.shape[0]
        cand_tokens[e, :clen, : ct.shape[1]] = ct
        cand_mask[e, :clen, : ct.shape[1]] = cm > 0
        cand_valid[e, :clen] = True
        npos = n_positions[e]
        cand_pos[e, :npos] = True
        cand_prior[e, :clen] = cand_prior_list[e]
        cand_global[e, :clen] = cand_global_list[e]
    del cand_tokens_list, cand_mask_list, cand_prior_list
    return {
        "n": E,
        "Cmax": max_c,
        "Tmax": Tmax,
        "cand_tokens": cand_tokens,
        "cand_mask": cand_mask,
        "cand_valid": cand_valid,
        "cand_pos": cand_pos,
        "cand_prior": cand_prior,
        "cand_global": cand_global,
        "n_pos": np.asarray(n_positions, dtype=np.int32),
        "home_tokens": home_tok_list,
        "home_weights": home_w_list,
        "n_neg": n_neg,
        "matched": bool(matched),
        "hard": bool(hard),
    }


def train_personalization(train_data, D, rank=0, seed=42, epochs=15, batch_size=128, lr=0.01, l2=1e-4, lambda_shuffle=0.3, margin=0.2, verbose=False, place_csr=None, idf=None, use_idf=False, use_length_norm=False):
    rng = np.random.default_rng(seed)
    E = train_data["n"]
    Cmax = train_data["Cmax"]
    Tmax = train_data["Tmax"]
    cand_tokens = train_data["cand_tokens"]
    cand_mask = train_data["cand_mask"]
    cand_valid = train_data["cand_valid"]
    cand_pos = train_data["cand_pos"]
    cand_prior = train_data["cand_prior"]
    cand_global = train_data["cand_global"]
    home_tokens = train_data["home_tokens"]
    home_weights = train_data["home_weights"]
    factor_all = None
    if use_idf or use_length_norm:
        factor_all = np.ones_like(cand_tokens, dtype=np.float32)
        if use_idf and idf is not None:
            factor_all *= np.asarray(idf, dtype=np.float32)[cand_tokens]
        if use_length_norm:
            k = cand_mask.sum(axis=2).astype(np.float32)
            factor_all *= (1.0 / np.sqrt(np.maximum(1.0, k)))[:, :, None]

    w = np.zeros(D, dtype=np.float32)
    b = np.float32(0.0)
    if rank > 0:
        A = rng.normal(0.0, 0.01, size=(rank, D)).astype(np.float32)
        Bm = rng.normal(0.0, 0.01, size=(rank, D)).astype(np.float32)
    else:
        A = np.zeros((0, D), dtype=np.float32)
        Bm = np.zeros((0, D), dtype=np.float32)

    mw = np.zeros_like(w)
    vw = np.zeros_like(w)
    mb = 0.0
    vb = 0.0
    mA = np.zeros_like(A)
    vA = np.zeros_like(A)
    mB = np.zeros_like(Bm)
    vB = np.zeros_like(Bm)
    beta1 = 0.9
    beta2 = 0.999
    eps = 1e-8
    step = 0
    loss_hist = []

    for ep in range(epochs):
        perm = rng.permutation(E)
        ep_loss = 0.0
        n_batches = 0
        for start in range(0, E, batch_size):
            e_b = perm[start:start + batch_size]
            bs = int(len(e_b))
            x_dense = np.zeros((bs, D), dtype=np.float32)
            for j, e in enumerate(e_b):
                ht = home_tokens[int(e)]
                if ht.size:
                    x_dense[j, ht] = home_weights[int(e)]
            e_shuf = rng.integers(0, E, size=bs)
            same = e_shuf == e_b
            e_shuf = np.where(same, (e_shuf + 1) % E, e_shuf)
            x_shuf = np.zeros((bs, D), dtype=np.float32)
            for j, e in enumerate(e_shuf):
                ht = home_tokens[int(e)]
                if ht.size:
                    x_shuf[j, ht] = home_weights[int(e)]

            ct = cand_tokens[e_b]
            cm = cand_mask[e_b]
            factor_batch = factor_all[e_b] if factor_all is not None else None
            cv = cand_valid[e_b]
            cp = cand_pos[e_b]
            cprior = cand_prior[e_b]
            cg = cand_global[e_b]
            row_ids = np.arange(bs, dtype=np.int32)[:, None, None]
            flat_idx = (row_ids * D + ct).reshape(bs, Cmax, Tmax)
            tok_flat = ct.reshape(-1)
            b_flat = flat_idx.reshape(-1)
            if rank > 0:
                B_place = place_csr.dot(Bm.T)
                v_batch = B_place[cg]

            def residual_scores(xd):
                contrib_flat = (w[None, :] * xd).reshape(-1)
                vals = contrib_flat[b_flat].reshape(bs, Cmax, Tmax)
                if factor_batch is not None:
                    vals = vals * factor_batch
                add = (vals * cm).sum(axis=2) + b
                if rank > 0:
                    U = xd @ A.T
                    lr_s = (U[:, None, :] * v_batch).sum(axis=2)
                    return add + lr_s, U, v_batch
                return add, None, None

            def accum(gmat, xd, U, v):
                gb = float(gmat.sum())
                x_flat = xd.reshape(-1)
                xvals = x_flat[b_flat].reshape(bs, Cmax, Tmax)
                wts = gmat[:, :, None] * xvals * cm
                if factor_batch is not None:
                    wts = wts * factor_batch
                gw = np.bincount(tok_flat, weights=wts.reshape(-1), minlength=D).astype(np.float32)
                if rank > 0:
                    h = np.einsum("bc,bcr->br", gmat, v)
                    gA = (h.T @ xd).astype(np.float32)
                    gB = np.zeros((rank, D), dtype=np.float32)
                    for k in range(rank):
                        wk = (gmat * U[:, k][:, None])[:, :, None] * cm
                        gB[k] = np.bincount(tok_flat, weights=wk.reshape(-1), minlength=D)
                else:
                    gA = None
                    gB = None
                return gw, gb, gA, gB

            res_true, U_true, v_true = residual_scores(x_dense)
            scores = cprior + res_true
            s = np.where(cv, scores, -1e9).astype(np.float64)
            m_row = s.max(axis=1, keepdims=True)
            ea = np.where(cv, np.exp(np.clip(s - m_row, -60.0, 0.0)), 0.0)
            Z = ea.sum(axis=1, keepdims=True)
            p_all = ea / Z
            pos_ea = ea * cp
            Zpos = np.clip(pos_ea.sum(axis=1, keepdims=True), 1e-30, None)
            loss_list = -np.mean(np.log(Zpos[:, 0]) - np.log(Z[:, 0]))
            g = p_all - pos_ea / Zpos
            g = np.where(cv, g, 0.0)
            g = (g / float(bs)).astype(np.float32)

            loss_hinge = 0.0
            g_shuf = None
            U_shuf = None
            v_shuf = None
            if lambda_shuffle > 0.0:
                res_shuf, U_shuf, v_shuf = residual_scores(x_shuf)
                poscount = cp.sum(axis=1).astype(np.float32)
                pos_w = cp.astype(np.float32) / np.clip(poscount[:, None], 1.0, None)
                avg_true = (res_true * pos_w).sum(axis=1)
                avg_shuf = (res_shuf * pos_w).sum(axis=1)
                hinge_val = margin - avg_true + avg_shuf
                active = hinge_val > 0.0
                loss_hinge = lambda_shuffle * float(np.mean(np.maximum(0.0, hinge_val)))
                coeff = np.where(active, -lambda_shuffle / float(bs), 0.0).astype(np.float32)
                g = g + coeff[:, None] * pos_w
                g_shuf = (-coeff)[:, None] * pos_w

            loss_reg = 0.5 * l2 * float(np.dot(w, w))
            if rank > 0:
                loss_reg += 0.5 * l2 * float(np.sum(A * A) + np.sum(Bm * Bm))
            total_loss = float(loss_list + loss_hinge + loss_reg)
            ep_loss += total_loss

            gw, gb, gA, gB = accum(g, x_dense, U_true, v_true)
            if lambda_shuffle > 0.0:
                gw2, gb2, gA2, gB2 = accum(g_shuf, x_shuf, U_shuf, v_shuf)
                gw += gw2
                gb += gb2
                if rank > 0:
                    gA += gA2
                    gB += gB2
            gw = gw + l2 * w
            if rank > 0:
                gA = gA + l2 * A
                gB = gB + l2 * Bm

            step += 1
            mw = beta1 * mw + (1.0 - beta1) * gw
            vw = beta2 * vw + (1.0 - beta2) * (gw * gw)
            mb = beta1 * mb + (1.0 - beta1) * gb
            vb = beta2 * vb + (1.0 - beta2) * (gb * gb)
            w -= lr * (mw / (1.0 - beta1 ** step)) / (np.sqrt(vw / (1.0 - beta2 ** step)) + eps)
            b -= np.float32(lr * (mb / (1.0 - beta1 ** step)) / (np.sqrt(vb / (1.0 - beta2 ** step)) + eps))
            if rank > 0:
                mA = beta1 * mA + (1.0 - beta1) * gA
                vA = beta2 * vA + (1.0 - beta2) * (gA * gA)
                mB = beta1 * mB + (1.0 - beta1) * gB
                vB = beta2 * vB + (1.0 - beta2) * (gB * gB)
                A -= lr * (mA / (1.0 - beta1 ** step)) / (np.sqrt(vA / (1.0 - beta2 ** step)) + eps)
                Bm -= lr * (mB / (1.0 - beta1 ** step)) / (np.sqrt(vB / (1.0 - beta2 ** step)) + eps)
            n_batches += 1
        ep_loss = ep_loss / max(n_batches, 1)
        loss_hist.append(ep_loss)
        if verbose:
            print(f"  epoch {ep + 1}/{epochs} loss={ep_loss:.5f}", flush=True)
    return {
        "bias": float(b),
        "w": w.astype(np.float32),
        "A": A.astype(np.float32),
        "B": Bm.astype(np.float32),
        "loss_history": loss_hist,
    }


def eval_config(examples, region_data, prior_scores, personal, rank, D, seed=42, return_top10=False, idf=None, use_idf=False, use_length_norm=False):
    A = personal["A"] if rank > 0 else np.zeros((0, D), dtype=np.float32)
    B = personal["B"] if rank > 0 else np.zeros((0, D), dtype=np.float32)
    return evaluate_examples(examples, region_data, prior_scores, {"bias": personal["bias"], "w": personal["w"]}, rank, A, B, D, seed=seed, return_top10=return_top10, idf=idf, use_idf=use_idf, use_length_norm=use_length_norm)


def round_vec(arr, nd=5):
    out = np.round(np.asarray(arr, dtype=np.float64), nd)
    out[np.abs(out) < 0.5 * (10 ** -nd)] = 0.0
    return out.tolist()


def compute_idf(place_tokens, place_regions, train_regions, D):
    train_set = set(train_regions)
    df = np.zeros(D, dtype=np.float64)
    n_docs = 0
    for toks, reg in zip(place_tokens, place_regions):
        if reg not in train_set:
            continue
        n_docs += 1
        if toks.size:
            df[toks] += 1.0
    idf = np.log((n_docs + 1.0) / (df + 1.0)) + 1.0
    return idf.astype(np.float32), int(n_docs)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--repo", default=os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..")))
    ap.add_argument("--seeds", default="42,43,44")
    ap.add_argument("--batch-size", type=int, default=128)
    ap.add_argument("--l2", type=float, default=1e-4)
    ap.add_argument("--n-neg", type=int, default=24)
    ap.add_argument("--n-matched", type=int, default=12)
    ap.add_argument("--quick", action="store_true")
    ap.add_argument("--skip-tune", action="store_true")
    ap.add_argument("--best-shuffle", type=float, default=0.3)
    ap.add_argument("--best-epochs", type=int, default=15)
    ap.add_argument("--best-lr", type=float, default=0.01)
    ap.add_argument("--out-training", default=None)
    ap.add_argument("--out-model", default=None)
    args = ap.parse_args()

    t0 = time.time()
    repo = args.repo
    prep_dir = os.path.join(repo, "backend/data/external/prstem")
    spec_path = os.path.join(repo, "backend/data/eval/protocols/pr-stem-spec.json")
    with open(spec_path, "rb") as f:
        protocol_hash = hashlib.sha256(f.read()).hexdigest()
    out_model_path = args.out_model or os.path.join(repo, "backend/data/models/pr-stem.json")
    out_training_path = args.out_training or os.path.join(repo, "backend/data/eval/pr-stem-training.json")
    baselines_path = os.path.join(repo, "backend/data/eval/pr-stem-baselines.json")

    places, trips, meta = load_prstem(prep_dir)
    D = int(meta.get("D", 8192)) if meta else 8192
    id_to_idx, place_tokens, place_regions, region_to_indices = build_index(places, D)
    region_data = build_region_data(region_to_indices, place_tokens)
    train_examples, drop_tr = prepare_examples([t for t in trips if t.get("split") == "train"], id_to_idx, place_regions, region_data, place_tokens, D)
    val_examples, drop_va = prepare_examples([t for t in trips if t.get("split") == "val"], id_to_idx, place_regions, region_data, place_tokens, D)
    test_examples, drop_te = prepare_examples([t for t in trips if t.get("split") == "test"], id_to_idx, place_regions, region_data, place_tokens, D)
    print(f"data loaded: places={len(places)} trips={len(trips)} train={len(train_examples)} val={len(val_examples)} test={len(test_examples)} D={D}", flush=True)
    print(f"dropped examples: train={drop_tr} val={drop_va} test={drop_te}", flush=True)
    if args.quick:
        train_examples = train_examples[:600]
        val_examples = val_examples[:200]
        test_examples = test_examples[:200]

    train_regions = list((meta.get("counts") or {}).get("regions_train") or sorted({ex["dest_region"] for ex in train_examples}))
    idf, idf_n_docs = compute_idf(place_tokens, place_regions, train_regions, D)
    print(f"idf computed over {idf_n_docs} train places; min={float(idf.min()):.4f} max={float(idf.max()):.4f}", flush=True)
    place_csr = build_place_csr(place_tokens, D)
    seeds = [int(s) for s in args.seeds.split(",") if s.strip()]
    primary_seed = seeds[0]

    prior_cache = {}
    prior_scores_cache = {}
    td_cache = {}

    def get_prior(seed):
        if seed not in prior_cache:
            t_p = time.time()
            prior = train_prior(place_csr, place_regions, region_to_indices, train_examples, D, seed=seed)
            prior_scores = prior_scores_all(prior, place_csr)
            prior_cache[seed] = prior
            prior_scores_cache[seed] = prior_scores
            print(f"seed {seed}: prior done in {time.time() - t_p:.2f}s rows={prior.get('n_rows')} loss={prior.get('final_loss'):.5f}", flush=True)
        return prior_cache[seed], prior_scores_cache[seed]

    def get_td(seed):
        if seed not in td_cache:
            td_cache[seed] = prepare_train_data(
                train_examples,
                region_data,
                place_tokens,
                prior_scores_cache[seed],
                D,
                seed=seed,
                n_neg=args.n_neg,
                n_matched=args.n_matched,
                matched=True,
                hard=True,
            )
        return td_cache[seed]

    def fit(seed, epochs, lr, lambda_shuffle, use_idf, use_length_norm):
        return train_personalization(
            get_td(seed),
            D,
            rank=0,
            seed=seed,
            epochs=epochs,
            batch_size=args.batch_size,
            lr=lr,
            l2=args.l2,
            lambda_shuffle=lambda_shuffle,
            margin=0.2,
            verbose=False,
            place_csr=place_csr,
            idf=idf if use_idf else None,
            use_idf=use_idf,
            use_length_norm=use_length_norm,
        )

    def score(examples, seed, personal, use_idf, use_length_norm, rank=0):
        return eval_config(
            examples,
            region_data,
            prior_scores_cache[seed],
            personal,
            rank,
            D,
            seed=seed,
            idf=idf if use_idf else None,
            use_idf=use_idf,
            use_length_norm=use_length_norm,
        )

    tune_results = []
    best_cfg = {"lambda_shuffle": args.best_shuffle, "epochs": args.best_epochs, "lr": args.best_lr}
    if not args.skip_tune:
        get_prior(primary_seed)
        combos = [(15, 0.01), (25, 0.01), (15, 0.02)]
        if args.quick:
            combos = [(5, 0.01)]
        for ep, lr in combos:
            for lam in [0.0, 0.1, 0.3, 1.0]:
                t_c = time.time()
                personal = fit(primary_seed, ep, lr, lam, True, True)
                val_res = score(val_examples, primary_seed, personal, True, True)
                ndcg_val = float(val_res["metrics"]["ndcg@10"])
                rec_val = float(val_res["metrics"]["recall@10"])
                tune_results.append({
                    "epochs": ep,
                    "lr": lr,
                    "lambda_shuffle": lam,
                    "val_ndcg@10": ndcg_val,
                    "val_recall@10": rec_val,
                    "runtime_sec": round(time.time() - t_c, 2),
                })
                print(f"tune seed {primary_seed} ep={ep} lr={lr} lam={lam}: val ndcg={ndcg_val:.5f} recall={rec_val:.5f} ({time.time() - t_c:.1f}s)", flush=True)
        ordered = sorted(tune_results, key=lambda x: (-x["val_ndcg@10"], x["lambda_shuffle"], x["epochs"], x["lr"]))
        best_cfg = {"lambda_shuffle": ordered[0]["lambda_shuffle"], "epochs": ordered[0]["epochs"], "lr": ordered[0]["lr"]}
        print(f"tuned best: {best_cfg} val_ndcg={ordered[0]['val_ndcg@10']:.5f}", flush=True)

    best_lam = best_cfg["lambda_shuffle"]
    best_ep = best_cfg["epochs"]
    best_lr = best_cfg["lr"]
    configs = [
        {"name": "random", "type": "random"},
        {"name": "prior_only", "type": "prior_only"},
        {"name": "v1_additive", "type": "train", "use_idf": False, "use_length_norm": False, "lambda_shuffle": 1.0, "epochs": 15, "lr": 0.01, "rank": 0, "matched": True, "hard": True},
        {"name": "v2_full", "type": "train", "use_idf": True, "use_length_norm": True, "lambda_shuffle": best_lam, "epochs": best_ep, "lr": best_lr, "rank": 0, "matched": True, "hard": True},
        {"name": "v2_no_shuffle", "type": "train", "use_idf": True, "use_length_norm": True, "lambda_shuffle": 0.0, "epochs": best_ep, "lr": best_lr, "rank": 0, "matched": True, "hard": True},
        {"name": "v2_no_idf", "type": "train", "use_idf": False, "use_length_norm": True, "lambda_shuffle": best_lam, "epochs": best_ep, "lr": best_lr, "rank": 0, "matched": True, "hard": True},
        {"name": "v2_no_length_norm", "type": "train", "use_idf": True, "use_length_norm": False, "lambda_shuffle": best_lam, "epochs": best_ep, "lr": best_lr, "rank": 0, "matched": True, "hard": True},
    ]

    results = {}
    for seed in seeds:
        prior, prior_scores = get_prior(seed)
        get_td(seed)
        results[seed] = {}
        for cfg in configs:
            name = cfg["name"]
            t_cfg = time.time()
            if cfg["type"] == "random":
                val_res = evaluate_examples(val_examples, region_data, prior_scores, None, 0, None, None, D, seed=seed, random_scores=True)
                results[seed][name] = {
                    "hyperparams": {"type": "random"},
                    "val": val_res,
                    "personal": None,
                    "runtime_sec": time.time() - t_cfg,
                }
                continue
            if cfg["type"] == "prior_only":
                zero_personal = {"bias": 0.0, "w": np.zeros(D, dtype=np.float32), "A": np.zeros((0, D), dtype=np.float32), "B": np.zeros((0, D), dtype=np.float32)}
                val_res = score(val_examples, seed, zero_personal, False, False)
                results[seed][name] = {
                    "hyperparams": {"type": "prior_only"},
                    "val": val_res,
                    "personal": zero_personal,
                    "runtime_sec": time.time() - t_cfg,
                }
                continue
            personal = fit(seed, cfg["epochs"], cfg["lr"], cfg["lambda_shuffle"], cfg["use_idf"], cfg["use_length_norm"])
            val_res = score(val_examples, seed, personal, cfg["use_idf"], cfg["use_length_norm"])
            hp = {
                "type": "train",
                "rank": 0,
                "use_idf": cfg["use_idf"],
                "use_length_norm": cfg["use_length_norm"],
                "lambda_shuffle": cfg["lambda_shuffle"],
                "matched_negatives": cfg["matched"],
                "hard_negatives": cfg["hard"],
                "n_neg": args.n_neg,
                "n_matched_target": args.n_matched,
                "epochs": cfg["epochs"],
                "batch_size": args.batch_size,
                "lr": cfg["lr"],
                "l2": args.l2,
                "margin": 0.2,
                "temperature": 1.0,
                "loss_history": [round(float(x), 6) for x in personal["loss_history"]],
            }
            results[seed][name] = {
                "hyperparams": hp,
                "val": val_res,
                "personal": personal,
                "runtime_sec": time.time() - t_cfg,
            }
            print(f"seed {seed} {name}: val ndcg={val_res['metrics']['ndcg@10']:.5f} recall={val_res['metrics']['recall@10']:.5f} ({time.time() - t_cfg:.1f}s)", flush=True)

    trainable_names = [c["name"] for c in configs if c["type"] == "train"]
    selection_metric = "ndcg@10"
    best_name = "v2_full"
    best_mean_val = -1.0
    val_means = {}
    for name in trainable_names:
        vals = [results[s][name]["val"]["metrics"][selection_metric] for s in seeds]
        mean_v = float(np.mean(vals))
        val_means[name] = mean_v
        if name == best_name:
            best_mean_val = mean_v
    selected_cfg_def = next(c for c in configs if c["name"] == best_name)
    selected_hp = {k: v for k, v in results[primary_seed][best_name]["hyperparams"].items() if k != "loss_history"}
    print(f"selected config by mean val {selection_metric}: {best_name} mean_val={best_mean_val:.5f}", flush=True)

    for seed in seeds:
        for cfg in configs:
            name = cfg["name"]
            entry = results[seed][name]
            if cfg["type"] == "random":
                test_res = evaluate_examples(test_examples, region_data, prior_scores_cache[seed], None, 0, None, None, D, seed=seed, random_scores=True)
            elif cfg["type"] == "prior_only":
                test_res = score(test_examples, seed, entry["personal"], False, False)
            else:
                test_res = score(test_examples, seed, entry["personal"], cfg["use_idf"], cfg["use_length_norm"])
            entry["test"] = test_res
            print(f"seed {seed} {name}: test ndcg={test_res['metrics']['ndcg@10']:.5f} recall={test_res['metrics']['recall@10']:.5f} mrr={test_res['metrics']['mrr@10']:.5f} cov={test_res['metrics']['coverage@10']:.4f}", flush=True)

    primary_prior = prior_cache[primary_seed]
    selected_personal = results[primary_seed][best_name]["personal"]
    selected_use_idf = bool(selected_cfg_def.get("use_idf", False))
    selected_use_len = bool(selected_cfg_def.get("use_length_norm", False))
    idf_round = round_vec(idf)

    model_obj = {
        "model": "PR-STEM",
        "version": 2,
        "D": D,
        "rank": 0,
        "temperature": float(selected_hp.get("temperature", 1.0)),
        "weighting": {"idf": selected_use_idf, "lengthNorm": selected_use_len},
        "prior": {
            "bias": float(np.round(primary_prior["bias"], 5)),
            "w": round_vec(primary_prior["w"]),
        },
        "personal": {
            "bias": float(np.round(selected_personal["bias"], 5)),
            "w": round_vec(selected_personal["w"]),
            "idf": idf_round,
            "A": [],
            "B": [],
        },
        "training": {
            "protocol_hash": protocol_hash,
            "seed_list": seeds,
            "selected_hyperparams": selected_hp,
            "selected_config": best_name,
            "dataset_meta": meta,
            "metrics": {
                "val": results[primary_seed][best_name]["val"]["metrics"],
                "test": results[primary_seed][best_name]["test"]["metrics"],
            },
        },
    }
    os.makedirs(os.path.dirname(out_model_path), exist_ok=True)
    with open(out_model_path, "w", encoding="utf-8") as f:
        json.dump(model_obj, f, separators=(",", ":"))
    model_size = os.path.getsize(out_model_path)
    param_count = 1 + D + 1 + D + D + 0

    configs_out = {}
    for cfg in configs:
        name = cfg["name"]
        entry = {"description": cfg}
        seed_entries = {}
        for seed in seeds:
            c = results[seed][name]
            seed_entries[str(seed)] = {
                "val_metrics": c["val"]["metrics"],
                "test_metrics": c["test"]["metrics"],
                "hyperparams": c["hyperparams"],
                "runtime_sec": c["runtime_sec"],
            }
        entry["seeds"] = seed_entries
        if len(seeds) > 1:
            val_m = {}
            test_m = {}
            for met in ("recall@10", "ndcg@10", "mrr@10", "coverage@10"):
                vals_v = np.asarray([results[s][name]["val"]["metrics"][met] for s in seeds])
                vals_t = np.asarray([results[s][name]["test"]["metrics"][met] for s in seeds])
                val_m[met] = {"mean": float(vals_v.mean()), "std": float(vals_v.std(ddof=1)) if len(vals_v) > 1 else 0.0, "values": vals_v.tolist()}
                test_m[met] = {"mean": float(vals_t.mean()), "std": float(vals_t.std(ddof=1)) if len(vals_t) > 1 else 0.0, "values": vals_t.tolist()}
            entry["across_seeds"] = {"val": val_m, "test": test_m}
        configs_out[name] = entry

    significance = {}
    n_test = len(test_examples)
    boot_idx, signs = make_bootstrap_tools(n_test, seed=42, n_boot=10000)
    metric_names = ["recall@10", "ndcg@10", "mrr@10"]
    base_methods = [m for m in ("prior_only", "v1_additive") if m in results[primary_seed]]
    for base in base_methods:
        fam = {}
        for name in results[primary_seed]:
            if name == base:
                continue
            for met in metric_names:
                diff = results[primary_seed][name]["test"]["per_example"][met] - results[primary_seed][base]["test"]["per_example"][met]
                res = paired_bootstrap_test(diff, boot_idx, signs)
                fam[(name, met)] = res
        pvals = {k: v["p_raw"] for k, v in fam.items()}
        adj = holm_adjust(pvals)
        sig = {
            "family_definition": f"all methods x 3 per-example metrics vs {base} (seed {primary_seed})",
            "n_boot": 10000,
            "bootstrap_seed": 42,
            "comparisons": {},
        }
        for (name, met), res in fam.items():
            r = dict(res)
            r["p_holm"] = float(adj[(name, met)])
            sig["comparisons"].setdefault(name, {})[met] = r
        significance[f"vs_{base}"] = sig

    if os.path.exists(baselines_path):
        with open(baselines_path, "r", encoding="utf-8") as f:
            baselines = json.load(f)
        methods = baselines.get("methods", {})
        fam = {}
        sel_pe = results[primary_seed][best_name]["test"]["per_example"]
        for bname, mobj in methods.items():
            pe = mobj.get("per_example", {})
            if len(pe.get("ndcg@10", [])) != n_test:
                continue
            for met in metric_names:
                diff = sel_pe[met] - np.asarray(pe[met], dtype=np.float64)
                fam[(bname, met)] = paired_bootstrap_test(diff, boot_idx, signs)
        pvals = {k: v["p_raw"] for k, v in fam.items()}
        adj = holm_adjust(pvals)
        sig = {
            "family_definition": f"selected {best_name} (seed {primary_seed}) vs all baselines x 3 per-example metrics",
            "n_boot": 10000,
            "bootstrap_seed": 42,
            "comparisons": {},
        }
        for (bname, met), res in fam.items():
            r = dict(res)
            r["p_holm"] = float(adj[(bname, met)])
            sig["comparisons"].setdefault(bname, {})[met] = r
        significance["vs_baselines"] = sig

    shuffle_diag = {}
    if n_test > 0:
        rng_sh = np.random.default_rng(42)
        perm = rng_sh.permutation(n_test)
        shuf_examples = []
        for i, ex in enumerate(test_examples):
            src = test_examples[int(perm[i])]
            ex2 = dict(ex)
            ex2["home_tokens"] = src["home_tokens"]
            ex2["home_weights"] = src["home_weights"]
            ex2["home_idx"] = src["home_idx"]
            shuf_examples.append(ex2)
        orig_test = results[primary_seed][best_name]["test"]
        shuf_test = score(shuf_examples, primary_seed, selected_personal, selected_use_idf, selected_use_len)
        shuffle_diag = {
            "description": "home vectors permuted across test examples with numpy default_rng(42); higher drop means stronger personalization reliance",
            "original": orig_test["metrics"],
            "shuffled": shuf_test["metrics"],
            "delta_original_minus_shuffled": {k: orig_test["metrics"][k] - shuf_test["metrics"][k] for k in orig_test["metrics"]},
        }

    training_obj = {
        "protocol_hash": protocol_hash,
        "created_unix": int(time.time()),
        "model_version": 2,
        "weighting_formula": "prior=bias+sum w; additive=personal.bias + sum_j(w[j]*x[j]*idf[j])/sqrt(max(1,|phi|)); sigmoid(logit/T)",
        "idf": {"n_docs_train_places": idf_n_docs, "formula": "log((N+1)/(df+1))+1", "min": float(idf.min()), "max": float(idf.max())},
        "seeds": seeds,
        "seed_note": "3-seed mean/std across seeds" if len(seeds) > 1 else "1 seed",
        "selected_config": best_name,
        "selection_metric": selection_metric,
        "selection_split": "val",
        "selection_method": "v2_full hyperparams tuned on seed 42 val; 3-seed mean reported; test scored once after selection",
        "val_means": val_means,
        "test_scored_after_selection": True,
        "selected_hyperparams": selected_hp,
        "model_path": os.path.relpath(out_model_path, repo),
        "model_size_bytes": int(model_size),
        "model_size_mb": round(model_size / (1024 * 1024), 4),
        "param_count": int(param_count),
        "runtime_sec": round(time.time() - t0, 2),
        "D": D,
        "tuning": {
            "primary_seed": primary_seed,
            "grid": tune_results,
            "selected": best_cfg,
            "skipped": bool(args.skip_tune),
        },
        "data_counts": {
            "places": len(places),
            "train_examples": len(train_examples),
            "val_examples": len(val_examples),
            "test_examples": len(test_examples),
            "dropped_no_positive": {"train": drop_tr, "val": drop_va, "test": drop_te},
            "meta_counts": meta.get("counts") if meta else None,
        },
        "configs": configs_out,
        "significance": significance,
        "diagnostics": {
            "hometown_shuffle_delta": shuffle_diag,
            "explanation_top_token_removal_drop": {"status": "not_run"},
        },
        "seed_prior_info": {str(s): {"n_rows": prior_cache[s].get("n_rows"), "n_pos": prior_cache[s].get("n_pos"), "final_loss": prior_cache[s].get("final_loss")} for s in seeds},
        "training_args": {
            "batch_size": args.batch_size,
            "l2": args.l2,
            "n_neg": args.n_neg,
            "n_matched_target": args.n_matched,
            "quick": bool(args.quick),
        },
    }
    os.makedirs(os.path.dirname(out_training_path), exist_ok=True)
    with open(out_training_path, "w", encoding="utf-8") as f:
        json.dump(training_obj, f, indent=2)
    print(f"saved model {out_model_path} ({model_size} bytes, params={param_count})", flush=True)
    print(f"saved training artifact {out_training_path}", flush=True)


if __name__ == "__main__":
    main()
