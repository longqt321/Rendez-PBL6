import { logger } from "./logger"
import { toPrismaNotificationType } from "./enums"
import { prisma } from "./prisma"
import { rankPlaceSuggestions } from "./ranking"
import { publishNotification } from "./notification-events"
import {
  fetchRankCandidates,
  normalizeCaption,
  toSuggestionCandidate,
  toSuggestionPlaceSummary,
} from "./suggestions"

const SUGGESTIONS_PER_NOTIFICATION = 3

const BATCH_SIZE = 50

function isClaimConflict(error: unknown): boolean {
  const known = (error as { code?: unknown })?.code
  if (known === "P2002" || known === "P2034") return true
  const adapter = (
    error as { meta?: { driverAdapterError?: { cause?: { originalCode?: unknown } } } }
  )?.meta?.driverAdapterError?.cause
  const code = adapter?.originalCode
  return code === "23505" || code === "40001" || code === "40P01"
}

export async function detectPlaceSuggestions(postId?: string): Promise<number> {
  const posts = await prisma.post.findMany({
    where: {
      placeId: null,
      deletedAt: null,
      ...(postId ? { id: postId } : {}),
      suggestionNotice: { is: null },
    },
    select: { id: true, authorId: true, caption: true },
    orderBy: { createdAt: "asc" },

    ...(postId ? {} : { take: BATCH_SIZE }),
  })
  if (posts.length === 0) return 0

  const candidates = (await fetchRankCandidates(false)).map(toSuggestionCandidate)
  if (candidates.length === 0) return 0

  const normalizedCaptions = await Promise.all(posts.map((post) => normalizeCaption(post.caption)))

  const owned: {
    postId: string
    authorId: string
    notificationId: string
    ranked: { candidate: (typeof candidates)[number]; reason: string }[]
  }[] = []

  for (const [idx, post] of posts.entries()) {
    const captionNorm = normalizedCaptions[idx] ?? ""
    const ranked = rankPlaceSuggestions(captionNorm, candidates, SUGGESTIONS_PER_NOTIFICATION)
    if (ranked.length === 0) continue
    const notification = await prisma.notification.create({
      data: {
        userId: post.authorId,
        type: toPrismaNotificationType("place-suggestion"),
        payload: {
          postId: post.id,
          postCaption: post.caption,
          suggestions: ranked.map(({ candidate, reason }) => ({
            place: toSuggestionPlaceSummary(candidate.row, false),
            reason,
          })),
        },
      },
      select: { id: true },
    })
    owned.push({
      postId: post.id,
      authorId: post.authorId,
      notificationId: notification.id,
      ranked,
    })
  }

  let created = 0
  for (const item of owned) {
    const claimed = await prisma.$executeRaw`
        INSERT INTO place_suggestion_notifications (post_id, notification_id)
        VALUES (${item.postId}::uuid, ${item.notificationId}::uuid)
        ON CONFLICT (post_id) DO NOTHING
      `.catch((error: unknown) => {
      if (isClaimConflict(error)) return 0
      throw error
    })

    if (claimed !== 1) {
      await prisma.notification
        .delete({ where: { id: item.notificationId } })
        .catch((err: unknown) => {
          logger.warn(
            { err, notificationId: item.notificationId },
            "Xoá thông báo đề xuất dư thất bại",
          )
        })
      continue
    }

    publishNotification(item.authorId)
    created += 1
  }

  return created
}
