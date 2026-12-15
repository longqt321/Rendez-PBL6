from __future__ import annotations

import json
from collections import defaultdict
from pathlib import Path

import numpy as np
import scipy.sparse as sp

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "backend" / "data" / "external" / "movielens1m" / "ml-1m"
OUT = ROOT / "backend" / "data" / "eval" / "rec-eval-ml1m-hetero.json"

SEED = 42
DIM = 48
EPOCHS = 120
LR = 0.035
REG = 1e-3
MIN_RATINGS = 10
MIN_RATING_VALUE = 4.0
EVAL_USERS = 2000
PROFILE_BETA = 1.0


def mulberry32(seed: int):
    state = seed & 0xFFFFFFFF

    def rng() -> float:
        nonlocal state
        state = (state + 0x6D2B79F5) & 0xFFFFFFFF
        t = state
        t = ((t ^ (t >> 15)) * (t | 1)) & 0xFFFFFFFF
        t = (t + (((t ^ (t >> 7)) * (t | 61)) & 0xFFFFFFFF)) & 0xFFFFFFFF
        return ((t ^ (t >> 14)) & 0xFFFFFFFF) / 4294967296.0

    return rng


def seeded_shuffle(items: list, rng) -> list:
    out = list(items)
    for i in range(len(out) - 1, 0, -1):
        j = int(rng() * (i + 1))
        out[i], out[j] = out[j], out[i]
    return out


def load_ratings() -> list[tuple[str, str, float, int]]:
    rows: list[tuple[str, str, float, int]] = []
    with (DATA_DIR / "ratings.dat").open(encoding="latin1") as fh:
        for line in fh:
            parts = line.rstrip("\n").split("::")
            if len(parts) != 4:
                continue
            uid, iid, rating, ts = parts
            value = float(rating)
            if value < MIN_RATING_VALUE:
                continue
            rows.append((uid, iid, value, int(ts)))
    return rows


def load_genres() -> dict[str, list[str]]:
    out: dict[str, list[str]] = {}
    with (DATA_DIR / "movies.dat").open(encoding="latin1") as fh:
        for line in fh:
            parts = line.rstrip("\n").split("::")
            if len(parts) != 3:
                continue
            out[parts[0]] = parts[2].split("|")
    return out


def build_split(rows, genres):
    by_user: dict[str, list[tuple[str, str, float, int]]] = defaultdict(list)
    universe: set[str] = set()
    for row in rows:
        universe.add(row[1])
        by_user[row[0]].append(row)
    for lst in by_user.values():
        lst.sort(key=lambda x: x[3])

    item_ids = sorted(universe)
    i2idx = {iid: i for i, iid in enumerate(item_ids)}
    genre_names = sorted({g for gs in genres.values() for g in gs})
    g2idx = {g: i for i, g in enumerate(genre_names)}
    item_genres = [[g2idx[g] for g in genres.get(iid, [])] for iid in item_ids]

    users = sorted(uid for uid, lst in by_user.items() if len(lst) >= MIN_RATINGS)
    u2idx = {uid: i for i, uid in enumerate(users)}

    train_pairs: list[tuple[int, int, float]] = []
    user_seen: dict[int, set[int]] = defaultdict(set)
    test_by_user: dict[int, int] = {}
    val_by_user: dict[int, int] = {}

    for uid in users:
        lst = by_user[uid]
        test, val, train = lst[-1], lst[-2], lst[:-2]
        seen = {i2idx[r[1]] for r in train}
        ti, vi = i2idx[test[1]], i2idx[val[1]]
        if ti in seen or vi in seen or ti == vi:
            continue
        ui = u2idx[uid]
        test_by_user[ui] = ti
        val_by_user[ui] = vi
        for r in train:
            pi = i2idx[r[1]]
            user_seen[ui].add(pi)
            train_pairs.append((ui, pi, r[2]))

    shuffled = seeded_shuffle(list(u2idx.keys()), mulberry32(SEED))
    eval_users = [u2idx[uid] for uid in shuffled[:EVAL_USERS] if u2idx[uid] in test_by_user]

    return {
        "item_ids": item_ids,
        "item_genres": item_genres,
        "n_users": len(users),
        "n_genres": len(genre_names),
        "train_pairs": train_pairs,
        "user_seen": user_seen,
        "eval_pairs": [(u, test_by_user[u]) for u in eval_users],
        "val_pairs": [(u, val_by_user[u]) for u in eval_users if u in val_by_user],
    }


def build_sparse_norm(n_src: int, n_dst: int, edges, edge_w: np.ndarray | None = None) -> sp.csr_matrix:
    if not edges:
        return sp.csr_matrix((n_src, n_dst), dtype=np.float32)
    rows = np.fromiter((s for s, _ in edges), dtype=np.int32, count=len(edges))
    cols = np.fromiter((d for _, d in edges), dtype=np.int32, count=len(edges))
    data = np.ones(len(edges), dtype=np.float32) if edge_w is None else edge_w.astype(np.float32)
    adj = sp.csr_matrix((data, (rows, cols)), shape=(n_src, n_dst), dtype=np.float32)
    deg_s = np.asarray(adj.sum(axis=1)).ravel()
    deg_d = np.asarray(adj.sum(axis=0)).ravel()
    inv_s = np.where(deg_s > 0, 1.0 / np.sqrt(np.maximum(deg_s, 1e-9)), 0.0).astype(np.float32)
    inv_d = np.where(deg_d > 0, 1.0 / np.sqrt(np.maximum(deg_d, 1e-9)), 0.0).astype(np.float32)
    return (sp.diags(inv_s) @ adj @ sp.diags(inv_d)).tocsr()


def compute_idf(n_items: int, n_genres: int, item_genres) -> np.ndarray:
    df = np.zeros(n_genres, dtype=np.float64)
    for gs in item_genres:
        for g in gs:
            df[g] += 1.0
    return (np.log((n_items + 1.0) / (df + 1.0)) + 1.0).astype(np.float32)


def build_genre_matrix(n_items: int, n_genres: int, item_genres, idf: np.ndarray) -> np.ndarray:
    mat = np.zeros((n_items, n_genres), dtype=np.float32)
    for i, gs in enumerate(item_genres):
        for g in gs:
            mat[i, g] = idf[g]
    return mat / np.maximum(np.linalg.norm(mat, axis=1, keepdims=True), 1e-6)


def propagate_sparse(adj: sp.csr_matrix, e_src, e_dst):
    return np.asarray(adj @ e_dst, dtype=np.float32), np.asarray(adj.T @ e_src, dtype=np.float32)


def scatter_add(index: np.ndarray, values: np.ndarray, size: int) -> np.ndarray:
    out = np.zeros((size, values.shape[1]), dtype=np.float32)
    for dim in range(values.shape[1]):
        out[:, dim] = np.bincount(index, weights=values[:, dim], minlength=size)[:size]
    return out


def sigmoid(x):
    return 1.0 / (1.0 + np.exp(-np.clip(x, -20.0, 20.0)))


def evaluate(u_emb, i_emb, pairs, user_seen, genre_mat=None, profile_beta: float = 0.0):
    r5 = r10 = r20 = ndcg10 = mrr = 0.0
    covered: set[int] = set()
    for ui, target in pairs:
        scores = i_emb @ u_emb[ui]
        if profile_beta > 0 and genre_mat is not None:
            hist = list(user_seen.get(ui, ()))
            if hist:
                prof = genre_mat[hist].sum(axis=0)
                nrm = float(np.linalg.norm(prof))
                if nrm > 0:
                    scores = scores + profile_beta * (genre_mat @ (prof / nrm))
        for s in user_seen[ui]:
            scores[s] = -1e9
        ranked = np.argsort(-scores)
        for idx in ranked[:10]:
            covered.add(int(idx))
        pos = int(np.where(ranked == target)[0][0])
        if pos < 5:
            r5 += 1.0
        if pos < 10:
            r10 += 1.0
            ndcg10 += 1.0 / np.log2(pos + 2)
        if pos < 20:
            r20 += 1.0
        mrr += 1.0 / (pos + 1)
    n = max(1, len(pairs))
    return {
        "recall5": r5 / n,
        "recall10": r10 / n,
        "recall20": r20 / n,
        "ndcg10": ndcg10 / n,
        "mrr": mrr / n,
        "coverage": len(covered) / len(i_emb),
    }


def train(mode: str, data: dict, rel_weights: dict[str, float], epochs: int | None = None):
    epochs = epochs or EPOCHS
    rng = np.random.default_rng(SEED)
    n_users = data["n_users"]
    n_items = len(data["item_ids"])
    n_genres = data["n_genres"]

    e_u = rng.normal(0.0, 0.1, size=(n_users, DIM)).astype(np.float32)
    e_i = rng.normal(0.0, 0.1, size=(n_items, DIM)).astype(np.float32)
    e_g = rng.normal(0.0, 0.1, size=(n_genres, DIM)).astype(np.float32)

    ui_edges = list({(u, i) for u, i, _ in data["train_pairs"]})
    idf = compute_idf(n_items, n_genres, data["item_genres"])
    idf_power = 0.0 if mode == "lightgcn" else 1.0
    profile_beta = PROFILE_BETA if "profile" in mode else 0.0
    ig_edges = [(i, g) for i, gs in enumerate(data["item_genres"]) for g in gs]
    ig_w = np.array([idf[g] ** idf_power for _, g in ig_edges], dtype=np.float32)
    genre_mat = build_genre_matrix(n_items, n_genres, data["item_genres"], idf)
    users_arr = np.array([u for u, _, _ in data["train_pairs"]], dtype=np.int32)
    pos_arr = np.array([i for _, i, _ in data["train_pairs"]], dtype=np.int32)
    w_arr = np.array([w for _, _, w in data["train_pairs"]], dtype=np.float32)
    n_pairs = len(users_arr)
    active = np.array(sorted({i for _, i in ui_edges}), dtype=np.int32)

    adj_ui = build_sparse_norm(n_users, n_items, ui_edges)
    adj_ig_t = build_sparse_norm(n_items, n_genres, ig_edges, ig_w)

    gi_rows = np.fromiter((i for i, gs in enumerate(data["item_genres"]) for _ in gs), dtype=np.int32)
    gi_cols = np.fromiter((g for gs in data["item_genres"] for g in gs), dtype=np.int32)
    item_genre_indicator = sp.csr_matrix(
        (np.array([idf[g] ** idf_power for gs in data["item_genres"] for g in gs], dtype=np.float32), (gi_rows, gi_cols)),
        shape=(n_items, n_genres),
    )

    seen_rows = np.fromiter((u for u, items in data["user_seen"].items() for _ in items), dtype=np.int32)
    seen_cols = np.fromiter((i for items in data["user_seen"].values() for i in items), dtype=np.int32)
    seen_mat = sp.csr_matrix(
        (np.ones(len(seen_rows), dtype=np.float32), (seen_rows, seen_cols)),
        shape=(n_users, n_items),
    )

    use_attr = mode != "bpr-mf" and mode != "lightgcn"
    use_cov = "cov" in mode
    cov_edges: list[tuple[int, int]] = []
    if use_cov:
        by_user: dict[int, list[int]] = defaultdict(list)
        for u, i in ui_edges:
            by_user[u].append(i)
        for items in by_user.values():
            uniq = sorted(set(items))[:30]
            for a in range(len(uniq)):
                for b in range(a + 1, len(uniq)):
                    cov_edges.append((uniq[a], uniq[b]))
    adj_cov = build_sparse_norm(n_items, n_items, cov_edges) if cov_edges else None

    names = ["ui"] + (["ig"] if use_attr else []) + (["cov"] if use_cov and cov_edges else [])
    rel = np.array(
        [float(rel_weights.get(nm, 1.0 if nm == "ui" else 0.0)) for nm in names],
        dtype=np.float32,
    )

    def forward():
        if mode == "bpr-mf":
            return e_u, e_i
        if mode == "lightgcn":
            u1, i1 = propagate_sparse(adj_ui, e_u, e_i)
            u2, i2 = propagate_sparse(adj_ui, u1, i1)
            return (e_u + u1 + u2) / 3.0, (e_i + i1 + i2) / 3.0
        u1, i1_ui = propagate_sparse(adj_ui, e_u, e_i)
        i1 = rel[names.index("ui")] * i1_ui
        g1 = None
        if use_attr:
            i1_ig, g1 = propagate_sparse(adj_ig_t, e_i, e_g)
            i1 = i1 + rel[names.index("ig")] * i1_ig
        if use_cov and adj_cov is not None:
            i1_cov = np.asarray(adj_cov @ e_i, dtype=np.float32)
            i1 = i1 + rel[names.index("cov")] * i1_cov
        u2, i2_ui = propagate_sparse(adj_ui, u1, i1)
        i2 = rel[names.index("ui")] * i2_ui
        if use_attr:
            i2_ig, _ = propagate_sparse(adj_ig_t, i1, g1)
            i2 = i2 + rel[names.index("ig")] * i2_ig
        if use_cov and adj_cov is not None:
            i2_cov = np.asarray(adj_cov @ i1, dtype=np.float32)
            i2 = i2 + rel[names.index("cov")] * i2_cov
        return (e_u + u1 + u2) / 3.0, (e_i + i1 + i2) / 3.0

    momentum = 0.85
    m_u = np.zeros_like(e_u)
    m_i = np.zeros_like(e_i)
    m_g = np.zeros_like(e_g)
    best_val = -1.0
    best_state = None
    loss_hist: list[float] = []
    val_curve: list[float] = []

    for _ in range(epochs):
        u_emb, i_emb = forward()
        neg = rng.choice(active, size=n_pairs)
        for _ in range(5):
            bad = np.asarray(seen_mat[users_arr, neg]).ravel() > 0
            if not bad.any():
                break
            neg[bad] = rng.choice(active, size=int(bad.sum()))

        xu = u_emb[users_arr]
        xp = i_emb[pos_arr]
        xn = i_emb[neg]
        diff = np.einsum("ij,ij->i", xu, xp - xn)
        sig = 1.0 / (1.0 + np.exp(np.clip(diff, -20.0, 20.0)))
        sw = np.minimum(2.0, 0.5 + 0.25 * w_arr)
        total = float(np.sum(-np.log(np.maximum(1e-7, sig)) * sw))

        g = -(1.0 - sig) * sw
        gx = g[:, None]
        gu = scatter_add(users_arr, gx * (xp - xn), n_users) + REG * e_u
        gi = (
            scatter_add(pos_arr, gx * xu, n_items)
            - scatter_add(neg, gx * xu, n_items)
            + REG * e_i
        )
        gg = np.zeros_like(e_g)
        if use_attr:
            s_pos = scatter_add(pos_arr, gx * xu, n_items)
            s_neg = scatter_add(neg, gx * xu, n_items)
            gg = 0.3 * (
                item_genre_indicator.T @ s_pos - item_genre_indicator.T @ s_neg
            ) + REG * e_g

        for grad in (gu, gi, gg):
            np.clip(grad, -2.0, 2.0, out=grad)
        m_u = momentum * m_u + LR * gu
        m_i = momentum * m_i + LR * gi
        m_g = momentum * m_g + LR * gg
        e_u -= m_u
        e_i -= m_i
        e_g -= m_g
        loss_hist.append(total / max(1, n_pairs))

        val = evaluate(u_emb, i_emb, data["val_pairs"], data["user_seen"], genre_mat, profile_beta)
        val_curve.append(val["ndcg10"])
        if val["ndcg10"] > best_val:
            best_val = val["ndcg10"]
            best_state = {"u": u_emb.copy(), "i": i_emb.copy(), "val": val}

    return {
        "mode": mode,
        "best": best_state,
        "loss_hist": loss_hist,
        "val_curve": val_curve,
        "rel": rel.tolist(),
    }


GRID = (
    {"ui": 1.0, "ig": 0.3},
)


def main():
    rows = load_ratings()
    genres = load_genres()
    data = build_split(rows, genres)
    idf_main = compute_idf(len(data["item_ids"]), data["n_genres"], data["item_genres"])
    genre_mat = build_genre_matrix(len(data["item_ids"]), data["n_genres"], data["item_genres"], idf_main)
    print(
        f"ML-1M positive={len(rows)} items={len(data['item_ids'])} "
        f"genres={data['n_genres']} train={len(data['train_pairs'])} "
        f"val={len(data['val_pairs'])} test={len(data['eval_pairs'])}"
    )

    results = {}
    for mode in ("lightgcn", "hetero-geo-lightgcn", "hetero-geo-lightgcn+profile"):
        best = None
        for grid in GRID:
            res = train(mode, data, grid)
            if best is None or res["best"]["val"]["ndcg10"] > best["best"]["val"]["ndcg10"]:
                best = res
                best["grid"] = grid
        print(
            f"  val_ndcg [{mode}] first={best['val_curve'][0]:.4f} "
            f"last={best['val_curve'][-1]:.4f} best={best['best']['val']['ndcg10']:.4f} "
            f"epochs={len(best['val_curve'])}"
        )
        best["test"] = evaluate(
            best["best"]["u"], best["best"]["i"], data["eval_pairs"], data["user_seen"],
            genre_mat, PROFILE_BETA if "profile" in mode else 0.0,
        )
        results[mode] = best
        metrics = best["test"]
        print(
            f"[{mode:28s}] R@10={metrics['recall10']:.4f} "
            f"NDCG@10={metrics['ndcg10']:.4f} MRR={metrics['mrr']:.4f} grid={best['grid']}"
        )

    payload = {
        "dataset": "MovieLens 1M",
        "protocol": {
            "minRatingsPerUser": MIN_RATINGS,
            "positiveThreshold": MIN_RATING_VALUE,
            "split": "leave-one-out by timestamp (test=last, val=second-to-last)",
            "evalUsers": len(data["eval_pairs"]),
            "seed": SEED,
        },
        "models": {name: results[name]["test"] for name in results},
        "selectedRelWeights": {name: results[name]["grid"] for name in results},
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(payload, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"Saved -> {OUT}")


if __name__ == "__main__":
    main()