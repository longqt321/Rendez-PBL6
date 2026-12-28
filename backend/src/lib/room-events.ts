import { logger } from "./logger"
import { pubsub } from "./pubsub"

export interface RoomUpdateEvent {
  version: number
}

type Listener = (event: RoomUpdateEvent) => void

const channels = new Map<string, Set<Listener>>()
const versions = new Map<string, number>()
const unsubs = new Map<string, () => void>()

export function subscribeRoom(code: string, listener: Listener): () => void {
  const listeners = channels.get(code) ?? new Set<Listener>()
  listeners.add(listener)
  channels.set(code, listeners)

  if (listeners.size === 1) {
    const channelName = `room_${code}`
    pubsub
      .subscribe(channelName, (payload) => {
        let version = roomVersion(code) + 1
        try {
          const parsed = JSON.parse(payload) as { version?: number; sourcePid?: number }

          if (parsed.sourcePid === process.pid) return
          if (typeof parsed.version === "number") version = parsed.version
        } catch (err) {
          logger.debug({ err, code }, "room-events: parse payload lỗi")
        }
        versions.set(code, version)

        const activeListeners = channels.get(code)
        if (!activeListeners) return
        for (const fn of activeListeners) {
          try {
            fn({ version })
          } catch (err) {
            logger.debug({ err, code }, "room-events: listener lỗi")
          }
        }
      })
      .then((unsub) => {
        if (channels.get(code) !== listeners || listeners.size === 0) {
          unsub()
          return
        }
        unsubs.set(code, unsub)
      })
      .catch((err) => {
        logger.error({ err, code }, "Không đăng ký được Postgres PubSub cho phòng")
      })
  }

  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) {
      channels.delete(code)
      versions.delete(code)
      const unsub = unsubs.get(code)
      if (unsub) {
        unsub()
        unsubs.delete(code)
      }
    }
  }
}

export function roomVersion(code: string): number {
  return versions.get(code) ?? 0
}

export function publishRoom(code: string): void {
  const version = roomVersion(code) + 1
  versions.set(code, version)

  const listeners = channels.get(code)
  if (listeners) {
    for (const listener of listeners) {
      try {
        listener({ version })
      } catch (err) {
        logger.debug({ err, code }, "room-events: local listener lỗi")
      }
    }
  }

  const channelName = `room_${code}`
  void pubsub
    .publish(channelName, JSON.stringify({ version, sourcePid: process.pid }))
    .catch((err) => logger.error({ err, code }, "pubsub publish error"))
}

export function roomSubscriberCount(code: string): number {
  return channels.get(code)?.size ?? 0
}
