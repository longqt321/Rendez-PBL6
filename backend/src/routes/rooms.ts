import { Hono } from "hono"
import type { Context } from "hono"
import { streamSSE, type SSEStreamingApi } from "hono/streaming"
import {
  addRoomCandidateInputSchema,
  castRoomVoteInputSchema,
  createProposalInputSchema,
  createRoomInputSchema,
  finalizeRoomVotingInputSchema,
  joinRoomInputSchema,
  quickPickRoomInputSchema,
  quickVoteRoomInputSchema,
  startRoomVotingInputSchema,
  updateRoomFilterInputSchema,
  updateRoomMemberLocationInputSchema,
  type Room,
} from "@rendez/schema"
import type { AppEnv } from "../app"
import { ApiError } from "../lib/errors"
import { logger } from "../lib/logger"
import { prisma } from "../lib/prisma"
import { toApiProposalField } from "../lib/enums"
import { publishRoom, roomVersion, subscribeRoom } from "../lib/room-events"
import {
  addRoomCandidate,
  castRoomVote,
  finalizeRoomVoting,
  quickPickRoomWinner,
  quickVoteRoomPlace,
  removeRoomCandidate,
  startRoomVoting,
} from "../lib/room-voting"
import { getRoomRecommendations } from "../lib/room-recommendations"
import { resolveRoomActor, tryResolveRoomActor } from "../lib/room-actor"
import {
  clearActiveRoomCookie,
  clearRoomTokenCookie,
  readActiveRoomCookie,
  readRoomToken,
  setActiveRoomCookie,
  setRoomTokenCookie,
} from "../lib/room-token"
import { hashRoomToken } from "../lib/room-token"
import { rateLimit } from "../lib/rate-limit"
import { createRoomEventNotification } from "../lib/notifications"
import {
  addProposal,
  applyProposalToFilter,
  createEmptyFilter,
  createRoom,
  describeProposal,
  findRoomByCode,
  joinRoom,
  listRoomsForUser,
  normalizeProposalValue,
  parseRoomFilter,
  serializeRoomFilter,
  toRoomDtoAsync,
  updateRoomFilter,
  type RoomWithRelations,
} from "../lib/rooms"
import { ROOM_INCLUDE } from "../lib/rooms/dto"
import { clearRoomMemberLocation, setRoomMemberLocation } from "../lib/room-location"
import { getViewer, requireAuth } from "../lib/session"
import { requireUuid } from "../lib/cursor"

const CODE_RE = /^[0-9A-HJKMNP-TV-Z]{6}$/

const SSE_HEARTBEAT_MS = 15_000

const READ_RATE_LIMIT = {
  scope: "rooms-read",
  limit: 120,
  windowSeconds: 60,
  byUser: true,
} as const
const JOIN_RATE_LIMIT = { scope: "rooms-join", limit: 20, windowSeconds: 60 } as const
const EVENTS_RATE_LIMIT = {
  scope: "rooms-events",
  limit: 30,
  windowSeconds: 60,
  byUser: true,
} as const
const MUTATION_RATE_LIMIT = rateLimit({
  scope: "rooms-mutate",
  limit: 120,
  windowSeconds: 60,
  byUser: true,
})
const CREATE_RATE_LIMIT = rateLimit({
  scope: "rooms-create",
  limit: 20,
  windowSeconds: 3600,
  byUser: true,
})

function requireCode(raw: string | undefined): string {
  const code = (raw ?? "").toUpperCase()
  if (!CODE_RE.test(code)) throw new ApiError(404, "Không tìm thấy phòng")
  return code
}

async function loadRoom(code: string): Promise<RoomWithRelations> {
  const room = await findRoomByCode(code)
  if (!room) throw new ApiError(404, "Không tìm thấy phòng")
  return room
}

async function roomDtoFor(c: Context<AppEnv>, room: RoomWithRelations): Promise<Room> {
  const viewer = await getViewer(c)
  const actor = tryResolveRoomActor(c, room, viewer)
  return toRoomDtoAsync(room, viewer?.id ?? null, actor?.memberId ?? null)
}

async function findActiveRoomFor(
  c: Context<AppEnv>,
  viewerId: string | null,
): Promise<RoomWithRelations | null> {
  const active = readActiveRoomCookie(c)
  if (active) {
    const room = await findRoomByCode(active.code)
    if (room) {
      const hash = hashRoomToken(active.token)
      const member = room.members.find((item) => item.tokenHash === hash)
      if (member) return room
    }
  }
  if (!viewerId) return null
  const row = await prisma.roomMember.findFirst({
    where: { userId: viewerId },
    orderBy: { joinedAt: "desc" },
    select: { room: { include: ROOM_INCLUDE } },
  })
  return row?.room ?? null
}

async function assertNotInAnotherRoom(
  c: Context<AppEnv>,
  targetCode: string,
  viewerId: string | null,
): Promise<void> {
  const active = await findActiveRoomFor(c, viewerId)
  if (!active || active.code === targetCode) return
  throw new ApiError(
    409,
    `Bạn đang ở phòng ${active.code}. Rời phòng đó trước khi tạo hoặc vào phòng khác.`,
    "ALREADY_IN_ROOM",
  )
}

async function streamRoomEvents(stream: SSEStreamingApi, code: string): Promise<void> {
  let unsubscribe = () => {}
  const closed = new Promise<void>((resolve) => {
    unsubscribe = subscribeRoom(code, (event) => {
      void stream.writeSSE({ event: "room-updated", data: JSON.stringify(event) }).catch((err) => {
        logger.debug({ err, code }, "SSE room-updated write thất bại")
      })
    })
    stream.onAbort(() => {
      unsubscribe()
      resolve()
    })
  })

  await stream.writeSSE({
    event: "room-updated",
    data: JSON.stringify({ version: roomVersion(code) }),
  })

  const heartbeat = setInterval(() => {
    void stream.writeSSE({ event: "ping", data: "{}" }).catch((err) => {
      logger.debug({ err, code }, "SSE room ping thất bại")
    })
  }, SSE_HEARTBEAT_MS)

  await closed
  clearInterval(heartbeat)
}

export function createRoomsRouter() {
  const router = new Hono<AppEnv>()

  router.get("/rooms/mine", requireAuth, async (c) => {
    const items = await listRoomsForUser(c.get("userId"))
    return c.json({ items })
  })

  router.post("/rooms", requireAuth, CREATE_RATE_LIMIT, async (c) => {
    const raw = await c.req.json<unknown>().catch(() => ({}))
    const parsed = createRoomInputSchema.safeParse(raw ?? {})
    if (!parsed.success) {
      throw new ApiError(400, parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ")
    }

    const viewer = await getViewer(c)
    if (!viewer) throw new ApiError(401, "Chưa đăng nhập")

    await assertNotInAnotherRoom(c, "", viewer.id)

    const { room, guestToken } = await createRoom(c.get("userId"), parsed.data.name, viewer.name)

    setRoomTokenCookie(c, room.code, guestToken)
    setActiveRoomCookie(c, room.code, guestToken)
    const dto = await toRoomDtoAsync(room, viewer.id, null)
    return c.json({ ...dto, guestToken }, 201)
  })

  router.get("/rooms/active", rateLimit(READ_RATE_LIMIT), async (c) => {
    const viewer = await getViewer(c)
    const room = await findActiveRoomFor(c, viewer?.id ?? null)
    if (!room) return c.json({ room: null })
    return c.json({ room: await roomDtoFor(c, room) })
  })

  router.get("/rooms/:code", rateLimit(READ_RATE_LIMIT), async (c) => {
    const code = requireCode(c.req.param("code"))
    const room = await loadRoom(code)
    const viewer = await getViewer(c)
    const actor = tryResolveRoomActor(c, room, viewer)
    if (actor) {
      return c.json(await toRoomDtoAsync(room, viewer?.id ?? null, actor.memberId))
    }
    return c.json({
      id: room.id,
      code: room.code,
      name: room.name,
      phase: room.phase,
      votingMode: room.votingMode,
      votingDeadlineAt: null,
      winnerPlaceId: null,
      lockedAt: null,
      members: [],
      proposals: [],
      candidates: [],
      voteSummaries: [],
      votingProgress: {
        votedMemberIds: [],
        totalActiveMembers: room.members.length,
        matchedCandidateIds: [],
      },
      filter: createEmptyFilter(),
      createdAt: room.createdAt.toISOString(),
      memberCount: room.members.length,
    })
  })

  router.post("/rooms/:code/join", rateLimit(JOIN_RATE_LIMIT), async (c) => {
    const code = requireCode(c.req.param("code"))
    const room = await loadRoom(code)

    const raw = await c.req.json<unknown>().catch(() => null)
    const parsed = joinRoomInputSchema.safeParse(raw)
    if (!parsed.success) {
      throw new ApiError(400, parsed.error.issues[0]?.message ?? "Tên hiển thị không hợp lệ")
    }

    const viewer = await getViewer(c)
    await assertNotInAnotherRoom(c, code, viewer?.id ?? null)
    const result = await joinRoom(
      room,
      parsed.data.displayName,
      readRoomToken(c, code),
      viewer?.id ?? null,
    )
    if (result.guestToken) {
      setRoomTokenCookie(c, code, result.guestToken)
      setActiveRoomCookie(c, code, result.guestToken)
    }

    const dto = await toRoomDtoAsync(result.room, viewer?.id ?? null, result.memberId)
    if (result.joined) publishRoom(code)
    return c.json({
      room: dto,
      memberId: result.memberId,
      joined: result.joined,
      ...(result.guestToken ? { guestToken: result.guestToken } : {}),
    })
  })

  router.post("/rooms/:code/proposals", MUTATION_RATE_LIMIT, async (c) => {
    const code = requireCode(c.req.param("code"))
    const room = await loadRoom(code)
    const actor = await resolveRoomActor(c, room)

    const raw = await c.req.json<unknown>().catch(() => null)
    const parsed = createProposalInputSchema.safeParse(raw)
    if (!parsed.success) {
      throw new ApiError(400, parsed.error.issues[0]?.message ?? "Đề xuất không hợp lệ")
    }

    const value = normalizeProposalValue(parsed.data.field, parsed.data.value)
    if (value === null) {
      throw new ApiError(400, "Giá trị đề xuất không hợp lệ")
    }

    const updated = await addProposal(room, {
      ...parsed.data,
      memberId: actor.memberId,
      value,
    })
    publishRoom(code)
    return c.json(await roomDtoFor(c, updated), 201)
  })

  router.post("/rooms/:code/filter", MUTATION_RATE_LIMIT, async (c) => {
    const code = requireCode(c.req.param("code"))
    const room = await loadRoom(code)
    await resolveRoomActor(c, room)

    const raw = await c.req.json<unknown>().catch(() => null)
    const parsed = updateRoomFilterInputSchema.safeParse(raw)
    if (!parsed.success) {
      throw new ApiError(
        400,
        parsed.error.issues[0]?.message ?? "Yêu cầu cập nhật bộ lọc không hợp lệ",
      )
    }

    const updated = await updateRoomFilter(room.id, code, parsed.data)
    publishRoom(code)
    return c.json(await roomDtoFor(c, updated))
  })

  router.post("/rooms/:code/proposals/:proposalId/apply", MUTATION_RATE_LIMIT, async (c) => {
    const code = requireCode(c.req.param("code"))
    const proposalId = c.req.param("proposalId") ?? ""
    requireUuid(proposalId, "Không tìm thấy đề xuất")

    const room = await loadRoom(code)
    const actor = await resolveRoomActor(c, room)
    const proposal = room.proposals.find((item) => item.id === proposalId)
    if (!proposal) throw new ApiError(404, "Không tìm thấy đề xuất")
    if (proposal.memberId !== actor.memberId && !actor.isOwner) {
      throw new ApiError(403, "Chỉ tác giả đề xuất hoặc chủ phòng mới được áp dụng")
    }

    const applied = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM rooms WHERE id = ${room.id}::uuid FOR UPDATE
      `
      const result = await tx.roomProposal.updateMany({
        where: { id: proposalId, roomId: room.id, status: "open" },
        data: { status: "applied", appliedBy: actor.memberId, appliedAt: new Date() },
      })
      if (result.count === 0) return false

      const current = await tx.room.findUniqueOrThrow({ where: { id: room.id } })
      const filter = applyProposalToFilter(parseRoomFilter(current.filter), {
        kind: proposal.kind,
        field: toApiProposalField(proposal.field),
        value: proposal.value,
      })
      await tx.room.update({
        where: { id: room.id },
        data: { filter: serializeRoomFilter(filter), version: { increment: 1 } },
      })
      return true
    })

    if (!applied) throw new ApiError(409, "Đề xuất đã được áp dụng hoặc đã bị bỏ")

    const updated = await loadRoom(code)
    publishRoom(code)
    return c.json({
      room: await roomDtoFor(c, updated),
      summary: describeProposal({
        kind: proposal.kind,
        field: toApiProposalField(proposal.field),
        value: proposal.value,
      }),
    })
  })

  router.post("/rooms/:code/proposals/:proposalId/dismiss", MUTATION_RATE_LIMIT, async (c) => {
    const code = requireCode(c.req.param("code"))
    const proposalId = c.req.param("proposalId") ?? ""
    requireUuid(proposalId, "Không tìm thấy đề xuất")

    const room = await loadRoom(code)
    const actor = await resolveRoomActor(c, room)
    const proposal = room.proposals.find((item) => item.id === proposalId)
    if (!proposal) throw new ApiError(404, "Không tìm thấy đề xuất")
    if (proposal.memberId !== actor.memberId && !actor.isOwner) {
      throw new ApiError(403, "Chỉ tác giả đề xuất hoặc chủ phòng mới được bỏ qua")
    }

    const result = await prisma.roomProposal.updateMany({
      where: { id: proposalId, roomId: room.id, status: "open" },
      data: { status: "dismissed" },
    })
    if (result.count === 0) throw new ApiError(409, "Đề xuất đã được áp dụng hoặc đã bị bỏ")

    const updated = await loadRoom(code)
    publishRoom(code)
    return c.json(await roomDtoFor(c, updated))
  })

  router.delete("/rooms/:code/members/:memberId", MUTATION_RATE_LIMIT, async (c) => {
    const code = requireCode(c.req.param("code"))
    const room = await loadRoom(code)
    const actor = await resolveRoomActor(c, room)

    const targetId = c.req.param("memberId")
    requireUuid(targetId, "Bạn không ở trong phòng này", 403)
    const target = room.members.find((item) => item.id === targetId)
    if (!target) throw new ApiError(403, "Bạn không ở trong phòng này")

    if (actor.memberId !== target.id && !actor.isOwner) {
      throw new ApiError(403, "Chỉ chủ phòng mới được cho người khác rời phòng")
    }

    const deletedRoom = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM rooms WHERE id = ${room.id}::uuid FOR UPDATE
      `
      await tx.roomMember.deleteMany({ where: { id: target.id, roomId: room.id } })
      if (target.userId !== null && target.userId === room.ownerId) {
        const nextOwner = await tx.roomMember.findFirst({
          where: { roomId: room.id, userId: { not: null } },
          orderBy: { joinedAt: "asc" },
          select: { userId: true },
        })
        if (nextOwner?.userId) {
          await tx.room.update({
            where: { id: room.id },
            data: { ownerId: nextOwner.userId, version: { increment: 1 } },
          })
          return false
        }
        await tx.room.delete({ where: { id: room.id } })
        return true
      }
      await tx.room.update({
        where: { id: room.id },
        data: { version: { increment: 1 } },
      })
      return false
    })
    if (actor.memberId === target.id) {
      clearRoomTokenCookie(c, code)
      if (readActiveRoomCookie(c)?.code === code) {
        clearActiveRoomCookie(c)
      }
    }
    await clearRoomMemberLocation(code, target.id)
    if (deletedRoom) {
      return c.body(null, 204)
    }

    const updated = await loadRoom(code)
    publishRoom(code)
    const viewer = await getViewer(c)
    return c.json(await toRoomDtoAsync(updated, viewer?.id ?? null, null))
  })

  router.patch("/rooms/:code/me/location", MUTATION_RATE_LIMIT, async (c) => {
    const code = requireCode(c.req.param("code"))
    const room = await loadRoom(code)
    const actor = await resolveRoomActor(c, room)

    const raw = await c.req.json<unknown>().catch(() => null)
    const parsed = updateRoomMemberLocationInputSchema.safeParse(raw)
    if (!parsed.success) {
      throw new ApiError(400, parsed.error.issues[0]?.message ?? "Tọa độ vị trí không hợp lệ")
    }

    if (parsed.data.lat === null || parsed.data.lng === null) {
      await clearRoomMemberLocation(code, actor.memberId)
    } else {
      await setRoomMemberLocation(code, actor.memberId, {
        lat: parsed.data.lat,
        lng: parsed.data.lng,
        locationLabel: parsed.data.locationLabel ?? null,
      })
    }

    const updated = await findRoomByCode(code)
    if (!updated) throw new ApiError(404, "Không tìm thấy phòng")
    publishRoom(code)
    const viewer = await getViewer(c)
    return c.json(await toRoomDtoAsync(updated, viewer?.id ?? null, actor.memberId))
  })

  router.delete("/rooms/:code/proposals/:proposalId", MUTATION_RATE_LIMIT, async (c) => {
    const code = requireCode(c.req.param("code"))
    const room = await loadRoom(code)
    const actor = await resolveRoomActor(c, room)
    const proposalId = c.req.param("proposalId")
    requireUuid(proposalId, "Tiêu chí không hợp lệ", 404)

    const proposal = await prisma.roomProposal.findFirst({
      where: { id: proposalId, roomId: room.id },
      select: { id: true, memberId: true },
    })
    if (!proposal) throw new ApiError(404, "Không tìm thấy tiêu chí")
    const viewer = await getViewer(c)
    if (proposal.memberId !== actor.memberId && room.ownerId !== (viewer?.id ?? null)) {
      throw new ApiError(403, "Chỉ người tạo hoặc chủ phòng mới được xóa tiêu chí này")
    }

    await prisma.roomProposal.delete({ where: { id: proposal.id } })
    const updated = await findRoomByCode(code)
    if (!updated) throw new ApiError(404, "Không tìm thấy phòng")
    publishRoom(code)
    return c.json(await toRoomDtoAsync(updated, viewer?.id ?? null, actor.memberId))
  })

  router.post("/rooms/:code/candidates", MUTATION_RATE_LIMIT, async (c) => {
    const code = requireCode(c.req.param("code"))
    const room = await loadRoom(code)
    const actor = await resolveRoomActor(c, room)

    const raw = await c.req.json<unknown>().catch(() => null)
    const parsed = addRoomCandidateInputSchema.safeParse(raw)
    if (!parsed.success) {
      throw new ApiError(400, parsed.error.issues[0]?.message ?? "Dữ liệu ứng viên không hợp lệ")
    }

    const updated = await addRoomCandidate(code, actor.memberId, parsed.data.placeId)
    if (!updated) throw new ApiError(404, "Không tìm thấy phòng")
    const viewer = await getViewer(c)
    return c.json(await toRoomDtoAsync(updated, viewer?.id ?? null, actor.memberId), 201)
  })

  router.delete("/rooms/:code/candidates/:candidateId", MUTATION_RATE_LIMIT, async (c) => {
    const code = requireCode(c.req.param("code"))
    const room = await loadRoom(code)
    const actor = await resolveRoomActor(c, room)

    const candidateId = c.req.param("candidateId")
    requireUuid(candidateId, "Ứng viên không hợp lệ", 404)

    const updated = await removeRoomCandidate(code, candidateId, actor)
    if (!updated) throw new ApiError(404, "Không tìm thấy phòng")
    const viewer = await getViewer(c)
    return c.json(await toRoomDtoAsync(updated, viewer?.id ?? null, actor.memberId))
  })

  router.post("/rooms/:code/voting/start", requireAuth, MUTATION_RATE_LIMIT, async (c) => {
    const code = requireCode(c.req.param("code"))
    const raw = await c.req.json<unknown>().catch(() => null)
    const parsed = startRoomVotingInputSchema.safeParse(raw)
    if (!parsed.success) {
      throw new ApiError(400, parsed.error.issues[0]?.message ?? "Cấu hình bình chọn không hợp lệ")
    }

    const userId = c.get("userId")
    const updated = await startRoomVoting(
      code,
      userId,
      parsed.data.votingMode,
      parsed.data.votingDeadlineAt,
    )
    if (!updated) throw new ApiError(404, "Không tìm thấy phòng")
    const memberUserIds = updated.members
      .map((m) => m.userId)
      .filter((id): id is string => id !== null && id !== userId)
    for (const memberUserId of memberUserIds) {
      void createRoomEventNotification({
        userId: memberUserId,
        roomCode: updated.code,
        roomName: updated.name,
        eventType: "voting_started",
      }).catch((err) =>
        logger.warn({ err, roomCode: updated.code, memberUserId }, "Tạo thông báo phòng thất bại"),
      )
    }
    const viewer = await getViewer(c)
    const actor = tryResolveRoomActor(c, updated, viewer)
    return c.json(await toRoomDtoAsync(updated, userId, actor?.memberId ?? null))
  })

  router.post("/rooms/:code/votes", MUTATION_RATE_LIMIT, async (c) => {
    const code = requireCode(c.req.param("code"))
    const room = await loadRoom(code)
    const actor = await resolveRoomActor(c, room)

    const raw = await c.req.json<unknown>().catch(() => null)
    const parsed = castRoomVoteInputSchema.safeParse(raw)
    if (!parsed.success) {
      throw new ApiError(400, parsed.error.issues[0]?.message ?? "Phiếu bầu không hợp lệ")
    }

    const updated = await castRoomVote(code, actor.memberId, parsed.data)
    if (!updated) throw new ApiError(404, "Không tìm thấy phòng")
    const viewer = await getViewer(c)
    return c.json(await toRoomDtoAsync(updated, viewer?.id ?? null, actor.memberId))
  })

  router.post("/rooms/:code/voting/finalize", requireAuth, MUTATION_RATE_LIMIT, async (c) => {
    const code = requireCode(c.req.param("code"))
    const raw = await c.req.json<unknown>().catch(() => ({}))
    const parsed = finalizeRoomVotingInputSchema.safeParse(raw ?? {})
    if (!parsed.success) {
      throw new ApiError(400, parsed.error.issues[0]?.message ?? "Dữ liệu chốt quán không hợp lệ")
    }

    const userId = c.get("userId")
    const updated = await finalizeRoomVoting(code, userId, parsed.data.winnerPlaceId)
    if (!updated) throw new ApiError(404, "Không tìm thấy phòng")
    const memberUserIds = updated.members
      .map((m) => m.userId)
      .filter((id): id is string => id !== null && id !== userId)
    for (const memberUserId of memberUserIds) {
      void createRoomEventNotification({
        userId: memberUserId,
        roomCode: updated.code,
        roomName: updated.name,
        eventType: "room_finalized",
      }).catch((err) =>
        logger.warn({ err, roomCode: updated.code, memberUserId }, "Tạo thông báo phòng thất bại"),
      )
    }
    const viewer = await getViewer(c)
    const actor = tryResolveRoomActor(c, updated, viewer)
    return c.json(await toRoomDtoAsync(updated, userId, actor?.memberId ?? null))
  })

  router.get("/rooms/:code/recommendations", rateLimit(READ_RATE_LIMIT), async (c) => {
    const code = requireCode(c.req.param("code"))
    const room = await loadRoom(code)
    const actor = await resolveRoomActor(c, room)
    const viewer = await getViewer(c)
    const result = await getRoomRecommendations(room, viewer?.id ?? null, actor.memberId)
    return c.json(result)
  })

  router.post("/rooms/:code/quick-vote", MUTATION_RATE_LIMIT, async (c) => {
    const code = requireCode(c.req.param("code"))
    const room = await loadRoom(code)
    const actor = await resolveRoomActor(c, room)
    const raw = await c.req.json<unknown>().catch(() => null)
    const parsed = quickVoteRoomInputSchema.safeParse(raw)
    if (!parsed.success) {
      throw new ApiError(400, parsed.error.issues[0]?.message ?? "Thiếu placeId")
    }
    const updated = await quickVoteRoomPlace(code, actor.memberId, parsed.data.placeId)
    if (!updated) throw new ApiError(404, "Không tìm thấy phòng")
    const viewer = await getViewer(c)
    return c.json(await toRoomDtoAsync(updated, viewer?.id ?? null, actor.memberId))
  })

  router.post("/rooms/:code/quick-pick", requireAuth, MUTATION_RATE_LIMIT, async (c) => {
    const code = requireCode(c.req.param("code"))
    const raw = await c.req.json<unknown>().catch(() => ({}))
    const parsed = quickPickRoomInputSchema.safeParse(raw ?? {})
    if (!parsed.success) {
      throw new ApiError(400, parsed.error.issues[0]?.message ?? "Dữ liệu chốt quán không hợp lệ")
    }
    const userId = c.get("userId")
    const updated = await quickPickRoomWinner(code, userId, {
      placeId: parsed.data.placeId,
      reopen: parsed.data.reopen === true,
    })
    if (!updated) throw new ApiError(404, "Không tìm thấy phòng")
    const viewer = await getViewer(c)
    const actor = tryResolveRoomActor(c, updated, viewer)
    return c.json(await toRoomDtoAsync(updated, userId, actor?.memberId ?? null))
  })

  router.get("/rooms/:code/events", rateLimit(EVENTS_RATE_LIMIT), async (c) => {
    const code = requireCode(c.req.param("code"))
    const room = await loadRoom(code)

    await resolveRoomActor(c, room)

    return streamSSE(c, (stream) => streamRoomEvents(stream, code))
  })

  return router
}
