"""
Train from scratch (0 pretrained) + 4-Fold Cross-Validation Ablation Study:
  1. Single-Vector Pairwise LTR (RankNet linear)
  2. Intent-Conditioned Gated LTR (2 Experts: Entity/Fuzzy vs Semantic/Context + Learned Soft Gate)

Outputs:
  - backend/data/models/gated-ltr.json
  - docs/bao-cao/hinh/fig-4-40-ltr-ablation.png
"""
from __future__ import annotations

import json
from pathlib import Path

import matplotlib.pyplot as plt
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
DATA_PATH = ROOT / "backend" / "data" / "models" / "_ltr_data.json"
OUT_MODEL = ROOT / "backend" / "data" / "models" / "gated-ltr.json"
OUT_FIG = ROOT / "docs" / "bao-cao" / "hinh" / "fig-4-40-ltr-ablation.png"

FEAT_NAMES = [
    "denseSim",
    "denseRankScore",
    "nameExact",
    "namePrefix",
    "nameTokenRatio",
    "nameFuzzy",
    "tagOverlapRatio",
    "catDistrictMatch",
    "wilsonScore",
    "hasImage",
]

SEED = 42
EPOCHS = 140
LR = 0.12
REG = 1e-3


def sigmoid(x: float | np.ndarray) -> float | np.ndarray:
    return 1.0 / (1.0 + np.exp(-np.clip(x, -20.0, 20.0)))


def build_pairs(queries: list[dict]) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    ms, diffs, wts = [], [], []
    for q in queries:
        m = np.array(q["queryMeta"], dtype=np.float32)
        items = q["items"]
        pos = [it for it in items if it["grade"] > 0]
        neg = [it for it in items if it["grade"] < 2]
        # Cap pairs per query for fast balanced training
        step_p = max(1, len(pos) // 15)
        step_n = max(1, len(neg) // 25)
        for p in pos[::step_p]:
            fp = np.array(p["feats"], dtype=np.float32)
            for n in neg[::step_n]:
                if p["grade"] > n["grade"]:
                    ms.append(m)
                    diffs.append(fp - np.array(n["feats"], dtype=np.float32))
                    wts.append(float(p["grade"] - n["grade"]))
    return (
        np.array(ms, dtype=np.float32),
        np.array(diffs, dtype=np.float32),
        np.array(wts, dtype=np.float32),
    )


def eval_queries(queries: list[dict], score_fn) -> dict[str, float]:
    p5 = ndcg10 = mrr = 0.0
    n = 0
    for q in queries:
        items = q["items"]
        if not items:
            continue
        m = np.array(q["queryMeta"], dtype=np.float32)
        feats = np.array([it["feats"] for it in items], dtype=np.float32)
        grades = np.array([it["grade"] for it in items], dtype=np.float32)
        if np.max(grades) <= 0:
            continue
        scores = score_fn(m, feats)
        order = np.argsort(-scores)
        ranked_g = grades[order]

        p5 += float(np.sum(ranked_g[:5] > 0)) / 5.0

        dcg = sum(((2 ** ranked_g[i] - 1) / np.log2(i + 2)) for i in range(min(10, len(ranked_g))))
        ideal_g = np.sort(grades)[::-1]
        idcg = sum(((2 ** ideal_g[i] - 1) / np.log2(i + 2)) for i in range(min(10, len(ideal_g))))
        ndcg10 += dcg / idcg if idcg > 0 else 0.0

        rr = 0.0
        for i, g in enumerate(ranked_g):
            if g > 0:
                rr = 1.0 / (i + 1)
                break
        mrr += rr
        n += 1

    return {"P@5": p5 / n, "NDCG@10": ndcg10 / n, "MRR": mrr / n}


def train_single_ltr(train_q: list[dict], seed: int = SEED):
    rng = np.random.default_rng(seed)
    n_f = len(FEAT_NAMES)
    w = rng.normal(0.0, 0.05, size=n_f).astype(np.float32)
    _, diffs, wts = build_pairs(train_q)
    loss_hist = []
    inv_n = 1.0 / max(1, len(diffs))

    for _ in range(EPOCHS):
        logits = diffs @ w
        p = sigmoid(logits)
        loss = float(np.sum(-np.log(np.maximum(1e-7, p)) * wts) * inv_n)
        grad = (diffs.T @ ((p - 1.0) * wts)) * inv_n + REG * w
        w -= LR * grad
        loss_hist.append(loss)

    return w, loss_hist


def train_gated_ltr(train_q: list[dict], seed: int = SEED):
    rng = np.random.default_rng(seed)
    n_f = len(FEAT_NAMES)
    n_m = 4
    w_base = rng.normal(0.0, 0.05, size=n_f).astype(np.float32)
    d_e = np.zeros(n_f, dtype=np.float32)
    d_s = np.zeros(n_f, dtype=np.float32)
    wg = rng.normal(0.0, 0.05, size=n_m).astype(np.float32)
    bg = np.array([0.0], dtype=np.float32)

    ms, diffs, wts = build_pairs(train_q)
    loss_hist = []
    inv_n = 1.0 / max(1, len(diffs))

    for _ in range(EPOCHS):
        gates = sigmoid(ms @ wg + bg[0])
        we = w_base + d_e
        ws = w_base + d_s
        se = diffs @ we
        ss = diffs @ ws
        logits = gates * se + (1.0 - gates) * ss
        p = sigmoid(logits)
        loss = float(np.sum(-np.log(np.maximum(1e-7, p)) * wts) * inv_n)

        d_logit = (p - 1.0) * wts
        g_base = (diffs.T @ d_logit) * inv_n + REG * w_base
        g_de = (diffs.T @ (d_logit * gates)) * inv_n + (REG * 4.0) * d_e
        g_ds = (diffs.T @ (d_logit * (1.0 - gates))) * inv_n + (REG * 4.0) * d_s
        d_gate = d_logit * (se - ss) * gates * (1.0 - gates)
        g_wg = (ms.T @ d_gate) * inv_n + REG * wg
        g_bg = float(np.sum(d_gate) * inv_n)

        w_base -= LR * g_base
        d_e -= LR * g_de
        d_s -= LR * g_ds
        wg -= LR * 0.5 * g_wg
        bg[0] -= LR * 0.5 * g_bg
        loss_hist.append(loss)

    return wg, bg, w_base + d_e, w_base + d_s, loss_hist


def main():
    dataset = json.loads(DATA_PATH.read_text(encoding="utf-8"))
    rng = np.random.default_rng(SEED)
    indices = np.arange(len(dataset))
    rng.shuffle(indices)
    folds = np.array_split(indices, 4)

    cv_single = {"P@5": [], "NDCG@10": [], "MRR": []}
    cv_gated = {"P@5": [], "NDCG@10": [], "MRR": []}

    for k in range(4):
        val_idx = set(folds[k].tolist())
        train_q = [dataset[i] for i in range(len(dataset)) if i not in val_idx]
        val_q = [dataset[i] for i in range(len(dataset)) if i in val_idx]

        w_s, _ = train_single_ltr(train_q, seed=SEED + k)
        m_s = eval_queries(val_q, lambda _m, f, w=w_s: f @ w)
        for key in cv_single:
            cv_single[key].append(m_s[key])

        wg, bg, we, ws, _ = train_gated_ltr(train_q, seed=SEED + k)
        m_g = eval_queries(
            val_q,
            lambda m, f, wg=wg, bg=bg, we=we, ws=ws: float(sigmoid(float(np.dot(wg, m) + bg[0]))) * (f @ we)
            + (1.0 - float(sigmoid(float(np.dot(wg, m) + bg[0])))) * (f @ ws),
        )
        for key in cv_gated:
            cv_gated[key].append(m_g[key])

    single_avg = {k: float(np.mean(v)) for k, v in cv_single.items()}
    gated_avg = {k: float(np.mean(v)) for k, v in cv_gated.items()}
    print(f"[4-Fold CV Single LTR] P@5={single_avg['P@5']:.3f} NDCG@10={single_avg['NDCG@10']:.3f} MRR={single_avg['MRR']:.3f}")
    print(f"[4-Fold CV Gated  LTR] P@5={gated_avg['P@5']:.3f} NDCG@10={gated_avg['NDCG@10']:.3f} MRR={gated_avg['MRR']:.3f}")

    # Final fit on full dataset for deployment
    _, loss_s = train_single_ltr(dataset)
    wg, bg, we, ws, loss_g = train_gated_ltr(dataset)

    payload = {
        "model": "Intent-Conditioned Gated LTR",
        "features": FEAT_NAMES,
        "gateWeights": [round(float(x), 5) for x in wg],
        "gateBias": round(float(bg[0]), 5),
        "entityWeights": [round(float(x), 5) for x in we],
        "semanticWeights": [round(float(x), 5) for x in ws],
        "cvAblation": {"singleLTR": single_avg, "gatedLTR": gated_avg},
    }
    OUT_MODEL.write_text(json.dumps(payload, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"Saved weights -> {OUT_MODEL}")

    OUT_FIG.parent.mkdir(parents=True, exist_ok=True)
    fig, axes = plt.subplots(1, 2, figsize=(11, 4.3), dpi=150)

    epochs = np.arange(1, EPOCHS + 1)
    axes[0].plot(epochs, loss_s, label="Single-Vector LTR", color="#64748b", linewidth=2)
    axes[0].plot(epochs, loss_g, label="Intent-Conditioned Gated LTR (Ours)", color="#ea580c", linewidth=2)
    axes[0].set_title("Pairwise Logistic Loss theo Epoch")
    axes[0].set_xlabel("Epoch")
    axes[0].set_ylabel("Loss")
    axes[0].grid(alpha=0.25)
    axes[0].legend(fontsize=8)

    metrics_keys = ["P@5", "NDCG@10", "MRR"]
    x = np.arange(len(metrics_keys))
    w = 0.32
    axes[1].bar(x - w / 2, [single_avg[k] for k in metrics_keys], width=w, label="Single-Vector LTR", color="#64748b")
    axes[1].bar(x + w / 2, [gated_avg[k] for k in metrics_keys], width=w, label="Gated LTR (Ours)", color="#ea580c")
    axes[1].set_xticks(x, metrics_keys)
    axes[1].set_title("Ablation Study 4-Fold Cross-Validation")
    axes[1].set_ylabel("Score")
    axes[1].grid(axis="y", alpha=0.25)
    axes[1].legend(fontsize=8)

    fig.tight_layout()
    fig.savefig(OUT_FIG)
    plt.close(fig)
    print(f"Saved figure -> {OUT_FIG}")


if __name__ == "__main__":
    main()
