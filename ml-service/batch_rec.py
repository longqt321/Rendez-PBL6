"""
Offline batch recommender (Python + SciPy):
1. Tính ma trận item-item EASE^R từ interaction_events (90 ngày) -> ghi vào affinity_cache.
2. Gom cụm multi-interest (tối đa 3 cụm/user) từ lịch sử tương tác + place_embeddings -> ghi vào user_embeddings.

Chạy định kỳ từ Worker hoặc thủ công:
  DATABASE_URL=postgresql://... python batch_rec.py
"""
from __future__ import annotations

import json
import os
import sys
from collections import defaultdict
from datetime import datetime, timedelta, timezone

import numpy as np
import psycopg
from scipy import sparse

L2_REG = 500.0
TOP_K_RELATED = 30
MAX_CLUSTERS = 3
HISTORY_DAYS = 90
HALF_LIFE_DAYS = 30.0


def parse_vec(raw: str) -> np.ndarray | None:
    if not raw or len(raw) < 3:
        return None
    inner = raw.strip()[1:-1]
    if not inner:
        return None
    arr = np.fromstring(inner, sep=",", dtype=np.float32)
    return arr if arr.size > 0 else None


def vec_to_literal(vec: np.ndarray) -> str:
    return "[" + ",".join(f"{x:.6f}" for x in vec.tolist()) + "]"


def compute_ease_and_clusters(database_url: str) -> tuple[int, int]:
    since = datetime.now(timezone.utc) - timedelta(days=HISTORY_DAYS)
    with psycopg.connect(database_url) as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT
                  COALESCE(user_id::text, 'anon:' || anon_id) AS actor,
                  user_id::text,
                  place_id,
                  weight,
                  EXTRACT(EPOCH FROM (NOW() - created_at)) / 86400.0 AS age_days
                FROM interaction_events
                WHERE created_at >= %s
                  AND place_id IS NOT NULL
                  AND weight != 0
                  AND event_type <> 'place_impression'
                """,
                (since,),
            )
            rows = cur.fetchall()

            if not rows:
                return 0, 0

            # Tổng hợp Net-Positive theo (actor, place)
            pair_weights: dict[tuple[str, str], float] = defaultdict(float)
            user_places: dict[str, list[tuple[str, float]]] = defaultdict(list)
            actors_set: set[str] = set()
            places_set: set[str] = set()

            for actor, user_id, place_id, weight, age_days in rows:
                decay = float(np.exp(-np.log(2.0) * max(0.0, float(age_days)) / HALF_LIFE_DAYS))
                w = float(weight) * decay
                pair_weights[(actor, place_id)] += w
                actors_set.add(actor)
                places_set.add(place_id)
                if user_id:
                    user_places[user_id].append((place_id, w))

            actors = sorted(actors_set)
            places = sorted(places_set)
            actor_idx = {a: i for i, a in enumerate(actors)}
            place_idx = {p: i for i, p in enumerate(places)}

            r_rows, r_cols, r_vals = [], [], []
            for (actor, place_id), w in pair_weights.items():
                if w > 0:
                    r_rows.append(actor_idx[actor])
                    r_cols.append(place_idx[place_id])
                    r_vals.append(np.log1p(w))

            ease_count = 0
            if len(places) >= 2 and len(r_vals) >= 4:
                X = sparse.csr_matrix(
                    (r_vals, (r_rows, r_cols)),
                    shape=(len(actors), len(places)),
                    dtype=np.float64,
                )
                G = (X.T @ X).toarray()
                G[np.diag_indices_from(G)] += L2_REG
                P = np.linalg.inv(G)
                diag_P = np.diag(P)
                B = -P / diag_P[None, :]
                np.fill_diagonal(B, 0.0)
                B = np.maximum(B, 0.0)

                for j, pid in enumerate(places):
                    col = B[:, j]
                    top_idx = np.argpartition(col, -min(TOP_K_RELATED, len(col)))[-TOP_K_RELATED:]
                    top_idx = top_idx[np.argsort(-col[top_idx])]
                    related = [
                        {"id": places[k], "score": round(float(col[k]), 6)}
                        for k in top_idx
                        if col[k] > 1e-5
                    ]
                    if related:
                        cur.execute(
                            """
                            INSERT INTO affinity_cache (place_id, related, updated_at)
                            VALUES (%s, %s::jsonb, NOW())
                            ON CONFLICT (place_id) DO UPDATE
                              SET related = EXCLUDED.related, updated_at = NOW()
                            """,
                            (pid, json.dumps(related)),
                        )
                        ease_count += 1

            # Multi-interest clustering cho users có lịch sử
            cur.execute("SELECT place_id, embedding::text FROM place_embeddings")
            emb_map: dict[str, np.ndarray] = {}
            for pid, vec_txt in cur.fetchall():
                v = parse_vec(vec_txt)
                if v is not None:
                    emb_map[pid] = v

            cluster_rows = 0
            for uid, p_list in user_places.items():
                agg: dict[str, float] = defaultdict(float)
                for pid, w in p_list:
                    agg[pid] += w
                pos_items = [(pid, w) for pid, w in agg.items() if w > 0 and pid in emb_map]
                if not pos_items:
                    continue
                pos_items.sort(key=lambda x: -x[1])
                pos_items = pos_items[:30]

                # Greedy cosine clustering (tạo cụm mới nếu cosine similarity < 0.72)
                clusters: list[tuple[np.ndarray, float]] = []
                for pid, w in pos_items:
                    v = emb_map[pid]
                    best_c = -1
                    best_sim = -1.0
                    for idx, (c_vec, _) in enumerate(clusters):
                        norm = np.linalg.norm(c_vec)
                        sim = float(np.dot(c_vec / max(norm, 1e-12), v))
                        if sim > best_sim:
                            best_sim = sim
                            best_c = idx
                    if best_c >= 0 and (best_sim >= 0.72 or len(clusters) >= MAX_CLUSTERS):
                        c_vec, c_w = clusters[best_c]
                        clusters[best_c] = (c_vec + w * v, c_w + w)
                    else:
                        clusters.append((w * v.copy(), w))

                total_w = sum(w for _, w in clusters) or 1.0
                cur.execute("DELETE FROM user_embeddings WHERE user_id = %s::uuid", (uid,))
                for c_idx, (c_vec, c_w) in enumerate(clusters):
                    norm = np.linalg.norm(c_vec)
                    if norm < 1e-12:
                        continue
                    unit_vec = c_vec / norm
                    cur.execute(
                        """
                        INSERT INTO user_embeddings (user_id, cluster_idx, embedding, weight, updated_at)
                        VALUES (%s::uuid, %s, %s::halfvec, %s, NOW())
                        """,
                        (uid, c_idx, vec_to_literal(unit_vec), round(c_w / total_w, 4)),
                    )
                    cluster_rows += 1

            conn.commit()
            return ease_count, cluster_rows


if __name__ == "__main__":
    db_url = os.getenv("DATABASE_URL")
    if not db_url:
        print("DATABASE_URL is required", file=sys.stderr)
        sys.exit(1)
    ease_n, cluster_n = compute_ease_and_clusters(db_url)
    print(f"[batch_rec] updated ease_places={ease_n}, user_clusters={cluster_n}")
