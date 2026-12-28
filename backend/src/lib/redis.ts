import { env } from "../env"
import { logger } from "./logger"

let client: Bun.RedisClient | null = null
let initAttempted = false
let nextRetryAt = 0
let retryDelayMs = 1_000

export function getRedis(): Bun.RedisClient | null {
  if (!env.REDIS_URL) return null
  if (client) return client
  if (initAttempted) return null
  if (Date.now() < nextRetryAt) return null
  initAttempted = true
  try {
    const instance = new Bun.RedisClient(env.REDIS_URL, {
      connectionTimeout: 2_000,
      autoReconnect: true,
      maxRetries: 3,
    })
    instance.onclose = (err) => {
      if (err) logger.warn({ err }, "Redis kết nối bị đóng")
    }
    client = instance
    nextRetryAt = 0
    retryDelayMs = 1_000
    return client
  } catch (err) {
    initAttempted = false
    nextRetryAt = Date.now() + retryDelayMs
    retryDelayMs = Math.min(30_000, retryDelayMs * 2)
    logger.warn({ err }, "Khởi tạo Redis thất bại, dùng fallback in-memory")
    return null
  }
}

export function closeRedis(): Promise<void> {
  if (!client) return Promise.resolve()
  try {
    client.close()
  } catch (err) {
    logger.warn({ err }, "Đóng Redis lỗi")
  } finally {
    client = null
    initAttempted = false
    nextRetryAt = 0
    retryDelayMs = 1_000
  }
  return Promise.resolve()
}
