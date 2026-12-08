-- Upgrade place_embeddings from vector(384) (e5-small) to vector(1024) (Xenova/bge-m3)
DROP INDEX IF EXISTS place_embeddings_embedding_hnsw_idx;
TRUNCATE TABLE place_embeddings;

ALTER TABLE place_embeddings
  ALTER COLUMN embedding TYPE vector(1024);

CREATE INDEX IF NOT EXISTS place_embeddings_embedding_hnsw_idx
  ON place_embeddings
  USING hnsw (embedding vector_cosine_ops)
  WITH (m = 16, ef_construction = 64);
