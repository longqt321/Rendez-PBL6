import { env } from "./env"
import { recordEventsBatch, type RecordEventInput } from "./lib/interaction-events"
import { logger } from "./lib/logger"
import { prisma } from "./lib/prisma"
import { startQueue, stopQueue } from "./lib/queue"
import { closeRedis, getRedis } from "./lib/redis"

const STREAM_KEY = "rendez:events:stream"
const GROUP_NAME = "rendez-workers"
const CONSUMER_NAME = `worker-${process.pid}`

let running = true

async function runEventStreamConsumer(): Promise<void> {
  const redis = getRedis()
  if (!redis || !env.REDIS_URL) {
    logger.warn("Worker: không có Redis, bỏ qua Redis Streams consumer")
    return
  }

  try {
    await redis.send("XGROUP", ["CREATE", STREAM_KEY, GROUP_NAME, "0", "MKSTREAM"])
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    if (!msg.includes("BUSYGROUP")) {
      logger.warn({ err }, "Worker: tạo XGROUP thất bại")
    }
  }

  logger.info({ stream: STREAM_KEY, group: GROUP_NAME }, "Worker: bắt đầu đọc Redis Streams")

  while (running) {
    try {
      const reply = (await redis.send("XREADGROUP", [
        "GROUP",
        GROUP_NAME,
        CONSUMER_NAME,
        "COUNT",
        "500",
        "BLOCK",
        "2000",
        "STREAMS",
        STREAM_KEY,
        ">",
      ])) as [string, [string, string[]][]][] | null

      if (!reply || reply.length === 0) continue

      const entries = reply[0]?.[1] ?? []
      if (entries.length === 0) continue

      const ids: string[] = []
      const batch: RecordEventInput[] = []
      for (const [id, fields] of entries) {
        ids.push(id)
        for (let i = 0; i < fields.length; i += 2) {
          if (fields[i] === "payload" && fields[i + 1]) {
            try {
              const parsed = JSON.parse(fields[i + 1]!) as RecordEventInput | RecordEventInput[]
              if (Array.isArray(parsed)) batch.push(...parsed)
              else batch.push(parsed)
            } catch {
              // Bỏ qua payload hỏng để không kẹt stream
            }
          }
        }
      }

      if (batch.length > 0) {
        await recordEventsBatch(batch)
      }
      if (ids.length > 0) {
        await redis.send("XACK", [STREAM_KEY, GROUP_NAME, ...ids])
      }
    } catch (err) {
      if (!running) break
      logger.warn({ err }, "Worker: lỗi đọc Redis Streams, thử lại sau 2s")
      await Bun.sleep(2_000)
    }
  }
}

await startQueue()
const consumerPromise = runEventStreamConsumer()

async function shutdown(signal: string): Promise<void> {
  if (!running) return
  running = false
  logger.info({ signal }, "Worker nhận tín hiệu tắt")
  await stopQueue().catch((err) => logger.error({ err }, "Đóng BullMQ lỗi"))
  await consumerPromise.catch(() => {})
  await prisma.$disconnect().catch(() => {})
  await closeRedis()
  process.exit(0)
}

process.on("SIGTERM", () => void shutdown("SIGTERM"))
process.on("SIGINT", () => void shutdown("SIGINT"))
