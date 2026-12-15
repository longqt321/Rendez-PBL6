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
COVISIT_MIN = 2
IDF_POWER = 1.0
PROFILE_BETA = 1.0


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




    by_actor: dict[str, list[dict]] = defaultdict(list)
    for ev in events:
        if ev["place_id"] in p2idx:
            by_actor[ev["actor"]].append(ev)

    actors = sorted(by_actor.keys())
    u2idx = {a: i for i, a in enumerate(actors)}

    train_pairs: list[tuple[int, int, float]] = []
    user_seen: dict[int, set[int]] = defaultdict(set)
    eval_pairs: list[tuple[int, int]] = []
    val_pairs: list[tuple[int, int]] = []




    session_places: dict[str, set[int]] = defaultdict(set)
    for ev in events:
        pi = p2idx.get(ev["place_id"])
        if pi is None:
            continue
        sess = ev.get("session_id")
        if not sess:
            created = ev.get("created_at")
            hour_bucket = created[:13] if isinstance(created, str) else "na"
            sess = f"{ev['actor']}@{hour_bucket}"
        session_places[sess].add(pi)

    covisit_counts: Counter[tuple[int, int]] = Counter()
    for pis in session_places.values():
        if len(pis) < 2:
            continue
        ordered = sorted(pis)
        for a in range(len(ordered)):
            for b in range(a + 1, len(ordered)):
                covisit_counts[(ordered[a], ordered[b])] += 1
    covisit_edges = [pair for pair, c in covisit_counts.items() if c >= COVISIT_MIN]

    for actor in actors:
        evs = by_actor[actor]
        ui = u2idx[actor]
        if len(evs) >= MIN_EVENTS:
            test_ev = evs[-1]
            val_ev = evs[-2]
            train_evs = evs[:-2]
            seen = {p2idx[e["place_id"]] for e in train_evs}
            ti = p2idx[test_ev["place_id"]]
            vi = p2idx[val_ev["place_id"]]


            if ti not in seen and vi not in seen and ti != vi:
                eval_pairs.append((ui, ti))
                val_pairs.append((ui, vi))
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
        "val_pairs": val_pairs,
        "covisit_edges": covisit_edges,
    }


def build_norm_adj(n_src: int, n_dst: int, edges: list[tuple[int, int]]):
    deg_s = np.zeros(n_src, dtype=np.float32)
    deg_d = np.zeros(n_dst, dtype=np.float32)
    for s, d in edges:
        deg_s[s] += 1.0
        deg_d[d] += 1.0
    with np.errstate(divide="ignore"):
        inv_sqrt_s = np.where(deg_s > 0, 1.0 / np.sqrt(np.maximum(deg_s, 1.0)), 0.0)
        inv_sqrt_d = np.where(deg_d > 0, 1.0 / np.sqrt(np.maximum(deg_d, 1.0)), 0.0)
    return inv_sqrt_s, inv_sqrt_d


def compute_idf(place_attrs: list[list[int]], n_places: int, n_attrs: int) -> np.ndarray:
    df = np.zeros(n_attrs, dtype=np.float64)
    for attrs in place_attrs:
        for a in attrs:
            df[a] += 1.0
    return (np.log((n_places + 1.0) / (df + 1.0)) + 1.0).astype(np.float32)


def build_weighted_ia(
    place_attrs: list[list[int]], idf: np.ndarray, power: float
) -> tuple[list[tuple[int, int]], dict[tuple[int, int], float]]:
    edges: list[tuple[int, int]] = []
    weights: dict[tuple[int, int], float] = {}
    for i, attrs in enumerate(place_attrs):
        for a in attrs:
            edges.append((i, a))
            weights[(i, a)] = float(idf[a] ** power)
    return edges, weights


def build_attr_matrix(place_attrs: list[list[int]], idf: np.ndarray) -> np.ndarray:
    mat = np.zeros((len(place_attrs), len(idf)), dtype=np.float32)
    for i, attrs in enumerate(place_attrs):
        for a in attrs:
            mat[i, a] = idf[a]
    mat /= np.maximum(np.linalg.norm(mat, axis=1, keepdims=True), 1e-6)
    return mat


def propagate_bipartite(
    e_s: np.ndarray,
    e_d: np.ndarray,
    edges: list[tuple[int, int]],
    inv_s: np.ndarray,
    inv_d: np.ndarray,
    edge_weights: dict[tuple[int, int], float] | None = None,
) -> tuple[np.ndarray, np.ndarray]:
    out_s = np.zeros_like(e_s)
    out_d = np.zeros_like(e_d)
    for s, d in edges:
        w = inv_s[s] * inv_d[d]
        if edge_weights is not None:
            w = w * edge_weights[(s, d)]
        out_s[s] += w * e_d[d]
        out_d[d] += w * e_s[s]
    return out_s, out_d


def evaluate(
    u_emb: np.ndarray,
    i_emb: np.ndarray,
    eval_pairs: list[tuple[int, int]],
    user_seen: dict[int, set[int]],
    active_items: np.ndarray | None = None,
    attr_matrix: np.ndarray | None = None,
    profile_beta: float = 0.0,
) -> dict[str, float]:
    r5 = r10 = r20 = ndcg10 = mrr = 0.0
    rec_items: set[int] = set()
    n = len(eval_pairs)
    active_mask = None
    if active_items is not None:
        active_mask = np.ones(i_emb.shape[0], dtype=bool)
        active_mask[active_items] = False
    for ui, target in eval_pairs:
        scores = i_emb @ u_emb[ui]
        if profile_beta > 0 and attr_matrix is not None:
            hist = list(user_seen.get(ui, ()))
            if hist:
                prof = attr_matrix[hist].sum(axis=0)
                norm = float(np.linalg.norm(prof))
                if norm > 0:
                    scores = scores + profile_beta * (attr_matrix @ (prof / norm))
        for s in user_seen[ui]:
            scores[s] = -1e9
        if active_mask is not None:
            scores[active_mask] = -1e9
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


def train_model(
    mode: str,
    data: dict,
    rel_weights: dict[str, float] | None = None,
    seed: int = SEED,
):
    rng = np.random.default_rng(seed)
    n_u = len(data["actors"])
    n_i = len(data["place_ids"])
    n_a = len(data["attr_names"])

    e_u0 = rng.normal(0.0, 0.1, size=(n_u, DIM)).astype(np.float32)
    e_i0 = rng.normal(0.0, 0.1, size=(n_i, DIM)).astype(np.float32)
    e_a0 = rng.normal(0.0, 0.1, size=(n_a, DIM)).astype(np.float32)

    ui_edges = list({(u, i) for u, i, _ in data["train_pairs"]})
    feats = FEATURES[mode]
    ia_power = IDF_POWER if "idf" in feats else 0.0
    profile_beta = PROFILE_BETA if "profile" in feats else 0.0
    idf = compute_idf(data["place_attrs"], n_i, n_a)
    ia_edges, ia_edge_w = build_weighted_ia(data["place_attrs"], idf, ia_power)
    attr_matrix = build_attr_matrix(data["place_attrs"], idf)
    active_items = np.array(sorted({i for _, i in ui_edges}), dtype=np.int32)

    use_attr = "ia" in feats
    use_margin = "margin" in feats
    use_cov = "cov" in feats
    relation_names = ["ui"] + (["ia"] if use_attr else []) + (["cov"] if use_cov else [])
    n_rel = len(relation_names)

    cov_edges = data["covisit_edges"] if use_cov else []

    inv_u, inv_iu = build_norm_adj(n_u, n_i, ui_edges)
    inv_ia, inv_a = build_norm_adj(n_i, n_a, ia_edges)
    inv_cs, inv_cd = build_norm_adj(n_i, n_i, cov_edges)



    rel_w = np.zeros(n_rel, dtype=np.float32)
    for r, name in enumerate(relation_names):
        rel_w[r] = float((rel_weights or {}).get(name, 1.0 if name == "ui" else 0.0))


    meta = data["place_meta"]
    pids = data["place_ids"]

    loss_hist: list[float] = []
    ndcg_hist: list[float] = []
    best_val = -1.0
    best_state = None

    def forward():
        if mode == "bpr-mf":
            return e_u0, e_i0
        if not use_attr and not use_cov:
            u1, i1 = propagate_bipartite(e_u0, e_i0, ui_edges, inv_u, inv_iu)
            u2, i2 = propagate_bipartite(u1, i1, ui_edges, inv_u, inv_iu)
            return (e_u0 + u1 + u2) / 3.0, (e_i0 + i1 + i2) / 3.0


        u1, i1_ui = propagate_bipartite(e_u0, e_i0, ui_edges, inv_u, inv_iu)
        i1 = rel_w[relation_names.index("ui")] * i1_ui
        if use_attr:
            i1_ia, a1 = propagate_bipartite(e_i0, e_a0, ia_edges, inv_ia, inv_a, ia_edge_w)
            i1 = i1 + rel_w[relation_names.index("ia")] * i1_ia
        if use_cov:
            i1_cov, _ = propagate_bipartite(e_i0, e_i0, cov_edges, inv_cs, inv_cd)
            i1 = i1 + rel_w[relation_names.index("cov")] * i1_cov

        u2, i2_ui = propagate_bipartite(u1, i1, ui_edges, inv_u, inv_iu)
        i2 = rel_w[relation_names.index("ui")] * i2_ui
        if use_attr:
            i2_ia, _ = propagate_bipartite(i1, a1, ia_edges, inv_ia, inv_a, ia_edge_w)
            i2 = i2 + rel_w[relation_names.index("ia")] * i2_ia
        if use_cov:
            i2_cov, _ = propagate_bipartite(i1, i1, cov_edges, inv_cs, inv_cd)
            i2 = i2 + rel_w[relation_names.index("cov")] * i2_cov

        return (e_u0 + u1 + u2) / 3.0, (e_i0 + i1 + i2) / 3.0


    m_u = np.zeros_like(e_u0)
    m_i = np.zeros_like(e_i0)
    m_a = np.zeros_like(e_a0)
    momentum = 0.85

    pairs_arr = data["train_pairs"]
    for epoch in range(1, EPOCHS + 1):
        u_emb, i_emb = forward()
        perm = rng.permutation(len(pairs_arr))
        total_loss = 0.0

        grad_u = np.zeros_like(e_u0)
        grad_i = np.zeros_like(e_i0)
        grad_a = np.zeros_like(e_a0)

        for idx in perm:
            ui, pos_i, w = pairs_arr[idx]
            seen = data["user_seen"][ui]

            for _ in range(10):
                if use_margin and rng.random() < 0.2:
                    neg_i = int(rng.integers(0, n_i))
                else:
                    neg_i = int(rng.choice(active_items))
                if neg_i not in seen:
                    break


            margin = 0.0
            if use_margin:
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
            grad_u[ui] += g_scale * (x_pos - x_neg)
            grad_i[pos_i] += g_scale * x_u
            grad_i[neg_i] -= g_scale * x_u

            if use_attr:
                for a_idx in data["place_attrs"][pos_i]:
                    grad_a[a_idx] += g_scale * x_u * float(idf[a_idx] ** ia_power)
                for a_idx in data["place_attrs"][neg_i]:
                    grad_a[a_idx] -= g_scale * x_u * float(idf[a_idx] ** ia_power)

        n_steps = max(1, len(pairs_arr))
        avg_loss = total_loss / n_steps
        loss_hist.append(float(avg_loss))

        grad_u += REG * e_u0
        grad_i += REG * e_i0
        grad_a += REG * e_a0


        for g in (grad_u, grad_i, grad_a):
            np.clip(g, -2.0, 2.0, out=g)

        m_u = momentum * m_u + LR * grad_u
        m_i = momentum * m_i + LR * grad_i
        m_a = momentum * m_a + LR * grad_a
        e_u0 -= m_u
        e_i0 -= m_i
        e_a0 -= m_a


        val_metrics = evaluate(
            u_emb,
            i_emb,
            data["val_pairs"],
            data["user_seen"],
            active_items,
            attr_matrix,
            profile_beta,
        )
        ndcg_hist.append(val_metrics["NDCG@10"])
        if val_metrics["NDCG@10"] > best_val:
            best_val = val_metrics["NDCG@10"]
            best_state = {
                "val_metrics": val_metrics,
                "u_emb": u_emb.copy(),
                "i_emb": i_emb.copy(),
            }

    return {
        "mode": mode,
        "loss_hist": loss_hist,
        "ndcg_hist": ndcg_hist,
        "best": best_state,
    }


FEATURES: dict[str, frozenset[str]] = {
    "bpr-mf": frozenset(),
    "lightgcn": frozenset(),
    "lightgcn+ia": frozenset({"ia"}),
    "lightgcn+ia+idf": frozenset({"ia", "idf"}),
    "lightgcn+margin": frozenset({"margin"}),
    "hetero-geo-lightgcn": frozenset({"ia", "idf", "margin"}),
    "hetero-geo-lightgcn+cov": frozenset({"ia", "idf", "margin", "cov"}),
    "hetero-geo-lightgcn+cov+profile": frozenset({"ia", "idf", "margin", "cov", "profile"}),
}

MODES = tuple(FEATURES)


REL_GRID = (
    {"ui": 1.0},
    {"ui": 1.0, "ia": 0.3},
    {"ui": 1.0, "ia": 0.7},
    {"ui": 1.0, "ia": 1.0},
    {"ui": 1.0, "cov": 0.3},
    {"ui": 1.0, "ia": 0.3, "cov": 0.3},
    {"ui": 1.0, "ia": 0.7, "cov": 0.3},
)

SEEDS = (42, 43, 44, 45, 46)


def aggregate(runs: list[dict]) -> dict:
    keys = ("R@5", "R@10", "R@20", "NDCG@10", "MRR", "coverage")
    out: dict[str, dict] = {}
    for key in keys:
        vals = [r["test_metrics"][key] for r in runs]
        std = float(np.std(vals, ddof=1)) if len(vals) > 1 else 0.0
        out[key] = {"mean": float(np.mean(vals)), "std": std}
    return out


def required_relations(mode: str) -> set[str]:
    feats = FEATURES[mode]
    req = {"ui"}
    if "ia" in feats:
        req.add("ia")
    if "cov" in feats:
        req.add("cov")
    return req


def train_best(mode: str, data: dict, seed: int = SEED) -> dict:

    active_items = np.array(sorted({i for _, i, _ in data["train_pairs"]}), dtype=np.int32)
    req = required_relations(mode)
    if req == {"ui"}:
        grid: tuple[dict, ...] = ({"ui": 1.0},)
    else:
        grid = tuple(cfg for cfg in REL_GRID if req <= {k for k, v in cfg.items() if v > 0})
    best: dict | None = None
    for rel_weights in grid:
        res = train_model(mode, data, rel_weights, seed=seed)
        if best is None or res["best"]["val_metrics"]["NDCG@10"] > best["best"]["val_metrics"]["NDCG@10"]:
            best = res
            best["rel_weights"] = rel_weights
    assert best is not None
    idf = compute_idf(data["place_attrs"], len(data["place_ids"]), len(data["attr_names"]))
    attr_matrix = build_attr_matrix(data["place_attrs"], idf)
    profile_beta = PROFILE_BETA if "profile" in FEATURES[mode] else 0.0
    best["test_metrics"] = evaluate(
        best["best"]["u_emb"],
        best["best"]["i_emb"],
        data["eval_pairs"],
        data["user_seen"],
        active_items,
        attr_matrix,
        profile_beta,
    )
    best["seed"] = seed
    return best


def main():
    data = load_data()
    n_cov = len(data["covisit_edges"])
    print(
        f"Graph: {len(data['actors'])} actors, {len(data['place_ids'])} places, "
        f"{len(data['attr_names'])} attrs, {n_cov} co-visit edges, "
        f"{len(data['val_pairs'])} val users, {len(data['eval_pairs'])} test users"
    )

    results: dict[str, dict] = {}
    for mode in MODES:
        run_list: list[dict] = []
        for seed in SEEDS:
            res = train_best(mode, data, seed)
            run_list.append(res)
            m = res["test_metrics"]
            weights = {k: v for k, v in res["rel_weights"].items() if v > 0}
            print(
                f"[{mode:28s}] seed={seed} R@10={m['R@10']:.4f} NDCG@10={m['NDCG@10']:.4f} "
                f"MRR={m['MRR']:.4f} rel={weights}"
            )
        results[mode] = {"runs": run_list, "agg": aggregate(run_list), "rel_weights": run_list[0]["rel_weights"], "best": run_list[0]["best"], "loss_hist": run_list[0]["loss_hist"]}
        a = results[mode]["agg"]
        print(
            f"[{mode:28s}] MEAN R@5={a['R@5']['mean']:.4f}±{a['R@5']['std']:.4f} "
            f"R@10={a['R@10']['mean']:.4f}±{a['R@10']['std']:.4f} "
            f"R@20={a['R@20']['mean']:.4f}±{a['R@20']['std']:.4f} "
            f"NDCG@10={a['NDCG@10']['mean']:.4f}±{a['NDCG@10']['std']:.4f} "
            f"MRR={a['MRR']['mean']:.4f}±{a['MRR']['std']:.4f} "
            f"Cov={a['coverage']['mean']:.4f}±{a['coverage']['std']:.4f}"
        )

    winner = max(
        MODES,
        key=lambda k: float(
            np.mean([r["best"]["val_metrics"]["NDCG@10"] for r in results[k]["runs"]])
        ),
    )
    print("\nChọn mô hình theo VALIDATION (mean NDCG@10 qua các seed):")
    for mode in MODES:
        vm = float(np.mean([r["best"]["val_metrics"]["NDCG@10"] for r in results[mode]["runs"]]))
        tm = results[mode]["agg"]["NDCG@10"]["mean"]
        print(f"  {mode:30s} val={vm:.4f}  test={tm:.4f}")
    print(f"  -> winner={winner}\n")
    best = results[winner]["best"]
    payload = {
        "model": winner,
        "dim": DIM,
        "seeds": list(SEEDS),
        "protocol": {
            "split": "temporal: last event=test, second-to-last=validation, rest=train",
            "selection": "relation-weight grid + best epoch chosen on VALIDATION per seed; final model chosen on mean VALIDATION NDCG@10 across seeds",
            "testScoredOnce": True,
        },
        "selection": {
            "criterion": "mean validation NDCG@10 across seeds",
            "valNdcg": {
                mode: float(
                    np.mean([r["best"]["val_metrics"]["NDCG@10"] for r in results[mode]["runs"]])
                )
                for mode in MODES
            },
            "testNdcg": {mode: results[mode]["agg"]["NDCG@10"]["mean"] for mode in MODES},
            "winner": winner,
        },
        "ablation": {k: results[k]["agg"] for k in MODES},
        "ablationPerSeed": {
            mode: [
                {**r["test_metrics"], "rel": {k: v for k, v in r["rel_weights"].items() if v > 0}, "seed": r["seed"]}
                for r in results[mode]["runs"]
            ]
            for mode in MODES
        },
        "selectedRelWeights": {
            mode: {k: v for k, v in results[mode]["rel_weights"].items() if v > 0} for mode in MODES
        },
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
    print(f"Saved weights ({winner}) -> {OUT_MODEL} ({OUT_MODEL.stat().st_size / 1024:.1f} KB)")


    OUT_FIG.parent.mkdir(parents=True, exist_ok=True)
    fig, axes = plt.subplots(1, 2, figsize=(12.5, 4.3), dpi=150)

    epochs = np.arange(1, EPOCHS + 1)
    palette = (
        "#64748b", "#0ea5e9", "#22c55e", "#14b8a6",
        "#f59e0b", "#ea580c", "#7c3aed", "#db2777",
    )
    for mode, color in zip(MODES, palette):
        axes[0].plot(epochs, results[mode]["loss_hist"], label=mode, color=color, linewidth=2)
    axes[0].set_title("BPR Training Loss theo Epoch")
    axes[0].set_xlabel("Epoch")
    axes[0].set_ylabel("Loss")
    axes[0].grid(alpha=0.25)
    axes[0].legend(fontsize=7)

    x = np.arange(len(MODES))
    w = 0.25
    r10 = [results[m]["agg"]["R@10"]["mean"] for m in MODES]
    r10e = [results[m]["agg"]["R@10"]["std"] for m in MODES]
    ndcg = [results[m]["agg"]["NDCG@10"]["mean"] for m in MODES]
    ndcge = [results[m]["agg"]["NDCG@10"]["std"] for m in MODES]
    cov = [results[m]["agg"]["coverage"]["mean"] for m in MODES]
    axes[1].bar(x - w, r10, width=w, yerr=r10e, capsize=3, label="Recall@10", color="#0ea5e9")
    axes[1].bar(x, ndcg, width=w, yerr=ndcge, capsize=3, label="NDCG@10", color="#ea580c")
    axes[1].bar(x + w, cov, width=w, label="Catalog Coverage@10", color="#10b981")
    axes[1].set_xticks(x, list(MODES), rotation=28, ha="right")
    axes[1].set_title(f"Ablation trên tập TEST ({len(SEEDS)} seed, mean ± std)")
    axes[1].set_ylabel("Score")
    axes[1].grid(axis="y", alpha=0.25)
    axes[1].legend(fontsize=8)

    fig.tight_layout()
    fig.savefig(OUT_FIG)
    plt.close(fig)
    print(f"Saved figure -> {OUT_FIG}")


if __name__ == "__main__":
    main()
