-- Chuyển place_embeddings từ vector(1024) sang halfvec(1024) (giảm ~50% RAM HNSW index)
-- và thêm bảng user_embeddings lưu multi-interest clusters tính sẵn từ Python batch.

DROP INDEX IF EXISTS place_embeddings_embedding_hnsw_idx;

ALTER TABLE place_embeddings
  ALTER COLUMN embedding TYPE halfvec(1024)
  USING embedding::halfvec(1024);

CREATE INDEX IF NOT EXISTS place_embeddings_embedding_hnsw_idx
  ON place_embeddings
  USING hnsw (embedding halfvec_cosine_ops);

CREATE TABLE IF NOT EXISTS user_embeddings (
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  cluster_idx INT NOT NULL,
  embedding   halfvec(1024) NOT NULL,
  weight      DOUBLE PRECISION NOT NULL DEFAULT 1.0,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, cluster_idx)
);
