#!/usr/bin/env python3
import json
import math
import sys

import numpy as np
import scipy.sparse as sp


def main() -> None:
    input_path = sys.argv[1]
    output_path = sys.argv[2]
    with open(input_path, "r", encoding="utf-8") as handle:
        payload = json.load(handle)
    n_items = int(payload["nItems"])
    lam = float(payload["lambda"])
    top_k = int(payload["topK"])
    users = payload["users"]

    rows = []
    cols = []
    for user_idx, items in enumerate(users):
        rows.extend([user_idx] * len(items))
        cols.extend(items)
    data = np.ones(len(rows), dtype=np.float64)
    x = sp.csr_matrix((data, (rows, cols)), shape=(len(users), n_items))
    g = (x.T @ x).toarray().astype(np.float64)
    g *= math.log(2.0) ** 2
    g[np.arange(n_items), np.arange(n_items)] += lam
    p = np.linalg.inv(g)
    diag = np.diag(p).copy()
    p *= -1.0
    p /= diag[None, :]
    np.fill_diagonal(p, -np.inf)

    related = []
    if top_k >= n_items:
        for i in range(n_items):
            row = p[i]
            order = np.argsort(-row)
            related.append([[int(j), float(row[j])] for j in order if row[j] > 1e-6])
    else:
        part = np.argpartition(p, -top_k, axis=1)[:, -top_k:]
        for i in range(n_items):
            js = part[i]
            vals = p[i, js]
            order = np.argsort(-vals)
            related.append(
                [[int(js[o]), float(vals[o])] for o in order if vals[o] > 1e-6]
            )
    with open(output_path, "w", encoding="utf-8") as handle:
        json.dump({"related": related}, handle)


if __name__ == "__main__":
    main()
