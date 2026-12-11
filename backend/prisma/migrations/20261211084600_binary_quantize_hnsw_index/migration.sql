-- Multi-tier retrieval Stage 1: 1-bit binary quantization HNSW index for fast coarse candidate generation
CREATE INDEX IF NOT EXISTS place_embeddings_bit_hnsw_idx
  ON place_embeddings
  USING hnsw ((binary_quantize(embedding)::bit(1024)) bit_hamming_ops);
