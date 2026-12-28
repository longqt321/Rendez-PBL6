import { logger } from "./logger"
import { pubsub } from "./pubsub"

export interface NotificationEvent {
  version: number
}

type Listener = (event: NotificationEvent) => void

const channels = new Map<string, Set<Listener>>()
const versions = new Map<string, number>()
const unsubs = new Map<string, () => void>()

export function subscribeNotifications(userId: string, listener: Listener): () => void {
  const listeners = channels.get(userId) ?? new Set<Listener>()
  listeners.add(listener)
  channels.set(userId, listeners)

  if (listeners.size === 1) {
    const channelName = `notify_${userId}`
    pubsub
      .subscribe(channelName, (payload) => {
        let version = notificationVersion(userId) + 1
        let sourcePid: number | undefined
        try {
          const parsed = JSON.parse(payload) as { version?: number; sourcePid?: number }
          if (typeof parsed.version === "number") version = parsed.version
          sourcePid = parsed.sourcePid
        } catch (err) {
          logger.debug({ err, userId }, "notification-events: parse payload lỗi")
        }

        if (sourcePid === process.pid) return

        versions.set(userId, version)

        const activeListeners = channels.get(userId)
        if (!activeListeners) return
        for (const fn of activeListeners) {
          try {
            fn({ version })
          } catch (err) {
            logger.debug({ err, userId }, "notification-events: listener lỗi")
          }
        }
      })
      .then((unsub) => {
        if (channels.get(userId) !== listeners || listeners.size === 0) {
          unsub()
          return
        }
        unsubs.set(userId, unsub)
      })
      .catch((err) => {
        logger.error({ err, userId }, "Không đăng ký được Postgres PubSub cho thông báo")
      })
  }

  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) {
      channels.delete(userId)
      versions.delete(userId)
      const unsub = unsubs.get(userId)
      if (unsub) {
        unsub()
        unsubs.delete(userId)
      }
    }
  }
}

export function notificationVersion(userId: string): number {
  return versions.get(userId) ?? 0
}

export function publishNotification(userId: string): void {
  const version = notificationVersion(userId) + 1
  versions.set(userId, version)

  const listeners = channels.get(userId)
  if (listeners) {
    for (const listener of listeners) {
      try {
        listener({ version })
      } catch (err) {
        logger.debug({ err, userId }, "notification-events: local listener lỗi")
      }
    }
  }

  const channelName = `notify_${userId}`
  void pubsub
    .publish(channelName, JSON.stringify({ version, sourcePid: process.pid }))
    .catch((err) => logger.error({ err, userId }, "pubsub publish error"))
}

export function notificationSubscriberCount(userId: string): number {
  return channels.get(userId)?.size ?? 0
}
