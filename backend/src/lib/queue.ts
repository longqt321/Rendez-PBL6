import { Cron } from "croner"
import type { PoolClient } from "pg"
import { refreshAffinityCache } from "./affinity"
import { embedSinglePlace } from "./embed-place-job"
import { maintainInteractionPartitions } from "./event-retention"
import { logger } from "./logger"
import { pgPool, prisma } from "./prisma"
import { detectPlaceSuggestions } from "./suggestions-job"

const TIME_ZONE = "Asia/Ho_Chi_Minh"

const ADVISORY_LOCKS = {
  placeDetect: 71001,
  eventRetention: 71002,
  refreshAffinity: 71003,
  authCleanup: 71004,
} as const

let jobs: Cron[] = []
let started = false
let inFlight = 0
let failedCount = 0

async function runWithAdvisoryLock(
  lockId: number,
  name: string,
  fn: () => Promise<void>,
): Promise<void> {
  inFlight += 1
  let client: PoolClient | null = null
  let acquired = false
  try {
    client = await pgPool.connect()
    const locked = await client.query<{ locked: boolean }>(
      "SELECT pg_try_advisory_lock($1) AS locked",
      [lockId],
    )
    if (!locked.rows[0]?.locked) return
    acquired = true
    await fn()
  } catch (err) {
    failedCount += 1
    logger.error({ err, job: name }, "Cron job PostgreSQL thất bại")
  } finally {
    if (client) {
      if (acquired) {
        await client.query("SELECT pg_advisory_unlock($1)", [lockId]).catch((err: unknown) => {
          logger.warn({ err, job: name }, "Giải phóng advisory lock thất bại")
        })
      }
      client.release()
    }
    inFlight = Math.max(0, inFlight - 1)
  }
}

export function startQueue(): Promise<void> {
  if (started) return Promise.resolve()
  started = true

  jobs = [
    new Cron("*/5 * * * *", { timezone: TIME_ZONE }, () =>
      runWithAdvisoryLock(ADVISORY_LOCKS.placeDetect, "place-detect", async () => {
        const count = await detectPlaceSuggestions()
        if (count > 0) logger.info({ count }, "place-detect xong")
      }),
    ),
    new Cron("0 4 * * *", { timezone: TIME_ZONE }, () =>
      runWithAdvisoryLock(ADVISORY_LOCKS.eventRetention, "event-retention", async () => {
        const result = await maintainInteractionPartitions()
        logger.info(result, "event-retention xong")
      }),
    ),
    new Cron("30 3 * * *", { timezone: TIME_ZONE }, () =>
      runWithAdvisoryLock(ADVISORY_LOCKS.refreshAffinity, "refresh-affinity", async () => {
        const count = await refreshAffinityCache()
        logger.info({ places: count }, "refresh-affinity xong")
      }),
    ),
    new Cron("15 4 * * *", { timezone: TIME_ZONE }, () =>
      runWithAdvisoryLock(ADVISORY_LOCKS.authCleanup, "auth-cleanup", async () => {
        const now = new Date()
        const [sessions, verifications, idempotency] = await Promise.all([
          prisma.session.deleteMany({ where: { expiresAt: { lt: now } } }),
          prisma.verification.deleteMany({ where: { expiresAt: { lt: now } } }),
          prisma.idempotencyKey.deleteMany({ where: { expiresAt: { lt: now } } }),
        ])
        logger.info(
          {
            sessions: sessions.count,
            verifications: verifications.count,
            idempotency: idempotency.count,
          },
          "auth-cleanup xong",
        )
      }),
    ),
  ]

  logger.info("Croner + PostgreSQL advisory-lock scheduler đã khởi động")
  return Promise.resolve()
}

export function enqueuePlaceDetect(postId: string): Promise<void> {
  inFlight += 1
  void detectPlaceSuggestions(postId)
    .catch((err) => {
      failedCount += 1
      logger.warn({ err, postId }, "place-detect async lỗi (cron 5 phút sẽ quét lại)")
    })
    .finally(() => {
      inFlight = Math.max(0, inFlight - 1)
    })
  return Promise.resolve()
}

export function enqueueEmbedPlace(placeId: string): Promise<void> {
  inFlight += 1
  void embedSinglePlace(placeId)
    .catch((err) => {
      failedCount += 1
      logger.warn({ err, placeId }, "embed-place async lỗi")
    })
    .finally(() => {
      inFlight = Math.max(0, inFlight - 1)
    })
  return Promise.resolve()
}

export interface QueueStatsSnapshot {
  active: boolean
  queued: number
  failed: number
}

export function getQueueStats(): Promise<QueueStatsSnapshot> {
  return Promise.resolve({ active: started, queued: inFlight, failed: failedCount })
}

export function stopQueue(): Promise<void> {
  started = false
  for (const job of jobs) job.stop()
  jobs = []
  return Promise.resolve()
}
