import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { createHash } from "node:crypto"
import { join } from "node:path"
import { pairedBootstrap } from "../src/lib/eval-metrics"

interface RawDoc {
  _id: string
  text: string
}
interface RawQuery {
  _id: string
  text: string
}
interface RawQrel {
  "query-id": string
  "corpus-id": string
}

interface TaskConfig {
  name: string
  maxDocs?: number
}

const ROOT = join(import.meta.dir, "..")
const DATA_DIR = join(ROOT, "data", "external", "nanobeir-vi")
const CACHE_DIR = join(DATA_DIR, "cache")
const OUT_PATH = join(ROOT, "data", "eval", "search-eval-nanobeir-vi.json")
const EMBED_URL = process.env.EMBED_URL ?? "http://172.25.0.3:8001/embed"
const EMBED_BATCH = Number(process.env.EMBED_BATCH ?? 16)
const TASKS: TaskConfig[] = [
  { name: "NanoQuoraRetrieval", maxDocs: Number(process.env.CAP_QUORA ?? 700) },
]

function mulberry32(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = Math.trunc(state + 0x6d2b79f5)
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function tokenize(text: string): string[] {
  return text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []
}

function ensureJsonl(task: string): void {
  const dir = join(DATA_DIR, task)
  if (
    existsSync(join(dir, "corpus.jsonl")) &&
    existsSync(join(dir, "queries.jsonl")) &&
    existsSync(join(dir, "qrels.jsonl"))
  )
    return
  const py = `import json, pyarrow.parquet as pq, sys
d = sys.argv[1]
for k in ["corpus", "queries", "qrels"]:
    rows = pq.read_table(d + "/" + k + ".parquet").to_pylist()
    with open(d + "/" + k + ".jsonl", "w", encoding="utf-8") as f:
        for r in rows:
            f.write(json.dumps(r, ensure_ascii=False) + chr(10))
`
  const proc = Bun.spawnSync(
    ["uv", "run", "--with", "pyarrow", "--python", "3.12", "python", "-c", py, dir],
    {
      stdout: "inherit",
      stderr: "inherit",
    },
  )
  if (proc.exitCode !== 0) throw new Error(`Parquet conversion failed for ${task}`)
}

function readJsonl<T>(path: string): T[] {
  return readFileSync(path, "utf-8")
    .split("\n")
    .filter((line) => line.trim().length > 0)
    .map((line) => JSON.parse(line) as T)
}

async function embedTexts(
  texts: string[],
  onProgress: (done: number, total: number) => void,
): Promise<Float32Array[]> {
  const out: Float32Array[] = []
  for (let i = 0; i < texts.length; i += EMBED_BATCH) {
    const batch = texts.slice(i, i + EMBED_BATCH)
    let attempt = 0
    for (;;) {
      try {
        const res = await fetch(EMBED_URL, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ texts: batch }),
        })
        if (!res.ok) throw new Error(`embed HTTP ${res.status}: ${await res.text()}`)
        const json = (await res.json()) as { vectors: number[][] }
        if (json.vectors.length !== batch.length) throw new Error("embed vector count mismatch")
        for (const v of json.vectors) out.push(Float32Array.from(v))
        break
      } catch (err) {
        attempt += 1
        if (attempt >= 3) throw err
        await new Promise((r) => setTimeout(r, 1500 * attempt))
      }
    }
    onProgress(Math.min(texts.length, i + batch.length), texts.length)
  }
  return out
}

function hashTexts(ids: string[], texts: string[]): string {
  const h = createHash("sha256")
  for (let i = 0; i < ids.length; i++) {
    h.update(ids[i]!)
    h.update("\u0000")
    h.update(texts[i]!)
    h.update("\u0001")
  }
  return h.digest("hex")
}

function loadCacheVectors(ids: string[], texts: string[], prefix: string): Float32Array[] | null {
  const metaPath = join(CACHE_DIR, `${prefix}.json`)
  const binPath = join(CACHE_DIR, `${prefix}.f32`)
  if (!existsSync(metaPath) || !existsSync(binPath)) return null
  const meta = JSON.parse(readFileSync(metaPath, "utf-8")) as {
    hash: string
    ids: string[]
    dim: number
  }
  if (meta.hash !== hashTexts(ids, texts)) return null
  const buf = readFileSync(binPath)
  const flat = new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength / 4)
  if (flat.length !== ids.length * meta.dim) return null
  const vectors: Float32Array[] = []
  for (let i = 0; i < ids.length; i++) vectors.push(flat.subarray(i * meta.dim, (i + 1) * meta.dim))
  return vectors
}

function saveCacheVectors(
  ids: string[],
  texts: string[],
  vectors: Float32Array[],
  prefix: string,
): void {
  mkdirSync(CACHE_DIR, { recursive: true })
  const dim = vectors[0]?.length ?? 0
  const flat = new Float32Array(ids.length * dim)
  vectors.forEach((v, i) => flat.set(v, i * dim))
  writeFileSync(
    join(CACHE_DIR, `${prefix}.f32`),
    Buffer.from(flat.buffer, flat.byteOffset, flat.byteLength),
  )
  writeFileSync(
    join(CACHE_DIR, `${prefix}.json`),
    JSON.stringify({
      hash: hashTexts(ids, texts),
      ids,
      dim,
      model: "Xenova/bge-m3",
      quantized: true,
    }),
  )
}

async function getVectors(ids: string[], texts: string[], prefix: string): Promise<Float32Array[]> {
  const cached = loadCacheVectors(ids, texts, prefix)
  if (cached) {
    console.log(`  [cache] ${prefix}: ${ids.length} vectors`)
    return cached
  }
  console.log(`  [embed] ${prefix}: ${texts.length} texts`)
  let lastLog = Date.now()
  const vectors = await embedTexts(texts, (done, total) => {
    const now = Date.now()
    if (done === total || now - lastLog > 15_000) {
      console.log(`    ${prefix}: ${done}/${total}`)
      lastLog = now
    }
  })
  saveCacheVectors(ids, texts, vectors, prefix)
  return vectors
}

function mean(values: number[]): number {
  return values.length === 0 ? 0 : values.reduce((a, b) => a + b, 0) / values.length
}

function topK(scores: number[], k: number): string[] {
  const idx = Array.from({ length: scores.length }, (_, i) => i)
  idx.sort((a, b) => scores[b]! - scores[a]! || a - b)
  return idx.slice(0, k).map((i) => String(i))
}

interface PerQueryMetrics {
  ndcg10: number
  recall10: number
  mrr: number
}

function computeMetrics(rankedIds: string[], relevant: Set<string>): PerQueryMetrics {
  let dcg = 0
  let hits = 0
  let firstHit = -1
  for (let i = 0; i < Math.min(10, rankedIds.length); i++) {
    if (relevant.has(rankedIds[i]!)) {
      dcg += 1 / Math.log2(i + 2)
      hits += 1
      if (firstHit === -1) firstHit = i
    }
  }
  const idealCount = Math.min(10, relevant.size)
  let idcg = 0
  for (let i = 0; i < idealCount; i++) idcg += 1 / Math.log2(i + 2)
  return {
    ndcg10: idcg === 0 ? 0 : dcg / idcg,
    recall10: relevant.size === 0 ? 0 : hits / relevant.size,
    mrr: firstHit === -1 ? 0 : 1 / (firstHit + 1),
  }
}

function aggregate(rows: PerQueryMetrics[]): { ndcg10: number; recall10: number; mrr10: number } {
  return {
    ndcg10: Number(mean(rows.map((r) => r.ndcg10)).toFixed(4)),
    recall10: Number(mean(rows.map((r) => r.recall10)).toFixed(4)),
    mrr10: Number(mean(rows.map((r) => r.mrr)).toFixed(4)),
  }
}

function rrfFuse(branches: { ids: string[]; weight: number }[], k: number): string[] {
  const scores = new Map<string, number>()
  for (const branch of branches) {
    branch.ids.forEach((id, index) => {
      scores.set(id, (scores.get(id) ?? 0) + branch.weight / (k + index + 1))
    })
  }
  return [...scores.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([id]) => id)
}

async function runTask(config: TaskConfig) {
  const { name, maxDocs } = config
  ensureJsonl(name)
  const dir = join(DATA_DIR, name)
  const allDocs = readJsonl<RawDoc>(join(dir, "corpus.jsonl"))
  const allQueries = readJsonl<RawQuery>(join(dir, "queries.jsonl"))
  const qrels = readJsonl<RawQrel>(join(dir, "qrels.jsonl"))

  const relevantByQuery = new Map<string, Set<string>>()
  for (const row of qrels) {
    if (!row["query-id"] || !row["corpus-id"]) continue
    let set = relevantByQuery.get(row["query-id"])
    if (!set) {
      set = new Set()
      relevantByQuery.set(row["query-id"], set)
    }
    set.add(row["corpus-id"])
  }
  const queryRows = allQueries.filter((q) => relevantByQuery.has(q._id))

  let docs = allDocs
  if (maxDocs !== undefined && allDocs.length > maxDocs) {
    const relevantDocs = new Set<string>()
    for (const set of relevantByQuery.values()) for (const id of set) relevantDocs.add(id)
    const docIds = new Set(allDocs.map((d) => d._id))
    const missing = [...relevantDocs].filter((id) => !docIds.has(id))
    if (missing.length > 0)
      throw new Error(`${name}: ${missing.length} relevant docs missing from corpus`)
    const rng = mulberry32(42)
    const distractors = allDocs
      .filter((d) => !relevantDocs.has(d._id))
      .map((d) => ({ d, r: rng() }))
    distractors.sort((a, b) => a.r - b.r)
    const kept = new Set(relevantDocs)
    for (const { d } of distractors) {
      if (kept.size >= maxDocs) break
      kept.add(d._id)
    }
    docs = allDocs.filter((d) => kept.has(d._id))
  }

  console.log(
    `\n=== ${name}: ${docs.length} docs (cap ${maxDocs ?? "none"}), ${queryRows.length} queries, ${qrels.length} qrels ===`,
  )

  const docIds = docs.map((d) => d._id)
  const docTexts = docs.map((d) => d.text)
  const queryIds = queryRows.map((q) => q._id)
  const queryTexts = queryRows.map((q) => q.text)

  const docVectors = await getVectors(docIds, docTexts, `${name}-docs`)
  const queryVectors = await getVectors(queryIds, queryTexts, `${name}-queries`)
  const dim = docVectors[0]?.length ?? 0

  const N = docs.length
  const docTokenLists = docTexts.map(tokenize)
  const docTfs = docTokenLists.map((tokens) => {
    const m = new Map<string, number>()
    for (const t of tokens) m.set(t, (m.get(t) ?? 0) + 1)
    return m
  })
  const docLens = docTokenLists.map((t) => t.length)
  const avgDocLen = mean(docLens)
  const df = new Map<string, number>()
  for (const tf of docTfs) for (const term of tf.keys()) df.set(term, (df.get(term) ?? 0) + 1)
  const idf = (term: string) =>
    Math.log(1 + (N - (df.get(term) ?? 0) + 0.5) / ((df.get(term) ?? 0) + 0.5))
  const k1 = 1.5
  const b = 0.75
  const dynamicK = Math.max(10, Math.floor(2 * Math.sqrt(N)))
  console.log(`  corpusSize=${N} dynamicK=${dynamicK}`)

  const methodRows: Record<string, PerQueryMetrics[]> = {
    bm25: [],
    dense: [],
    rrf60: [],
    dynK: [],
    weightedRrf: [],
  }

  for (let qi = 0; qi < queryRows.length; qi++) {
    const q = queryRows[qi]!
    const relevant = relevantByQuery.get(q._id)!
    const qTokens = tokenize(q.text)

    const bm25Scores = new Array<number>(N).fill(0)
    const qtf = new Map<string, number>()
    for (const t of qTokens) qtf.set(t, (qtf.get(t) ?? 0) + 1)
    for (const [term, count] of qtf) {
      const termIdf = idf(term)
      if ((df.get(term) ?? 0) === 0) continue
      for (let di = 0; di < N; di++) {
        const tf = docTfs[di]!.get(term)
        if (!tf) continue
        const denom = tf + k1 * (1 - b + (b * docLens[di]!) / avgDocLen)
        bm25Scores[di]! += count * termIdf * ((tf * (k1 + 1)) / denom)
      }
    }
    const bm25Idx = topK(bm25Scores, 100).map(Number)

    const qv = queryVectors[qi]!
    const denseScores = new Array<number>(N).fill(0)
    for (let di = 0; di < N; di++) {
      const dv = docVectors[di]!
      let s = 0
      for (let d = 0; d < dim; d++) s += qv[d]! * dv[d]!
      denseScores[di] = s
    }
    const denseIdx = topK(denseScores, 100).map(Number)

    const bm25Ids = bm25Idx.map((i) => docIds[i]!)
    const denseIds = denseIdx.map((i) => docIds[i]!)
    const rrf60 = rrfFuse(
      [
        { ids: bm25Ids, weight: 1 },
        { ids: denseIds, weight: 1 },
      ],
      60,
    )
    const dynK = rrfFuse(
      [
        { ids: bm25Ids, weight: 1 },
        { ids: denseIds, weight: 1 },
      ],
      dynamicK,
    )
    const weightedRrf = rrfFuse(
      [
        { ids: bm25Ids, weight: 1.0 },
        { ids: denseIds, weight: 1.4 },
      ],
      60,
    )

    methodRows.bm25!.push(
      computeMetrics(
        bm25Idx.map((i) => docIds[i]!),
        relevant,
      ),
    )
    methodRows.dense!.push(computeMetrics(denseIds, relevant))
    methodRows.rrf60!.push(computeMetrics(rrf60, relevant))
    methodRows.dynK!.push(computeMetrics(dynK, relevant))
    methodRows.weightedRrf!.push(computeMetrics(weightedRrf, relevant))
  }

  const metrics: Record<string, { ndcg10: number; recall10: number; mrr10: number }> = {}
  for (const [method, rows] of Object.entries(methodRows)) metrics[method] = aggregate(rows)

  const comparisonsDef: [string, string, string][] = [
    ["dense-bm25", "dense", "bm25"],
    ["rrf60-dense", "rrf60", "dense"],
    ["rrf60-bm25", "rrf60", "bm25"],
    ["dynK-rrf60", "dynK", "rrf60"],
    ["weightedRrf-rrf60", "weightedRrf", "rrf60"],
  ]
  const significance: Record<string, unknown> = {}
  for (const [label, a, bb] of comparisonsDef) {
    const metricKeys: (keyof PerQueryMetrics)[] = ["ndcg10", "recall10", "mrr"]
    const entry: Record<string, unknown> = {}
    for (const mk of metricKeys) {
      const diffs = methodRows[a]!.map((row, i) => row[mk] - methodRows[bb]![i]![mk])
      entry[mk] = pairedBootstrap(diffs, 10_000, 42)
    }
    significance[label] = entry
  }

  return {
    task: name,
    corpusDocsTotal: allDocs.length,
    docs: N,
    queries: queryRows.length,
    qrels: qrels.length,
    capped: N < allDocs.length,
    cap: maxDocs ?? null,
    dynamicK,
    metrics,
    significance,
    perQuery: methodRows,
  }
}

async function main() {
  mkdirSync(CACHE_DIR, { recursive: true })
  mkdirSync(join(ROOT, "data", "eval"), { recursive: true })
  const startedAt = Date.now()
  const results = []
  for (const task of TASKS) results.push(await runTask(task))

  const allMethods = Object.keys(results[0]?.metrics ?? {})
  const pooledMetrics: Record<string, { ndcg10: number; recall10: number; mrr10: number }> = {}
  const pooledSignificance: Record<string, unknown> = {}
  for (const method of allMethods) {
    const rows = results.flatMap((r) => r.perQuery[method]!)
    pooledMetrics[method] = aggregate(rows)
  }
  const comparisonsDef: [string, string, string][] = [
    ["dense-bm25", "dense", "bm25"],
    ["rrf60-dense", "rrf60", "dense"],
    ["rrf60-bm25", "rrf60", "bm25"],
    ["dynK-rrf60", "dynK", "rrf60"],
    ["weightedRrf-rrf60", "weightedRrf", "rrf60"],
  ]
  for (const [label, a, bb] of comparisonsDef) {
    const entry: Record<string, unknown> = {}
    for (const mk of ["ndcg10", "recall10", "mrr"] as (keyof PerQueryMetrics)[]) {
      const diffs: number[] = []
      for (const r of results) {
        r.perQuery[a]!.forEach((row, i) => diffs.push(row[mk] - r.perQuery[bb]![i]![mk]))
      }
      entry[mk] = pairedBootstrap(diffs, 10_000, 42)
    }
    pooledSignificance[label] = entry
  }

  const artifact = {
    benchmark: "NanoBEIR-vi public-ground-truth retrieval benchmark",
    dataset: "sionic-ai/NanoBEIR-vi",
    tasks: results.map((r) => ({
      task: r.task,
      corpusDocsTotal: r.corpusDocsTotal,
      docs: r.docs,
      queries: r.queries,
      qrels: r.qrels,
      capped: r.capped,
      cap: r.cap,
      dynamicK: r.dynamicK,
      metrics: r.metrics,
      significance: r.significance,
    })),
    pooled: {
      queries: results.reduce((s, r) => s + r.queries, 0),
      metrics: pooledMetrics,
      significance: pooledSignificance,
    },
    config: {
      embeddingModel: "Xenova/bge-m3 (CPU q8, 1024d, service)",
      embeddingUrl: EMBED_URL,
      embeddingBatch: EMBED_BATCH,
      bm25: { k1: 1.5, b: 0.75 },
      rrfK: 60,
      dynamicKFormula: "max(10, floor(2 * sqrt(corpusSize)))",
      fusionPool: 100,
      weightedRrf: { lexical: 1.0, dense: 1.4, k: 60 },
      bootstrap: { iterations: 10_000, seed: 42 },
    },
    frozenAt: new Date().toISOString(),
    runtimeSeconds: Math.round((Date.now() - startedAt) / 1000),
    notes: [
      "Ground-truth relevance from NanoBEIR-vi qrels (binary relevance).",
      "Vietnamese-auto-translated NanoBEIR; translation quality may differ from original English BEIR.",
      "BM25 uses lowercase Unicode letter/number tokenization without Vietnamese-specific word segmentation.",
      "pOneSided is P(delta <= 0) over paired bootstrap resamples for delta = A - B.",
      ...results
        .filter((r) => r.capped)
        .map(
          (r) =>
            `${r.task} corpus capped at ${r.cap}/${r.corpusDocsTotal} docs (all qrel positives retained + seeded random distractors) due to embedding service throughput.`,
        ),
    ],
  }
  writeFileSync(OUT_PATH, JSON.stringify(artifact, null, 2))
  console.log(`\nWrote ${OUT_PATH} in ${artifact.runtimeSeconds}s`)
  console.table(
    results.map((r) => ({ task: r.task, docs: r.docs, queries: r.queries, ...r.metrics })),
  )
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
