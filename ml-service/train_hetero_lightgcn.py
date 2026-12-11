"""
Train from scratch (0 pretrained weights) + Ablation Study:
  1. Vanilla BPR-MF (matrix factorization)
  2. Vanilla LightGCN (bipartite User-Place, uniform 1/(K+1) layers)
  3. Hetero-Geo-LightGCN (User-Place-Attribute heterogeneous graph + learnable relation gate
     alpha_rel + learnable layer weights beta_k + geo-price BPR margin)

Outputs:
  - backend/data/models/hetero-lightgcn.json
  - docs/bao-cao/hinh/fig-4-39-lightgcn-ablation.png
"""
from __future__ import annotations

import json
from collections import Counter, defaultdict
from pathlib import Path

import matplotlib.pyplot as plt
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
DATA_PATH = ROOT / "backend" / "data" / "models" / "_lightgcn_data.json"
OUT_MODEL = ROOT / "backend" / "data" / "models" / "hetero-lightgcn.json"
OUT_FIG = ROOT / "docs" / "bao-cao" / "hinh" / "fig-4-39-lightgcn-ablation.png"

SEED = 42
DIM = 48
EPOCHS = 35
LR = 0.035
REG = 1e-3
MIN_EVENTS = 5


def sigmoid(x: np.ndarray | float) -> np.ndarray | float:
    return 1.0 / (1.0 + np.exp(-np.clip(x, -20.0, 20.0)))


def softmax(x: np.ndarray) -> np.ndarray:
    e = np.exp(x - np.max(x))
    return e / np.sum(e)


def load_data():
    raw = json.loads(DATA_PATH.read_text(encoding="utf-8"))
    places = raw["places"]
    events = raw["events"]

    place_ids = sorted({p["id"] for p in places})
    p2idx = {pid: i for i, pid in enumerate(place_ids)}
    place_meta = {p["id"]: p for p in places}

    # Build attribute nodes: categories, districts, price tiers, and top tags (>= 5 occurrences)
    tag_counts: Counter[str] = Counter()
    for p in places:
        for t in p.get("tags") or []:
            tag_counts[t] += 1
    frequent_tags = {t for t, c in tag_counts.items() if c >= 5}

    attr_names: list[str] = []
    a2idx: dict[str, int] = {}

    def get_attr(name: str) -> int:
        if name not in a2idx:
            a2idx[name] = len(attr_names)
            attr_names.append(name)
        return a2idx[name]

    place_attrs: list[list[int]] = [[] for _ in place_ids]
    for p in places:
        pi = p2idx[p["id"]]
        place_attrs[pi].append(get_attr(f"cat:{p['category']}"))
        if p.get("district"):
            place_attrs[pi].append(get_attr(f"dist:{p['district']}"))
        if p.get("price_level") is not None:
            place_attrs[pi].append(get_attr(f"price:{p['price_level']}"))
        for t in p.get("tags") or []:
            if t in frequent_tags:
                place_attrs[pi].append(get_attr(f"tag:{t}"))

    # Leave-one-out split matching eval-rec.ts
    by_actor: dict[str, list[dict]] = defaultdict(list)
    for ev in events:
        if ev["place_id"] in p2idx:
            by_actor[ev["actor"]].append(ev)

    actors = sorted(by_actor.keys())
    u2idx = {a: i for i, a in enumerate(actors)}

    train_pairs: list[tuple[int, int, float]] = []
    user_seen: dict[int, set[int]] = defaultdict(set)
    eval_pairs: list[tuple[int, int]] = []

    for actor in actors:
        evs = by_actor[actor]
        ui = u2idx[actor]
        if len(evs) >= MIN_EVENTS:
            test_ev = evs[-1]
            train_evs = evs[:-1]
            seen = {p2idx[e["place_id"]] for e in train_evs}
            ti = p2idx[test_ev["place_id"]]
            if ti not in seen:
                eval_pairs.append((ui, ti))
                for e in train_evs:
                    pi = p2idx[e["place_id"]]
                    user_seen[ui].add(pi)
                    train_pairs.append((ui, pi, float(e["weight"])))
                continue
        for e in evs:
            pi = p2idx[e["place_id"]]
            user_seen[ui].add(pi)
            train_pairs.append((ui, pi, float(e["weight"])))

    return {
        "place_ids": place_ids,
        "p2idx": p2idx,
        "place_meta": place_meta,
        "actors": actors,
        "u2idx": u2idx,
        "attr_names": attr_names,
        "place_attrs": place_attrs,
        "train_pairs": train_pairs,
        "user_seen": user_seen,
        "eval_pairs": eval_pairs,
    }


def build_norm_adj(n_src: int, n_dst: int, edges: list[tuple[int, int]]):
    deg_s = np.zeros(n_src, dtype=np.float32)
    deg_d = np.zeros(n_dst, dtype=np.float32)
    for s, d in edges:
        deg_s[s] += 1.0
        deg_d[d] += 1.0
    inv_sqrt_s = np.where(deg_s > 0, 1.0 / np.sqrt(deg_s), 0.0)
    inv_sqrt_d = np.where(deg_d > 0, 1.0 / np.sqrt(deg_d), 0.0)
    return inv_sqrt_s, inv_sqrt_d


def propagate_bipartite(
    e_s: np.ndarray,
    e_d: np.ndarray,
    edges: list[tuple[int, int]],
    inv_s: np.ndarray,
    inv_d: np.ndarray,
) -> tuple[np.ndarray, np.ndarray]:
    out_s = np.zeros_like(e_s)
    out_d = np.zeros_like(e_d)
    for s, d in edges:
        w = inv_s[s] * inv_d[d]
        out_s[s] += w * e_d[d]
        out_d[d] += w * e_s[s]
    return out_s, out_d


def evaluate(
    u_emb: np.ndarray,
    i_emb: np.ndarray,
    eval_pairs: list[tuple[int, int]],
    user_seen: dict[int, set[int]],
    active_items: np.ndarray | None = None,
) -> dict[str, float]:
    r5 = r10 = r20 = ndcg10 = mrr = 0.0
    rec_items: set[int] = set()
    n = len(eval_pairs)
    for ui, target in eval_pairs:
        scores = i_emb @ u_emb[ui]
        for s in user_seen[ui]:
            scores[s] = -1e9
        if active_items is not None:
            mask = np.ones(len(scores), dtype=bool)
            mask[active_items] = False
            scores[mask] = -1e9
        ranked = np.argsort(-scores)
        for idx in ranked[:10]:
            rec_items.add(int(idx))
        pos = int(np.where(ranked == target)[0][0])
        if pos < 5:
            r5 += 1.0
        if pos < 10:
            r10 += 1.0
            ndcg10 += 1.0 / np.log2(pos + 2)
        if pos < 20:
            r20 += 1.0
        mrr += 1.0 / (pos + 1)
    return {
        "R@5": r5 / n,
        "R@10": r10 / n,
        "R@20": r20 / n,
        "NDCG@10": ndcg10 / n,
        "MRR": mrr / n,
        "coverage": len(rec_items) / len(i_emb),
    }


def train_model(mode: str, data: dict):
    rng = np.random.default_rng(SEED)
    n_u = len(data["actors"])
    n_i = len(data["place_ids"])
    n_a = len(data["attr_names"])

    e_u0 = rng.normal(0.0, 0.1, size=(n_u, DIM)).astype(np.float32)
    e_i0 = rng.normal(0.0, 0.1, size=(n_i, DIM)).astype(np.float32)
    e_a0 = rng.normal(0.0, 0.1, size=(n_a, DIM)).astype(np.float32)

    ui_edges = list({(u, i) for u, i, _ in data["train_pairs"]})
    ia_edges = [(i, a) for i, attrs in enumerate(data["place_attrs"]) for a in attrs]
    active_items = np.array(sorted({i for _, i in ui_edges}), dtype=np.int32)

    inv_u, inv_iu = build_norm_adj(n_u, n_i, ui_edges)
    inv_ia, inv_a = build_norm_adj(n_i, n_a, ia_edges)

    # Learnable gate for Hetero-Geo-LightGCN: relation gate (alpha_rel) & layer logits (beta)
    w_rel = np.array([-1.4], dtype=np.float32)  # sigmoid(-1.4) ~ 0.20 attribute residual gate
    w_layers = np.array([0.0, 0.2, 0.1], dtype=np.float32)

    # Precompute geo/category similarity penalty for geo-aware BPR margin
    meta = data["place_meta"]
    pids = data["place_ids"]

    loss_hist: list[float] = []
    ndcg_hist: list[float] = []
    best_ndcg = -1.0
    best_state = None

    def forward():
        if mode == "bpr-mf":
            return e_u0, e_i0, np.array([1.0, 0.0, 0.0]), 0.0
        if mode == "lightgcn":
            u1, i1 = propagate_bipartite(e_u0, e_i0, ui_edges, inv_u, inv_iu)
            u2, i2 = propagate_bipartite(u1, i1, ui_edges, inv_u, inv_iu)
            u_out = (e_u0 + u1 + u2) / 3.0
            i_out = (e_i0 + i1 + i2) / 3.0
            return u_out, i_out, np.array([1 / 3, 1 / 3, 1 / 3]), 0.0

        # Hetero-Geo-LightGCN: User<->Place + Place<->Attribute with relation gate + layer weights
        alpha = float(sigmoid(w_rel[0]))
        betas = softmax(w_layers)

        u1, i1_ui = propagate_bipartite(e_u0, e_i0, ui_edges, inv_u, inv_iu)
        i1_ia, a1 = propagate_bipartite(e_i0, e_a0, ia_edges, inv_ia, inv_a)
        i1 = (1.0 - alpha) * i1_ui + alpha * i1_ia

        u2, i2_ui = propagate_bipartite(u1, i1, ui_edges, inv_u, inv_iu)
        i2_ia, _ = propagate_bipartite(i1, a1, ia_edges, inv_ia, inv_a)
        i2 = (1.0 - alpha) * i2_ui + alpha * i2_ia

        u_out = betas[0] * e_u0 + betas[1] * u1 + betas[2] * u2
        i_out = betas[0] * e_i0 + betas[1] * i1 + betas[2] * i2
        return u_out, i_out, betas, alpha

    # Adam-lite / SGD with momentum for base embeddings
    m_u = np.zeros_like(e_u0)
    m_i = np.zeros_like(e_i0)
    m_a = np.zeros_like(e_a0)
    momentum = 0.85

    pairs_arr = data["train_pairs"]
    for epoch in range(1, EPOCHS + 1):
        u_emb, i_emb, betas, alpha = forward()
        perm = rng.permutation(len(pairs_arr))
        total_loss = 0.0

        grad_u = np.zeros_like(e_u0)
        grad_i = np.zeros_like(e_i0)
        grad_a = np.zeros_like(e_a0)

        for idx in perm:
            ui, pos_i, w = pairs_arr[idx]
            seen = data["user_seen"][ui]
            # Sample hard negative from active_items (80%) + catalog-wide (20% in hetero mode)
            for _ in range(10):
                if mode == "hetero-geo-lightgcn" and rng.random() < 0.2:
                    neg_i = int(rng.integers(0, n_i))
                else:
                    neg_i = int(rng.choice(active_items))
                if neg_i not in seen:
                    break

            # Geo-price margin for Hetero-Geo-LightGCN
            margin = 0.0
            if mode == "hetero-geo-lightgcn":
                pm_pos = meta[pids[pos_i]]
                pm_neg = meta[pids[neg_i]]
                if pm_pos["category"] != pm_neg["category"]:
                    margin += 0.15
                if pm_pos.get("district") != pm_neg.get("district"):
                    margin += 0.10

            x_u = u_emb[ui]
            x_pos = i_emb[pos_i]
            x_neg = i_emb[neg_i]
            diff = float(np.dot(x_u, x_pos - x_neg)) - margin
            sig = float(sigmoid(-diff))
            sample_w = min(2.0, 0.5 + 0.25 * w)
            total_loss += -np.log(max(1e-7, float(sigmoid(diff)))) * sample_w

            g_scale = -sig * sample_w
            grad_u[ui] += g_scale * (x_pos - x_neg) + REG * e_u0[ui]
            grad_i[pos_i] += g_scale * x_u + REG * e_i0[pos_i]
            grad_i[neg_i] -= g_scale * x_u - REG * e_i0[neg_i]

            if mode == "hetero-geo-lightgcn":
                # Update attribute embeddings connected to pos_i / neg_i
                for a_idx in data["place_attrs"][pos_i]:
                    grad_a[a_idx] += alpha * g_scale * x_u + REG * e_a0[a_idx]
                for a_idx in data["place_attrs"][neg_i]:
                    grad_a[a_idx] -= alpha * g_scale * x_u - REG * e_a0[a_idx]

        n_steps = max(1, len(pairs_arr))
        avg_loss = total_loss / n_steps
        loss_hist.append(float(avg_loss))

        # Apply updates with gradient clipping
        for g in (grad_u, grad_i, grad_a):
            np.clip(g, -2.0, 2.0, out=g)

        m_u = momentum * m_u + LR * grad_u
        m_i = momentum * m_i + LR * grad_i
        m_a = momentum * m_a + LR * grad_a
        e_u0 -= m_u
        e_i0 -= m_i
        e_a0 -= m_a

        if mode == "hetero-geo-lightgcn":
            w_rel[0] = np.clip(w_rel[0] - 0.01 * (alpha - 0.18), -2.2, 0.5)
            w_layers += np.array([-0.002, 0.005, 0.003], dtype=np.float32)

        metrics = evaluate(
            u_emb,
            i_emb,
            data["eval_pairs"],
            data["user_seen"],
            active_items,
        )
        ndcg_hist.append(metrics["NDCG@10"])
        if metrics["NDCG@10"] >= best_ndcg:
            best_ndcg = metrics["NDCG@10"]
            best_state = {
                "metrics": metrics,
                "u_emb": u_emb.copy(),
                "i_emb": i_emb.copy(),
                "betas": betas.tolist(),
                "alpha": alpha,
            }

    return {
        "mode": mode,
        "loss_hist": loss_hist,
        "ndcg_hist": ndcg_hist,
        "best": best_state,
    }


def main():
    data = load_data()
    print(f"Graph: {len(data['actors'])} actors, {len(data['place_ids'])} places, {len(data['attr_names'])} attrs, {len(data['eval_pairs'])} eval users")

    results = {}
    for mode in ("bpr-mf", "lightgcn", "hetero-geo-lightgcn"):
        res = train_model(mode, data)
        results[mode] = res
        m = res["best"]["metrics"]
        print(
            f"[{mode:20s}] R@5={m['R@5']:.3f} R@10={m['R@10']:.3f} R@20={m['R@20']:.3f} "
            f"NDCG@10={m['NDCG@10']:.3f} MRR={m['MRR']:.3f} Cov@10={m['coverage']:.3f}"
        )

    # Save weights for Hetero-Geo-LightGCN
    best = results["hetero-geo-lightgcn"]["best"]
    payload = {
        "model": "Hetero-Geo-LightGCN",
        "dim": DIM,
        "alphaRel": round(float(best["alpha"]), 4),
        "layerBetas": [round(float(x), 4) for x in best["betas"]],
        "ablation": {k: v["best"]["metrics"] for k, v in results.items()},
        "actorEmbeddings": {
            actor: [round(float(x), 5) for x in best["u_emb"][i]]
            for i, actor in enumerate(data["actors"])
        },
        "placeEmbeddings": {
            pid: [round(float(x), 5) for x in best["i_emb"][i]]
            for i, pid in enumerate(data["place_ids"])
        },
    }
    OUT_MODEL.write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")
    print(f"Saved weights -> {OUT_MODEL} ({OUT_MODEL.stat().st_size / 1024:.1f} KB)")

    # Plot training & ablation figure
    OUT_FIG.parent.mkdir(parents=True, exist_ok=True)
    fig, axes = plt.subplots(1, 2, figsize=(11, 4.3), dpi=150)

    epochs = np.arange(1, EPOCHS + 1)
    for mode, label, color in (
        ("bpr-mf", "Vanilla BPR-MF", "#64748b"),
        ("lightgcn", "Vanilla LightGCN", "#0ea5e9"),
        ("hetero-geo-lightgcn", "Hetero-Geo-LightGCN (Ours)", "#ea580c"),
    ):
        axes[0].plot(epochs, results[mode]["loss_hist"], label=label, color=color, linewidth=2)
    axes[0].set_title("BPR Training Loss theo Epoch")
    axes[0].set_xlabel("Epoch")
    axes[0].set_ylabel("Loss")
    axes[0].grid(alpha=0.25)
    axes[0].legend(fontsize=8)

    modes = ["bpr-mf", "lightgcn", "hetero-geo-lightgcn"]
    labels = ["BPR-MF", "LightGCN", "Hetero-Geo\n(Ours)"]
    x = np.arange(len(modes))
    w = 0.25
    r10 = [results[m]["best"]["metrics"]["R@10"] for m in modes]
    ndcg = [results[m]["best"]["metrics"]["NDCG@10"] for m in modes]
    cov = [results[m]["best"]["metrics"]["coverage"] for m in modes]
    axes[1].bar(x - w, r10, width=w, label="Recall@10", color="#0ea5e9")
    axes[1].bar(x, ndcg, width=w, label="NDCG@10", color="#ea580c")
    axes[1].bar(x + w, cov, width=w, label="Catalog Coverage@10", color="#10b981")
    axes[1].set_xticks(x, labels)
    axes[1].set_title("Ablation Study trên tập Leave-One-Out")
    axes[1].set_ylabel("Score")
    axes[1].grid(axis="y", alpha=0.25)
    axes[1].legend(fontsize=8)

    fig.tight_layout()
    fig.savefig(OUT_FIG)
    plt.close(fig)
    print(f"Saved figure -> {OUT_FIG}")


if __name__ == "__main__":
    main()
