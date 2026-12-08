import type { AutoModelForSequenceClassification, AutoTokenizer } from "@huggingface/transformers"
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
import { getRedis } from "../redis"
import { logger } from "../logger"
import { registerCircuitBreaker } from "../metrics"

export const RERANKER_MODEL_ID = "onnx-community/bge-reranker-v2-m3-ONNX"
export const RERANK_POOL = 20
const MAX_LENGTH = 128
const REDIS_RERANK_TTL_SECONDS = 15 * 60

const EMBEDDING_SERVICE_URL = process.env.EMBEDDING_SERVICE_URL?.trim() || ""

function isRerankerEnabled(): boolean {
  if (process.env.RERANKER_ENABLED === "false" || process.env.RERANKER_ENABLED === "0") {
    return false
  }
  // Bỏ qua trong unit/integration test trừ khi bật tường minh để test chạy nhanh.
  if (process.env.NODE_ENV === "test" && process.env.RERANKER_ENABLED !== "true") {
    return false
  }
  return true
}

const rerankBreaker = circuitBreaker(handleAll, {
  halfOpenAfter: 30_000,
  breaker: new ConsecutiveBreaker(3),
})
registerCircuitBreaker("reranker", rerankBreaker)

// Guard độ trễ cold CPU (pool 20 docs ~700-1100ms), fallback mượt về RRF nếu vượt ngưỡng.
const rerankPolicy = wrap(rerankBreaker, timeout(3_500, TimeoutStrategy.Aggressive))

type RerankerInstance = {
  tokenizer: Awaited<ReturnType<typeof AutoTokenizer.from_pretrained>>
  model: Awaited<ReturnType<typeof AutoModelForSequenceClassification.from_pretrained>>
}

let instance: RerankerInstance | null = null
let initPromise: Promise<RerankerInstance | null> | null = null

async function getReranker(): Promise<RerankerInstance | null> {
  if (!isRerankerEnabled() || EMBEDDING_SERVICE_URL) return null
  if (instance) return instance
  initPromise ??= (async () => {
    try {
      const {
        AutoModelForSequenceClassification: ModelCls,
        AutoTokenizer: TokenizerCls,
        env,
      } = await import("@huggingface/transformers")
      env.cacheDir =
        process.env.TRANSFORMERS_CACHE_DIR ?? join(tmpdir(), "rendez-transformers-cache")
      const [tokenizer, model] = await Promise.all([
        TokenizerCls.from_pretrained(RERANKER_MODEL_ID),
        ModelCls.from_pretrained(RERANKER_MODEL_ID, { dtype: "q8" }),
      ])
      instance = { tokenizer, model }
      return instance
    } catch (err) {
      logger.warn({ err }, "reranker: khởi tạo Cross-Encoder thất bại")
      initPromise = null
      return null
    }
  })()
  return initPromise
}

export async function scorePairsLocal(query: string, docs: string[]): Promise<number[] | null> {
  if (docs.length === 0) return []
  const loaded = await getReranker()
  if (!loaded) return null
  try {
    return await rerankPolicy.execute(async () => {
      const inputs = loaded.tokenizer(
        docs.map(() => query),
        {
          text_pair: docs,
          padding: true,
          truncation: true,
          max_length: MAX_LENGTH,
        },
      )
      const output = await loaded.model(inputs)
      const logits = output.logits.data as Float32Array
      return Array.from(logits, (x) => 1 / (1 + Math.exp(-x)))
    })
  } catch (err) {
    logger.warn({ err }, "reranker: scorePairsLocal thất bại, fallback RRF")
    return null
  }
}

async function scorePairsRemote(query: string, docs: string[]): Promise<number[] | null> {
  if (docs.length === 0) return []
  try {
    return await rerankPolicy.execute(async () => {
      const response = await fetch(`${EMBEDDING_SERVICE_URL}/rerank`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query, docs }),
      })
      if (!response.ok) throw new Error(`Reranker HTTP ${response.status}`)
      const payload = (await response.json()) as { scores?: number[] }
      if (!Array.isArray(payload.scores) || payload.scores.length !== docs.length) return null
      return payload.scores
    })
  } catch (err) {
    logger.warn({ err }, "reranker: gọi /rerank nội bộ thất bại, fallback RRF")
    return null
  }
}

const memCache = new LRUCache<string, number[]>({ max: 200 })

function cacheKey(query: string, docIds: string[]): string {
  const norm = query.normalize("NFC").trim().replace(/\s+/gu, " ").toLowerCase()
  const hash = createHash("sha256")
    .update(`${norm}\u0000${docIds.join(",")}`)
    .digest("hex")
    .slice(0, 24)
  return `rendez:rerank:v1:${hash}`
}

export interface RerankDoc {
  id: string
  text: string
}

/**
 * Chấm điểm Cross-Encoder cho danh sách ứng viên (tối đa RERANK_POOL).
 * Có cache 2 tầng (LRU RAM + Redis 15 phút) và circuit breaker fallback về null.
 */
export async function rerankDocuments(
  query: string,
  candidates: RerankDoc[],
): Promise<Map<string, number> | null> {
  if (!isRerankerEnabled() || candidates.length === 0) return null
  const slice = candidates.slice(0, RERANK_POOL)
  const ids = slice.map((c) => c.id)
  const key = cacheKey(query, ids)

  const memHit = memCache.get(key)
  if (memHit && memHit.length === ids.length) {
    return new Map(ids.map((id, i) => [id, memHit[i]!]))
  }

  const redis = getRedis()
  if (redis) {
    try {
      const raw = await redis.get(key)
      if (raw) {
        const parsed = JSON.parse(raw) as unknown
        if (Array.isArray(parsed) && parsed.length === ids.length) {
          const scores = parsed as number[]
          memCache.set(key, scores)
          return new Map(ids.map((id, i) => [id, scores[i]!]))
        }
      }
    } catch {
      /* bỏ qua lỗi cache Redis */
    }
  }

  const docs = slice.map((c) => c.text)
  const scores = EMBEDDING_SERVICE_URL
    ? await scorePairsRemote(query, docs)
    : await scorePairsLocal(query, docs)
  if (!scores || scores.length !== ids.length) return null

  memCache.set(key, scores)
  if (redis) {
    void redis.set(key, JSON.stringify(scores), "EX", REDIS_RERANK_TTL_SECONDS).catch((err) => {
      logger.debug({ err }, "reranker: ghi cache Redis thất bại")
    })
  }
  return new Map(ids.map((id, i) => [id, scores[i]!]))
}
