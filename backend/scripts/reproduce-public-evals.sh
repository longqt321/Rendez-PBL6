#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

echo "== Retrieval benchmark (NanoBEIR-vi, BEIR) =="
bun run scripts/eval-nanobeir-vi.ts
bun run scripts/eval-beir-scifact.ts
bun run scripts/eval-beir-nfcorpus.ts

echo "== Recommendation benchmark (MovieLens 100k/1M) =="
bun run scripts/eval-rec-external-v2.ts

echo "== Vector index recall audit (needs DATABASE_URL with place_embeddings) =="
bun run scripts/audit-vector-recall.ts
