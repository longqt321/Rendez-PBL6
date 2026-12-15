from __future__ import annotations

import json

import numpy as np
import train_hetero_lightgcn as T

ARTIFACT = T.ROOT / "backend" / "data" / "models" / "hetero-lightgcn.json"
OUT = T.ROOT / "backend" / "data" / "eval" / "lightgcn-actor-bootstrap.json"
BASELINE = "lightgcn"
N_BOOT = 10000
SEED_BOOT = 20261212


def per_actor_metrics(u_emb, i_emb, eval_pairs, user_seen, active_items, attr_matrix, profile_beta):
    mask = np.ones(i_emb.shape[0], dtype=bool)
    mask[active_items] = False
    ndcg = np.zeros(len(eval_pairs), dtype=np.float64)
    r10 = np.zeros(len(eval_pairs), dtype=np.float64)
    mrr = np.zeros(len(eval_pairs), dtype=np.float64)
    for k, (ui, target) in enumerate(eval_pairs):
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
        scores[mask] = -1e9
        ranked = np.argsort(-scores)
        pos = int(np.where(ranked == target)[0][0])
        if pos < 10:
            ndcg[k] = 1.0 / np.log2(pos + 2)
            r10[k] = 1.0
        mrr[k] = 1.0 / (pos + 1)
    return {"ndcg10": ndcg, "r10": r10, "mrr": mrr}


def fit(mode: str, data: dict, seed: int, rel_weights: dict, active_items, attr_matrix) -> dict:
    res = T.train_model(mode, data, rel_weights, seed=seed)
    beta = T.PROFILE_BETA if "profile" in T.FEATURES[mode] else 0.0
    metrics = per_actor_metrics(
        res["best"]["u_emb"],
        res["best"]["i_emb"],
        data["eval_pairs"],
        data["user_seen"],
        active_items,
        attr_matrix,
        beta,
    )
    return {"valNdcg": res["best"]["val_metrics"]["NDCG@10"], "metrics": metrics}


def paired_bootstrap(a: np.ndarray, b: np.ndarray, n_boot: int, seed: int) -> dict:
    rng = np.random.default_rng(seed)
    diff = a - b
    n = len(diff)
    idx = rng.integers(0, n, size=(n_boot, n))
    boot = diff[idx].mean(axis=1)
    ci_lo, ci_hi = np.percentile(boot, [2.5, 97.5])
    p = 2.0 * min(float((boot <= 0).mean()), float((boot >= 0).mean()))
    return {
        "delta": float(diff.mean()),
        "ci95": [float(ci_lo), float(ci_hi)],
        "p": float(min(1.0, p)),
        "nActors": n,
        "wins": int((diff > 0).sum()),
        "losses": int((diff < 0).sum()),
        "ties": int((diff == 0).sum()),
    }


def main() -> None:
    artifact = json.loads(ARTIFACT.read_text(encoding="utf-8"))
    selected = artifact["selectedRelWeights"]
    winner = artifact["model"]
    modes = [BASELINE, "lightgcn+ia+idf", winner]
    modes = list(dict.fromkeys(modes))

    data = T.load_data()
    active_items = np.array(sorted({i for _, i, _ in data["train_pairs"]}), dtype=np.int32)
    idf = T.compute_idf(data["place_attrs"], len(data["place_ids"]), len(data["attr_names"]))
    attr_matrix = T.build_attr_matrix(data["place_attrs"], idf)

    runs: dict[str, dict] = {mode: {} for mode in modes}
    for mode in modes:
        rel = selected[mode]
        for seed in T.SEEDS:
            runs[mode][seed] = fit(mode, data, seed, rel, active_items, attr_matrix)
            print(f"[{mode}] seed={seed} val={runs[mode][seed]['valNdcg']:.4f} rel={rel}", flush=True)

    out = {
        "protocol": "paired bootstrap over test actors; per-actor metric vectors averaged across 5 seeds; relation weights fixed to the validation-selected grid point recorded in hetero-lightgcn.json",
        "baseline": BASELINE,
        "winner": winner,
        "nBoot": N_BOOT,
        "seeds": list(T.SEEDS),
        "comparisons": {},
    }
    for mode in modes:
        if mode == BASELINE:
            continue
        out["comparisons"][mode] = {}
        for key in ("ndcg10", "r10", "mrr"):
            a = np.mean([runs[mode][s]["metrics"][key] for s in T.SEEDS], axis=0)
            b = np.mean([runs[BASELINE][s]["metrics"][key] for s in T.SEEDS], axis=0)
            c = paired_bootstrap(a, b, N_BOOT, SEED_BOOT)
            out["comparisons"][mode][key] = c
            print(
                f"{mode:32s} {key:7s} delta={c['delta']:+.4f} "
                f"ci=[{c['ci95'][0]:+.4f},{c['ci95'][1]:+.4f}] p={c['p']:.4f} "
                f"W/L/T={c['wins']}/{c['losses']}/{c['ties']}",
                flush=True,
            )

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Saved -> {OUT}", flush=True)


if __name__ == "__main__":
    main()
