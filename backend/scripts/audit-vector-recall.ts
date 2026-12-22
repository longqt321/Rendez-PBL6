import { writeFileSync } from "node:fs"
import { join } from "node:path"
import { Prisma } from "../generated/prisma/client"
import { prisma } from "../src/lib/prisma"

const K_VALUES = [10, 50] as const
const OVERSAMPLE_LIMITS = [150, 300, 600] as const
const SAMPLE_QUERIES = 120
const SEED = 42
const MAX_COSINE_DISTANCE = 0.62

interface VecRow {
  place_id: string
  embedding: string
}

function mulberry32(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function parseHalfvec(text: string): Float32Array {
  const inner = text.replace(/^\[/, "").replace(/\]$/, "")
  const parts = inner.length === 0 ? [] : inner.split(",")
  const out = new Float32Array(parts.length)
  for (let i = 0; i < parts.length; i += 1) out[i] = Number(parts[i])
  return out
}

function cosine(a: Float32Array, b: Float32Array): number {
  let dot = 0
  let na = 0
  let nb = 0
  const len = Math.min(a.length, b.length)
  for (let i = 0; i < len; i += 1) {
    const x = a[i] ?? 0
    const y = b[i] ?? 0
    dot += x * y
    na += x * x
    nb += y * y
  }
  return dot / (Math.sqrt(na) * Math.sqrt(nb) || 1)
}

function recallAt(exact: string[], candidate: string[], k: number): number {
  const truth = new Set(exact.slice(0, k))
  let hit = 0
  for (const id of candidate.slice(0, k)) if (truth.has(id)) hit += 1
  return truth.size === 0 ? 0 : hit / Math.min(k, truth.size)
}

function percentile(values: number[], p: number): number {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))
  return sorted[idx] ?? 0
}

async function main() {
  const publishedCount = await prisma.$queryRaw<{ count: bigint }[]>`
    SELECT count(*)::bigint AS count FROM places
    WHERE published_at IS NOT NULL AND deleted_at IS NULL AND status <> 'closed'
  `
  const rows = await prisma.$queryRaw<VecRow[]>`
    SELECT pe.place_id, pe.embedding::text AS embedding
    FROM place_embeddings pe
    JOIN places p ON p.id = pe.place_id
    WHERE p.published_at IS NOT NULL AND p.deleted_at IS NULL AND p.status <> 'closed'
    ORDER BY pe.place_id
  `
  const dims = rows.length > 0 ? parseHalfvec(rows[0]!.embedding).length : 0
  const vectors = rows.map((row) => ({ id: row.place_id, vec: parseHalfvec(row.embedding) }))

  const rng = mulberry32(SEED)
  const indices = [...vectors.keys()]
  for (let i = indices.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1))
    const tmp = indices[i]!
    indices[i] = indices[j]!
    indices[j] = tmp
  }
  const sample = indices.slice(0, Math.min(SAMPLE_QUERIES, indices.length))

  const recall: Record<string, Record<string, number[]>> = {}
  for (const ov of OVERSAMPLE_LIMITS) {
    recall[String(ov)] = {}
    for (const k of K_VALUES) recall[String(ov)]![String(k)] = []
  }
  const latencyMs: number[] = []
  const thresholdLatencyMs: number[] = []

  for (const qIdx of sample) {
    const query = vectors[qIdx]!
    const lit = `[${Array.from(query.vec).join(",")}]`
    const exactRanked = vectors
      .filter((v) => v.id !== query.id)
      .map((v) => ({ id: v.id, sim: cosine(query.vec, v.vec) }))
      .sort((a, b) => b.sim - a.sim)
      .map((v) => v.id)

    for (const ov of OVERSAMPLE_LIMITS) {
      const t0 = performance.now()
      const coarseRows = await prisma.$transaction(async (tx) => {
        await tx.$executeRawUnsafe("SET LOCAL hnsw.iterative_scan = relaxed_order")
        return tx.$queryRaw<{ place_id: string }[]>(Prisma.sql`
          WITH coarse AS (
            SELECT pe.place_id, pe.embedding
            FROM place_embeddings pe
            JOIN places p ON p.id = pe.place_id
            WHERE p.published_at IS NOT NULL AND p.deleted_at IS NULL AND p.status <> 'closed'
              AND pe.place_id <> ${query.id}
            ORDER BY (binary_quantize(pe.embedding)::bit(1024)) <~> (binary_quantize(${lit}::halfvec)::bit(1024)) ASC
            LIMIT ${ov}
          )
          SELECT c.place_id
          FROM coarse c
          WHERE (c.embedding <=> ${lit}::halfvec) <= ${MAX_COSINE_DISTANCE}
          ORDER BY (c.embedding <=> ${lit}::halfvec) ASC
          LIMIT 50
        `)
      })
      const elapsed = performance.now() - t0
      if (ov === 150) latencyMs.push(elapsed)
      const ranked = coarseRows.map((row) => row.place_id)
      for (const k of K_VALUES)
        recall[String(ov)]![String(k)]!.push(recallAt(exactRanked, ranked, k))
    }

    const t1 = performance.now()
    const exactTop50 = vectors
      .filter((v) => v.id !== query.id)
      .map((v) => ({ id: v.id, sim: cosine(query.vec, v.vec) }))
      .sort((a, b) => b.sim - a.sim)
      .slice(0, 50)
      .filter((v) => 1 - v.sim <= MAX_COSINE_DISTANCE)
      .map((v) => v.id)
    thresholdLatencyMs.push(performance.now() - t1)
    void exactTop50
  }

  const summary = Object.fromEntries(
    OVERSAMPLE_LIMITS.map((ov) => [
      String(ov),
      Object.fromEntries(
        K_VALUES.map((k) => {
          const vals = recall[String(ov)]![String(k)]!
          return [
            String(k),
            {
              meanRecall: Number((vals.reduce((a, b) => a + b, 0) / (vals.length || 1)).toFixed(4)),
              minRecall: Number(Math.min(...vals).toFixed(4)),
            },
          ]
        }),
      ),
    ]),
  )

  const artifact = {
    audit: "exact cosine vs binary-HNSW coarse + halfvec rescore",
    runAt: new Date().toISOString(),
    publishedPlaces: Number(publishedCount[0]?.count ?? 0),
    embeddedPublishedPlaces: rows.length,
    embeddingParity: rows.length === Number(publishedCount[0]?.count ?? -1),
    dim: dims,
    protocol: {
      sampleQueries: sample.length,
      queriesAre: "existing place embeddings used as pseudo-queries, self excluded",
      K: K_VALUES,
      oversampleLimits: OVERSAMPLE_LIMITS,
      maxCosineDistance: MAX_COSINE_DISTANCE,
      seed: SEED,
    },
    recall: summary,
    latencyMs: {
      binaryPipelineP50: Number(percentile(latencyMs, 50).toFixed(2)),
      binaryPipelineP95: Number(percentile(latencyMs, 95).toFixed(2)),
      jsExactBruteForceP50: Number(percentile(thresholdLatencyMs, 50).toFixed(2)),
      jsExactBruteForceP95: Number(percentile(thresholdLatencyMs, 95).toFixed(2)),
    },
    notes: [
      "Recall@K compares binary-coarse(oversample)+halfvec-rescore against exact JS cosine over the same published set.",
      "When lexical candidates exist, hybrid.ts uses a different dense threshold path; this audit isolates dense retrieval.",
      "Pseudo-query bias: using catalog embeddings as queries favors items represented in the index but still measures quantization loss.",
    ],
  }

  const outPath = join(import.meta.dir, "..", "data", "eval", "vector-recall-audit.json")
  writeFileSync(outPath, JSON.stringify(artifact, null, 2) + "\n")
  console.log(JSON.stringify(artifact, null, 2))
}

main()
  .catch((err) => {
    console.error(err)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
