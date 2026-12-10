import { Queue, Worker, type ConnectionOptions } from "bullmq"
import { env } from "../env"
import { refreshAffinityCache } from "./affinity"
import { getPickDate, pickDailyPicks } from "./daily-picks"
import { embedSinglePlace } from "./embed-place-job"
import { maintainInteractionPartitions } from "./event-retention"
import { logger } from "./logger"
import { prisma } from "./prisma"
import { detectPlaceSuggestions } from "./suggestions-job"

export const QUEUE_NAMES = {
  placeDetect: "place-detect",
  dailyPicks: "daily-picks",
  eventRetention: "event-retention",
  refreshAffinity: "refresh-affinity",
  authCleanup: "auth-cleanup",
  embedPlace: "embed-place",
} as const

const TIME_ZONE = "Asia/Ho_Chi_Minh"

let queues: Record<string, Queue> = {}
let workers: Worker[] = []

function parseRedisConnection(): ConnectionOptions | null {
  if (!env.REDIS_URL) return null
  try {
    const url = new URL(env.REDIS_URL)
    return {
      host: url.hostname,
      port: Number(url.port || 6379),
      password: url.password ? decodeURIComponent(url.password) : undefined,
      username: url.username ? decodeURIComponent(url.username) : undefined,
      db: url.pathname && url.pathname.length > 1 ? Number(url.pathname.slice(1)) || 0 : 0,
      maxRetriesPerRequest: null,
    }
  } catch {
    return null
  }
}

function getOrCreateQueue(name: string): Queue | null {
  if (queues[name]) return queues[name]!
  const connection = parseRedisConnection()
  if (!connection) return null
  const q = new Queue(name, {
    connection,
    defaultJobOptions: {
      attempts: 3,
      backoff: { type: "exponential", delay: 30_000 },
      removeOnComplete: { count: 100 },
      removeOnFail: { count: 200 },
    },
  })
  queues[name] = q
  return q
}

/**
 * Khởi động toàn bộ BullMQ workers & repeatable schedules (chỉ gọi ở `worker.ts`,
 * KHÔNG gọi trong `server.ts` để giữ API stateless).
 */
export async function startQueue(): Promise<void> {
  if (workers.length > 0) return
  const connection = parseRedisConnection()
  if (!connection) {
    logger.warn("REDIS_URL trống — bỏ qua khởi tạo BullMQ workers")
    return
  }

  const placeDetectQ = getOrCreateQueue(QUEUE_NAMES.placeDetect)!
  const dailyPicksQ = getOrCreateQueue(QUEUE_NAMES.dailyPicks)!
  const eventRetentionQ = getOrCreateQueue(QUEUE_NAMES.eventRetention)!
  const affinityQ = getOrCreateQueue(QUEUE_NAMES.refreshAffinity)!
  const authCleanupQ = getOrCreateQueue(QUEUE_NAMES.authCleanup)!
  getOrCreateQueue(QUEUE_NAMES.embedPlace)

  await Promise.all([
    placeDetectQ.upsertJobScheduler("place-detect-cron", { pattern: "*/5 * * * *" }),
    dailyPicksQ.upsertJobScheduler("daily-picks-cron", { pattern: "5 0 * * *", tz: TIME_ZONE }),
    eventRetentionQ.upsertJobScheduler("event-retention-cron", { pattern: "0 4 * * *", tz: TIME_ZONE }),
    affinityQ.upsertJobScheduler("refresh-affinity-cron", { pattern: "30 3 * * *", tz: TIME_ZONE }),
    authCleanupQ.upsertJobScheduler("auth-cleanup-cron", { pattern: "15 4 * * *", tz: TIME_ZONE }),
  ])

  const wPlaceDetect = new Worker<{ postId?: string }>(
    QUEUE_NAMES.placeDetect,
    async (job) => {
      const count = await detectPlaceSuggestions(job.data?.postId)
      logger.info({ jobId: job.id, postId: job.data?.postId ?? null, count }, "place-detect xong")
    },
    { connection, concurrency: 2 },
  )

  const wDailyPicks = new Worker(
    QUEUE_NAMES.dailyPicks,
    async (job) => {
      const date = getPickDate()
      const count = await pickDailyPicks(date)
      logger.info({ jobId: job.id, pickDate: date, count }, "daily-picks xong")
    },
    { connection, concurrency: 1 },
  )

  const wEventRetention = new Worker(
    QUEUE_NAMES.eventRetention,
    async (job) => {
      const result = await maintainInteractionPartitions()
      logger.info({ jobId: job.id, ...result }, "event-retention xong")
    },
    { connection, concurrency: 1 },
  )

  const wAffinity = new Worker(
    QUEUE_NAMES.refreshAffinity,
    async (job) => {
      const count = await refreshAffinityCache()
      logger.info({ jobId: job.id, places: count }, "refresh-affinity xong")
    },
    { connection, concurrency: 1 },
  )

  const wAuthCleanup = new Worker(
    QUEUE_NAMES.authCleanup,
    async (job) => {
      const now = new Date()
      const [sessions, verifications, idempotency] = await Promise.all([
        prisma.session.deleteMany({ where: { expiresAt: { lt: now } } }),
        prisma.verification.deleteMany({ where: { expiresAt: { lt: now } } }),
        prisma.idempotencyKey.deleteMany({ where: { expiresAt: { lt: now } } }),
      ])
      logger.info(
        {
          jobId: job.id,
          sessions: sessions.count,
          verifications: verifications.count,
          idempotency: idempotency.count,
        },
        "auth-cleanup xong",
      )
    },
    { connection, concurrency: 1 },
  )

  const wEmbedPlace = new Worker<{ placeId: string }>(
    QUEUE_NAMES.embedPlace,
    async (job) => {
      if (!job.data?.placeId) return
      const ok = await embedSinglePlace(job.data.placeId)
      logger.info({ jobId: job.id, placeId: job.data.placeId, ok }, "embed-place xong")
    },
    { connection, concurrency: 2 },
  )

  workers = [wPlaceDetect, wDailyPicks, wEventRetention, wAffinity, wAuthCleanup, wEmbedPlace]
  for (const w of workers) {
    w.on("failed", (job, err) => {
      logger.error({ queue: w.name, jobId: job?.id, err }, "BullMQ job thất bại")
    })
  }

  logger.info("BullMQ workers đã khởi động")
}

export async function enqueuePlaceDetect(postId: string): Promise<void> {
  const q = getOrCreateQueue(QUEUE_NAMES.placeDetect)
  if (!q) return
  try {
    await q.add("detect", { postId })
  } catch (error) {
    logger.warn({ err: error, postId }, "Không đẩy được job place-detect")
  }
}

export async function enqueueEmbedPlace(placeId: string): Promise<void> {
  const q = getOrCreateQueue(QUEUE_NAMES.embedPlace)
  if (!q) return
  try {
    await q.add("embed", { placeId }, { jobId: `embed:${placeId}` })
  } catch (error) {
    logger.warn({ err: error, placeId }, "Không đẩy được job embed-place")
  }
}

export interface QueueStatsSnapshot {
  active: boolean
  queued: number
  failed: number
}

export async function getQueueStats(): Promise<QueueStatsSnapshot> {
  const connection = parseRedisConnection()
  if (!connection) return { active: false, queued: 0, failed: 0 }
  try {
    let queued = 0
    let failed = 0
    for (const name of Object.values(QUEUE_NAMES)) {
      const q = getOrCreateQueue(name)
      if (!q) continue
      const counts = await q.getJobCounts("waiting", "active", "delayed", "failed")
      queued += (counts.waiting ?? 0) + (counts.active ?? 0) + (counts.delayed ?? 0)
      failed += counts.failed ?? 0
    }
    return { active: true, queued, failed }
  } catch (error) {
    logger.warn({ err: error }, "Không đọc được thống kê hàng đợi BullMQ")
    return { active: true, queued: 0, failed: 0 }
  }
}

export async function stopQueue(): Promise<void> {
  const activeWorkers = workers
  workers = []
  await Promise.all(activeWorkers.map((w) => w.close()))
  const activeQueues = Object.values(queues)
  queues = {}
  await Promise.all(activeQueues.map((q) => q.close()))
}
