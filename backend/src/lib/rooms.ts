import { randomInt } from "node:crypto"
import { prisma } from "./prisma"
import {
  applyProposalToFilter,
  normalizeProposalValue,
  removeFilterConstraint,
  toggleFilterConstraint,
} from "./rooms/filter-ops"
import {
  ROOM_INCLUDE,
  createEmptyFilter,
  parseRoomFilter,
  serializeRoomFilter,
  toRoomDto,
  toRoomDtoAsync,
  type RoomWithRelations,
} from "./rooms/dto"
import { ApiError, isUniqueViolation } from "./errors"
import { ROOM_TOKEN_TTL_SECONDS, hashRoomToken, issueRoomToken } from "./room-token"
import { toPrismaProposalField } from "./enums"
import type { RoomFilter, RoomProposalField, UpdateRoomFilterInput } from "@rendez/schema"

const CODE_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"
const CODE_LENGTH = 6
const CODE_SPACE = CODE_ALPHABET.length ** CODE_LENGTH
const DEFAULT_ROOM_NAME = "Phòng lọc nhóm"

type RoomTransaction = Parameters<Parameters<typeof prisma.$transaction>[0]>[0]

export async function lockRoomRow(tx: RoomTransaction, roomId: string): Promise<void> {
  await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM rooms WHERE id = ${roomId}::uuid FOR UPDATE
  `
}

export async function applyRoomProposal(
  roomId: string,
  proposalId: string,
  actorMemberId: string,
  proposal: { kind: "include" | "exclude"; field: RoomProposalField; value: string },
): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    await lockRoomRow(tx, roomId)
    const result = await tx.roomProposal.updateMany({
      where: { id: proposalId, roomId, status: "open" },
      data: { status: "applied", appliedBy: actorMemberId, appliedAt: new Date() },
    })
    if (result.count === 0) return false
    const current = await tx.room.findUniqueOrThrow({ where: { id: roomId } })
    const filter = applyProposalToFilter(parseRoomFilter(current.filter), {
      kind: proposal.kind,
      field: proposal.field,
      value: proposal.value,
    })
    await tx.room.update({
      where: { id: roomId },
      data: { filter: serializeRoomFilter(filter), version: { increment: 1 } },
    })
    return true
  })
}

export function generateRoomCode(): string {
  let value = randomInt(0, CODE_SPACE)
  let code = ""
  for (let i = 0; i < CODE_LENGTH; i++) {
    code = CODE_ALPHABET[value % CODE_ALPHABET.length] + code
    value = Math.floor(value / CODE_ALPHABET.length)
  }
  return code
}

export { createEmptyFilter, parseRoomFilter, serializeRoomFilter, toRoomDto, toRoomDtoAsync }

export async function createRoom(
  ownerId: string,
  name: string | undefined,
  displayName: string,
): Promise<{ room: RoomWithRelations; guestToken: string }> {
  const guestToken = issueRoomToken()
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = generateRoomCode()
    try {
      const room = await prisma.room.create({
        data: {
          code,
          name: name?.trim() || DEFAULT_ROOM_NAME,
          ownerId,
          filter: serializeRoomFilter(createEmptyFilter()),
          members: {
            create: {
              userId: ownerId,
              displayName,
              isGuest: false,
              tokenHash: hashRoomToken(guestToken),
            },
          },
        },
        include: ROOM_INCLUDE,
      })
      return { room, guestToken }
    } catch (error) {
      if (isUniqueViolation(error)) {
        const existingMembership = await prisma.roomMember.findFirst({
          where: { userId: ownerId },
          select: { id: true },
        })
        if (existingMembership) {
          throw new ApiError(
            409,
            "Bạn đang ở một phòng khác. Rời phòng đó trước khi tạo phòng mới.",
            "ALREADY_IN_ROOM",
          )
        }
        continue
      }
      throw error
    }
  }
  throw new Error("Không sinh được mã phòng không trùng sau 5 lần")
}

export async function findRoomByCode(code: string): Promise<RoomWithRelations | null> {
  const room = await prisma.room.findUnique({ where: { code }, include: ROOM_INCLUDE })
  if (!room) return null

  const cutoff = new Date(Date.now() - ROOM_TOKEN_TTL_SECONDS * 1000)
  const staleIds = room.members
    .filter((member) => member.tokenHash !== null && member.lastSeenAt < cutoff)
    .map((member) => member.id)
  if (staleIds.length > 0) {
    await prisma.roomMember.updateMany({
      where: { id: { in: staleIds } },
      data: { tokenHash: null },
    })
    return prisma.room.findUnique({ where: { code }, include: ROOM_INCLUDE }) ?? room
  }
  return room
}

export async function touchMemberSeen(memberId: string): Promise<void> {
  await prisma.roomMember.updateMany({
    where: { id: memberId },
    data: { lastSeenAt: new Date() },
  })
}

export async function joinRoom(
  room: RoomWithRelations,
  displayName: string,
  presentedToken?: string,
  viewerId?: string | null,
): Promise<{ room: RoomWithRelations; memberId: string; joined: boolean; guestToken?: string }> {
  const name = displayName.trim()

  if (viewerId) {
    const existingByUser = room.members.find((member) => member.userId === viewerId)
    if (existingByUser) {
      await touchMemberSeen(existingByUser.id)
      return { room, memberId: existingByUser.id, joined: false }
    }
  }

  if (presentedToken) {
    const hash = hashRoomToken(presentedToken)
    const known = room.members.find((member) => member.tokenHash === hash)
    if (known) return { room, memberId: known.id, joined: false }
  }

  const duplicate = room.members.some(
    (member) => member.displayName.toLowerCase() === name.toLowerCase(),
  )
  if (duplicate) throw new ApiError(409, "Tên này đã có người dùng trong phòng")

  const guestToken = issueRoomToken()
  try {
    const member = await prisma.roomMember.create({
      data: {
        roomId: room.id,
        ...(viewerId ? { userId: viewerId } : {}),
        displayName: name,
        isGuest: !viewerId,
        tokenHash: hashRoomToken(guestToken),
      },
      select: { id: true },
    })
    const updated = await findRoomByCode(room.code)
    if (!updated) throw new Error("Phòng biến mất sau khi thêm thành viên")
    return { room: updated, memberId: member.id, joined: true, guestToken }
  } catch (error) {
    if (isUniqueViolation(error)) {
      if (viewerId) {
        const membership = await prisma.roomMember.findFirst({
          where: { userId: viewerId },
          select: { room: { select: { code: true } } },
        })
        if (membership) {
          if (membership.room.code === room.code) {
            const refreshed = await findRoomByCode(room.code)
            const member = refreshed?.members.find((item) => item.userId === viewerId)
            if (refreshed && member) {
              return { room: refreshed, memberId: member.id, joined: false }
            }
          }
          throw new ApiError(
            409,
            `Bạn đang ở phòng ${membership.room.code}. Rời phòng đó trước khi tạo hoặc vào phòng khác.`,
            "ALREADY_IN_ROOM",
          )
        }
      }
      const existing = room.members.find(
        (member) => member.displayName.toLowerCase() === name.toLowerCase(),
      )
      if (existing) return { room, memberId: existing.id, joined: false }
      throw new ApiError(409, "Tên này đã có người dùng trong phòng")
    }
    throw error
  }
}

export async function listRoomsForUser(userId: string) {
  const rows = await prisma.room.findMany({
    where: {
      OR: [{ ownerId: userId }, { members: { some: { userId } } }],
    },
    orderBy: { createdAt: "desc" },
    take: 20,
    select: {
      id: true,
      code: true,
      name: true,
      phase: true,
      winnerPlaceId: true,
      createdAt: true,
      _count: {
        select: {
          members: true,
          candidates: true,
        },
      },
    },
  })
  return rows.map((r) => ({
    id: r.id,
    code: r.code,
    name: r.name,
    phase: r.phase,
    memberCount: r._count.members,
    candidateCount: r._count.candidates,
    winnerPlaceId: r.winnerPlaceId ?? null,
    createdAt: r.createdAt.toISOString(),
  }))
}

export async function addProposal(
  room: RoomWithRelations,
  input: {
    memberId: string
    kind: "include" | "exclude"
    field: RoomProposalField
    value: string
    autoApply?: boolean
  },
): Promise<RoomWithRelations> {
  if (input.field === "priceMax" && input.kind === "include") {
    await prisma.roomProposal.deleteMany({
      where: {
        roomId: room.id,
        memberId: input.memberId,
        field: "price_max",
        kind: "include",
      },
    })
  }
  if (input.autoApply) {
    await prisma.$transaction(async (tx) => {
      await tx.roomProposal.create({
        data: {
          roomId: room.id,
          memberId: input.memberId,
          kind: input.kind,
          field: toPrismaProposalField(input.field),
          value: input.value.trim(),
          status: "applied",
          appliedBy: input.memberId,
          appliedAt: new Date(),
        },
      })
      await lockRoomRow(tx, room.id)
      const [current] = await tx.$queryRaw<{ filter: unknown; version: number }[]>`
        SELECT filter, version FROM rooms WHERE id = ${room.id}::uuid
      `
      if (!current) throw new Error("Phòng không tồn tại")
      const nextFilter = applyProposalToFilter(parseRoomFilter(current.filter), {
        kind: input.kind,
        field: input.field,
        value: input.value.trim(),
      })
      await tx.room.update({
        where: { id: room.id, version: current.version },
        data: {
          filter: serializeRoomFilter(nextFilter),
          version: { increment: 1 },
        },
      })
    })
  } else {
    await prisma.roomProposal.create({
      data: {
        roomId: room.id,
        memberId: input.memberId,
        kind: input.kind,
        field: toPrismaProposalField(input.field),
        value: input.value.trim(),
      },
    })
  }
  const updated = await findRoomByCode(room.code)
  if (!updated) throw new Error("Phòng biến mất sau khi thêm đề xuất")
  return updated
}

export async function updateRoomFilter(
  roomId: string,
  code: string,
  input: UpdateRoomFilterInput,
): Promise<RoomWithRelations> {
  await prisma.$transaction(async (tx) => {
    let nextFilter: RoomFilter
    if (input.action === "reset") {
      nextFilter = createEmptyFilter()
    } else if (input.action === "replace") {
      let built = createEmptyFilter()
      for (const item of input.items) {
        const normalized = normalizeProposalValue(item.field, item.value)
        if (normalized === null) {
          throw new ApiError(400, "Giá trị bộ lọc không hợp lệ")
        }
        built = applyProposalToFilter(built, {
          kind: item.kind,
          field: item.field,
          value: normalized,
        })
      }
      nextFilter = built
    } else {
      const normalized = normalizeProposalValue(input.field, input.value)
      if (normalized === null) {
        throw new ApiError(400, "Giá trị bộ lọc không hợp lệ")
      }
      const current = await tx.room.findUniqueOrThrow({ where: { id: roomId } })
      const parsedFilter = parseRoomFilter(current.filter)
      const target = { kind: input.kind, field: input.field, value: normalized }
      nextFilter =
        input.action === "remove"
          ? removeFilterConstraint(parsedFilter, target)
          : toggleFilterConstraint(parsedFilter, target)
    }

    await tx.room.update({
      where: { id: roomId },
      data: { filter: serializeRoomFilter(nextFilter), version: { increment: 1 } },
    })
  })

  const updated = await findRoomByCode(code)
  if (!updated) throw new Error("Phòng biến mất sau khi cập nhật bộ lọc")
  return updated
}

export {
  applyProposalToFilter,
  describeProposal,
  normalizeProposalValue,
  removeFilterConstraint,
  toggleFilterConstraint,
} from "./rooms/filter-ops"
export type { RoomWithRelations }
