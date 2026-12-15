from __future__ import annotations

import itertools
import json

import numpy as np
import train_hetero_lightgcn as T

ARTIFACT = T.ROOT / "backend" / "data" / "models" / "hetero-lightgcn.json"
OUT = T.ROOT / "backend" / "data" / "eval" / "lightgcn-sign-permutation.json"
BASELINE = "lightgcn"
KEYS = ("R@5", "R@10", "R@20", "NDCG@10", "MRR")


def exact_sign_p(diff: np.ndarray) -> float:
    obs = abs(float(diff.mean()))
    n = len(diff)
    hits = 0
    total = 0
    for signs in itertools.product((1.0, -1.0), repeat=n):
        total += 1
        if abs(float((diff * np.array(signs)).mean())) >= obs - 1e-15:
            hits += 1
    return hits / total


def main() -> None:
    artifact = json.loads(ARTIFACT.read_text(encoding="utf-8"))
    per_seed = artifact["ablationPerSeed"]
    winner = artifact["model"]
    out = {
        "protocol": "exact sign-permutation test over 5 seed differences; minimum attainable two-sided p with n=5 is 2/32=0.0625",
        "baseline": BASELINE,
        "winner": winner,
        "minAttainableP": 2 / 32,
        "comparisons": {},
    }
    for mode in T.MODES:
        if mode == BASELINE:
            continue
        entry = {}
        for key in KEYS:
            a = np.array([r[key] for r in per_seed[mode]], dtype=np.float64)
            b = np.array([r[key] for r in per_seed[BASELINE]], dtype=np.float64)
            diff = a - b
            p = exact_sign_p(diff)
            entry[key] = {
                "delta": float(diff.mean()),
                "p": float(p),
                "wins": int((diff > 0).sum()),
                "losses": int((diff < 0).sum()),
                "ties": int((diff == 0).sum()),
            }
            print(
                f"{mode:34s} {key:8s} delta={diff.mean():+.4f} p={p:.4f} "
                f"W/L/T={int((diff>0).sum())}/{int((diff<0).sum())}/{int((diff==0).sum())}",
                flush=True,
            )
        out["comparisons"][mode] = entry
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Saved -> {OUT}")


if __name__ == "__main__":
    main()
