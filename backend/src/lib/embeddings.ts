import type { FeatureExtractionPipeline } from "@huggingface/transformers"
import {
  ConsecutiveBreaker,
  TimeoutStrategy,
  circuitBreaker,
  handleAll,
  timeout,
  wrap,
} from "cockatiel"
import { createHash } from "node:crypto"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { LRUCache } from "lru-cache"
import { getRedis } from "./redis"
import { logger } from "./logger"
import { registerCircuitBreaker } from "./metrics"
import { recordEmbedTiming } from "./request-context"

const MODEL_ID = "Xenova/bge-m3"
const MODEL_DIM = 1024
const EMBEDDING_SERVICE_URL = process.env.EMBEDDING_SERVICE_URL?.trim() || ""

const encodeBreaker = circuitBreaker(handleAll, {
  halfOpenAfter: 30_000,
  breaker: new ConsecutiveBreaker(3),
})
registerCircuitBreaker("embeddings", encodeBreaker)

const encodePolicy = wrap(encodeBreaker, timeout(3_000, TimeoutStrategy.Aggressive))

const QUERY_CACHE_MAX = 100

let extractor: FeatureExtractionPipeline | null = null
let initPromise: Promise<FeatureExtractionPipeline | null> | null = null
let nextInitAttemptAt = 0
const INIT_RETRY_DELAY_MS = 60_000

function isValidVector(vector: Float32Array, expectedDim: number = MODEL_DIM): boolean {
  if (vector.length !== expectedDim) return false
  for (let index = 0; index < vector.length; index += 1) {
    if (!Number.isFinite(vector[index])) return false
  }
  return true
}

async function getExtractor(): Promise<FeatureExtractionPipeline | null> {
  if (EMBEDDING_SERVICE_URL || process.env.NODE_ENV === "test") return null
  if (extractor) return extractor
  if (initPromise) return initPromise
  if (Date.now() < nextInitAttemptAt) return null
  initPromise = import("@huggingface/transformers")
    .then(({ pipeline, env }) => {
      env.cacheDir =
        process.env.TRANSFORMERS_CACHE_DIR ?? join(tmpdir(), "rendez-transformers-cache")
      return pipeline("feature-extraction", MODEL_ID, { dtype: "q8" })
    })
    .then((pipe) => {
      extractor = pipe
      nextInitAttemptAt = 0
      return extractor
    })
    .catch((err) => {
      logger.warn({ err }, "embeddings: khởi tạo model thất bại")
      initPromise = null
      nextInitAttemptAt = Date.now() + INIT_RETRY_DELAY_MS
      return null
    })
  return initPromise
}

export async function warmEmbeddings(): Promise<void> {
  if (EMBEDDING_SERVICE_URL) return
  const pipe = await getExtractor()
  if (!pipe) return
  try {
    await embedQuery("warmup")
  } catch (err) {
    logger.debug({ err }, "embeddings: warmup thất bại")
  }
}

async function encodeRemote(texts: string[]): Promise<Float32Array[] | null> {
  const startedAt = performance.now()
  try {
    const vectors = await encodePolicy.execute(async () => {
      const response = await fetch(`${EMBEDDING_SERVICE_URL}/embed`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ texts }),
      })
      if (!response.ok) {
        throw new Error(`Embedding service HTTP ${response.status}`)
      }
      const payload = (await response.json()) as { vectors?: number[][] }
      if (!Array.isArray(payload.vectors)) return null
      const decoded: Float32Array[] = []
      for (const row of payload.vectors) {
        if (!Array.isArray(row)) return null
        const vec = new Float32Array(row)
        if (!isValidVector(vec)) return null
        decoded.push(vec)
      }
      return decoded
    })
    return vectors
  } catch (err) {
    logger.warn({ err }, "embeddings: gọi embedding service nội bộ thất bại")
    return null
  } finally {
    recordEmbedTiming(performance.now() - startedAt)
  }
}

export async function encode(texts: string[]): Promise<Float32Array[] | null> {
  if (EMBEDDING_SERVICE_URL) {
    return encodeRemote(texts)
  }
  const pipe = await getExtractor()
  if (!pipe) return null
  const startedAt = performance.now()
  try {
    const output = await encodePolicy.execute(() =>
      pipe(texts, {
        pooling: "cls",
        normalize: true,
      }),
    )

    const dims = output.dims
    const batchSize = dims[0] ?? texts.length
    const dim = dims[1] ?? MODEL_DIM
    if (dim !== MODEL_DIM) {
      logger.warn({ dim }, "embeddings: vector dimension không khớp")
      return null
    }
    const data = output.data as Float32Array
    const result: Float32Array[] = []
    for (let i = 0; i < batchSize; i++) {
      const vec = data.slice(i * dim, (i + 1) * dim)
      if (!isValidVector(vec)) {
        logger.warn({ index: i }, "embeddings: vector chứa giá trị không hợp lệ")
        return null
      }
      result.push(vec)
    }
    return result
  } catch (err) {
    logger.warn({ err }, "embeddings: encode thất bại")
    return null
  } finally {
    recordEmbedTiming(performance.now() - startedAt)
  }
}

const queryCache = new LRUCache<string, Float32Array>({ max: QUERY_CACHE_MAX })
const REDIS_QUERY_EMBED_TTL_SECONDS = 24 * 60 * 60

export function normalizeEmbeddingCacheKey(text: string): string {
  return text.normalize("NFC").trim().replace(/\s+/gu, " ").toLowerCase()
}

function redisEmbedKey(normalizedKey: string): string {
  const hash = createHash("sha256").update(normalizedKey).digest("hex").slice(0, 24)
  return `rendez:emb:q:${hash}`
}

export async function embedQuery(text: string): Promise<Float32Array | null> {
  const key = normalizeEmbeddingCacheKey(text)
  if (!key) return null

  const cached = queryCache.get(key)
  if (cached) return cached

  const redis = getRedis()
  const rKey = redisEmbedKey(key)
  if (redis) {
    try {
      const raw = await redis.get(rKey)
      if (raw) {
        const parsed: unknown = JSON.parse(raw)
        if (Array.isArray(parsed) && parsed.length > 0) {
          const vec = new Float32Array(parsed as number[])
          if (isValidVector(vec)) {
            queryCache.set(key, vec)
            return vec
          }
        }
      }
    } catch (err) {
      logger.debug({ err }, "embeddings: đọc Redis cache thất bại")
    }
  }

  const vecs = await encode([key])
  if (!vecs) return null
  try {
    const vec = vecs[0]
    if (vec) {
      queryCache.set(key, vec)
      if (redis) {
        void redis
          .set(rKey, JSON.stringify(Array.from(vec)), "EX", REDIS_QUERY_EMBED_TTL_SECONDS)
          .catch((err) => {
            logger.debug({ err }, "embeddings: ghi cache Redis thất bại")
          })
      }
    }
    return vec ?? null
  } catch (err) {
    logger.warn({ err }, "embeddings: embedQuery thất bại")
    return null
  }
}

export async function embedPassages(texts: string[]): Promise<(Float32Array | null)[]> {
  if (texts.length === 0) return []
  const vecs = await encode(texts)
  if (!vecs) return texts.map(() => null)
  return vecs
}

export function vectorToLiteral(vec: Float32Array): string {
  return `[${Array.from(vec).join(",")}]`
}
