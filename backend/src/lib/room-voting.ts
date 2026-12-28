import { randomInt } from "node:crypto"
import { InstantRunoff } from "votes"
import { prisma } from "./prisma"
import { ApiError } from "./errors"
import { findRoomByCode } from "./rooms"
import { publishRoom } from "./room-events"
import type { CastRoomVoteInput, RoomVotingMode } from "@rendez/schema"

const MAX_ROOM_CANDIDATES = 50

export interface RankedBallot {
  memberId: string

  choices: string[]
}

export function computeInstantRunoffWinner(
  candidateIds: string[],
  ballots: RankedBallot[],
): string | null {
  if (candidateIds.length === 0) return null
  if (ballots.length === 0) return candidateIds[0] ?? null

  const candidateSet = new Set(candidateIds)
  const validBallots = ballots
    .map((ballot) => ballot.choices.filter((cid) => candidateSet.has(cid)))
    .filter((choices) => choices.length > 0)
    .map((choices) => ({
      ranking: choices.map((cid) => [cid]),
      weight: 1,
    }))

  if (validBallots.length === 0) return candidateIds[0] ?? null

  const election = new InstantRunoff({
    candidates: candidateIds,
    ballots: validBallots,
  })
  const ranking = election.ranking()
  const topTier = ranking[0]
  if (!topTier || topTier.length === 0) return candidateIds[0] ?? null

  const topSet = new Set(topTier)
  return candidateIds.find((id) => topSet.has(id)) ?? topTier[0] ?? null
}

async function lockRoom(
  tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0],
  roomId: string,
) {
  await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM rooms WHERE id = ${roomId}::uuid FOR UPDATE
  `
}

export async function addRoomCandidate(code: string, memberId: string, placeId: string) {
  const room = await prisma.room.findUnique({ where: { code }, select: { id: true } })
  if (!room) throw new ApiError(404, "Không tìm thấy phòng")

  const place = await prisma.place.findFirst({
    where: { id: placeId, publishedAt: { not: null }, deletedAt: null, status: { not: "closed" } },
    select: { id: true },
  })
  if (!place) throw new ApiError(404, "Không tìm thấy địa điểm")

  await prisma.$transaction(async (tx) => {
    await lockRoom(tx, room.id)
    const current = await tx.room.findUniqueOrThrow({
      where: { id: room.id },
      select: { phase: true },
    })
    if (current.phase === "locked") {
      throw new ApiError(409, "Phòng đã chốt, không thể thêm ứng viên")
    }

    const alreadyAdded = await tx.roomCandidate.findUnique({
      where: { roomId_placeId: { roomId: room.id, placeId } },
      select: { id: true },
    })
    if (alreadyAdded) return

    const count = await tx.roomCandidate.count({ where: { roomId: room.id } })
    if (count >= MAX_ROOM_CANDIDATES) {
      throw new ApiError(400, `Mỗi phòng chỉ chọn tối đa ${MAX_ROOM_CANDIDATES} quán ứng viên`)
    }

    await tx.roomCandidate.create({
      data: { roomId: room.id, placeId, addedByMemberId: memberId },
    })
    await tx.room.update({
      where: { id: room.id },
      data: { version: { increment: 1 } },
    })
  })

  const updated = await findRoomByCode(code)
  if (updated) publishRoom(code)
  return updated
}

export async function removeRoomCandidate(
  code: string,
  candidateId: string,
  actor?: { memberId: string; isOwner: boolean },
) {
  const room = await findRoomByCode(code)
  if (!room) throw new ApiError(404, "Không tìm thấy phòng")
  await prisma.$transaction(async (tx) => {
    await lockRoom(tx, room.id)
    const current = await tx.room.findUniqueOrThrow({
      where: { id: room.id },
      select: { phase: true },
    })
    if (current.phase === "locked") {
      throw new ApiError(409, "Phòng đã chốt, không thể xóa ứng viên")
    }

    const candidate = await tx.roomCandidate.findFirst({
      where: { id: candidateId, roomId: room.id },
      select: { id: true, addedByMemberId: true },
    })
    if (!candidate) throw new ApiError(404, "Không tìm thấy ứng viên")
    if (actor && candidate.addedByMemberId !== actor.memberId && !actor.isOwner) {
      throw new ApiError(403, "Chỉ người đề cử hoặc chủ phòng mới được xóa ứng viên này")
    }

    const deleted = await tx.roomCandidate.deleteMany({
      where: { id: candidateId, roomId: room.id },
    })
    if (deleted.count === 0) throw new ApiError(404, "Không tìm thấy ứng viên")

    await tx.room.update({
      where: { id: room.id },
      data: { version: { increment: 1 } },
      select: { version: true },
    })
  })
  publishRoom(code)
  return findRoomByCode(code)
}

export async function startRoomVoting(
  code: string,
  ownerId: string,
  votingMode: RoomVotingMode,
  _votingDeadlineAt?: string,
) {
  const room = await findRoomByCode(code)
  if (!room) throw new ApiError(404, "Không tìm thấy phòng")
  if (room.ownerId !== ownerId) {
    throw new ApiError(403, "Chỉ chủ phòng mới có thể bắt đầu bình chọn")
  }
  if (room.phase !== "filtering") {
    throw new ApiError(409, "Phòng đã bắt đầu bình chọn hoặc đã chốt")
  }

  const candidates = await prisma.roomCandidate.findMany({
    where: { roomId: room.id },
    orderBy: { createdAt: "asc" },
    select: { id: true, placeId: true },
  })
  const minRequired = votingMode === "random_wheel" ? 1 : 2
  if (candidates.length < minRequired) {
    throw new ApiError(400, `Cần ít nhất ${minRequired} quán ứng viên để bắt đầu`)
  }

  if (votingMode === "random_wheel") {
    const picked = candidates[randomInt(0, candidates.length)]!
    const res = await prisma.room.updateMany({
      where: { id: room.id, version: room.version, phase: "filtering" },
      data: {
        phase: "locked",
        votingMode,
        winnerPlaceId: picked.placeId,
        lockedAt: new Date(),
        version: room.version + 1,
      },
    })
    if (res.count === 0) throw new ApiError(409, "Trạng thái phòng đã thay đổi, thử lại")
    publishRoom(code)
    return findRoomByCode(code)
  }

  const res = await prisma.room.updateMany({
    where: { id: room.id, version: room.version, phase: "filtering" },
    data: {
      phase: "voting",
      votingMode,
      votingDeadlineAt: null,
      version: room.version + 1,
    },
  })
  if (res.count === 0) throw new ApiError(409, "Trạng thái phòng đã thay đổi, thử lại")
  publishRoom(code)
  return findRoomByCode(code)
}

export async function castRoomVote(code: string, memberId: string, input: CastRoomVoteInput) {
  const room = await prisma.room.findUnique({ where: { code }, select: { id: true } })
  if (!room) throw new ApiError(404, "Không tìm thấy phòng")

  await prisma.$transaction(async (tx) => {
    await lockRoom(tx, room.id)
    const current = await tx.room.findUniqueOrThrow({
      where: { id: room.id },
      select: { phase: true, votingMode: true },
    })
    if (current.phase === "locked") {
      throw new ApiError(409, "Phòng đã chốt, không thể bỏ phiếu")
    }
    if (current.phase === "voting" && current.votingMode !== input.mode) {
      throw new ApiError(409, "Chế độ bình chọn của phòng không khớp")
    }

    const candidateIds = new Set(
      (
        await tx.roomCandidate.findMany({
          where: { roomId: room.id },
          select: { id: true },
        })
      ).map((c) => c.id),
    )

    if (input.mode === "swipe_match") {
      if (!candidateIds.has(input.candidateId)) {
        throw new ApiError(404, "Ứng viên không thuộc phòng này")
      }
      await tx.roomVote.upsert({
        where: {
          roomId_candidateId_memberId: {
            roomId: room.id,
            candidateId: input.candidateId,
            memberId,
          },
        },
        create: {
          roomId: room.id,
          candidateId: input.candidateId,
          memberId,
          decision: input.decision,
        },
        update: { decision: input.decision },
      })
    } else {
      for (const r of input.rankings) {
        if (!candidateIds.has(r.candidateId)) {
          throw new ApiError(404, "Ứng viên không thuộc phòng này")
        }
      }
      await tx.roomVote.deleteMany({ where: { roomId: room.id, memberId } })
      await tx.roomVote.createMany({
        data: input.rankings.map((r) => ({
          roomId: room.id,
          candidateId: r.candidateId,
          memberId,
          rank: r.rank,
        })),
      })
    }

    await tx.room.update({
      where: { id: room.id },
      data: {
        ...(current.phase === "filtering"
          ? { phase: "voting", votingMode: input.mode, votingDeadlineAt: null }
          : {}),
        version: { increment: 1 },
      },
    })
  })

  const updated = await findRoomByCode(code)
  if (updated) publishRoom(code)
  return updated
}

export async function finalizeRoomVoting(code: string, ownerId: string, explicitPlaceId?: string) {
  const room = await prisma.room.findUnique({ where: { code }, select: { id: true } })
  if (!room) throw new ApiError(404, "Không tìm thấy phòng")

  await prisma.$transaction(async (tx) => {
    await lockRoom(tx, room.id)
    const current = await tx.room.findUniqueOrThrow({
      where: { id: room.id },
      select: { ownerId: true, phase: true, votingMode: true },
    })
    if (current.ownerId !== ownerId) {
      throw new ApiError(403, "Chỉ chủ phòng mới có thể chốt quán")
    }
    if (current.phase !== "voting") {
      throw new ApiError(409, "Phòng không ở trạng thái đang bình chọn")
    }

    const candidates = await tx.roomCandidate.findMany({
      where: { roomId: room.id },
      orderBy: { createdAt: "asc" },
      select: { id: true, placeId: true },
    })
    if (candidates.length === 0) throw new ApiError(400, "Chưa có ứng viên nào")

    let winnerPlaceId = explicitPlaceId
    if (winnerPlaceId) {
      if (!candidates.some((c) => c.placeId === winnerPlaceId)) {
        throw new ApiError(400, "Quán được chọn không nằm trong danh sách ứng viên")
      }
    } else {
      const votes = await tx.roomVote.findMany({
        where: { roomId: room.id },
        select: { candidateId: true, memberId: true, decision: true, rank: true },
      })

      if (current.votingMode === "ranked_choice") {
        const byMember = new Map<string, Array<string | undefined>>()
        for (const v of votes) {
          if (v.rank == null) continue
          const arr = byMember.get(v.memberId) ?? []
          arr[v.rank - 1] = v.candidateId
          byMember.set(v.memberId, arr)
        }
        const ballots: RankedBallot[] = []
        for (const [memberId, ranked] of byMember) {
          const choices: string[] = []
          for (const candidateId of ranked) {
            if (candidateId) choices.push(candidateId)
          }
          ballots.push({ memberId, choices })
        }
        const winnerCandidateId = computeInstantRunoffWinner(
          candidates.map((c) => c.id),
          ballots,
        )
        winnerPlaceId =
          candidates.find((c) => c.id === winnerCandidateId)?.placeId ?? candidates[0]!.placeId
      } else {
        const likes = new Map<string, number>()
        for (const v of votes) {
          if (v.decision === "like") likes.set(v.candidateId, (likes.get(v.candidateId) ?? 0) + 1)
        }
        const sorted = [...candidates].sort(
          (a, b) => (likes.get(b.id) ?? 0) - (likes.get(a.id) ?? 0),
        )
        winnerPlaceId = sorted[0]!.placeId
      }
    }

    await tx.room.update({
      where: { id: room.id },
      data: {
        phase: "locked",
        winnerPlaceId,
        lockedAt: new Date(),
        version: { increment: 1 },
      },
    })
  })

  publishRoom(code)
  return findRoomByCode(code)
}

export async function quickVoteRoomPlace(code: string, memberId: string, placeId: string) {
  const room = await prisma.room.findUnique({ where: { code }, select: { id: true } })
  if (!room) throw new ApiError(404, "Không tìm thấy phòng")

  const place = await prisma.place.findFirst({
    where: { id: placeId, publishedAt: { not: null }, deletedAt: null, status: { not: "closed" } },
    select: { id: true },
  })
  if (!place) throw new ApiError(404, "Không tìm thấy địa điểm")

  await prisma.$transaction(async (tx) => {
    await lockRoom(tx, room.id)
    const current = await tx.room.findUniqueOrThrow({
      where: { id: room.id },
      select: { phase: true },
    })
    if (current.phase === "locked") {
      throw new ApiError(409, "Phòng đã chốt, không thể bình chọn nhanh")
    }

    let candidate = await tx.roomCandidate.findUnique({
      where: { roomId_placeId: { roomId: room.id, placeId } },
      select: { id: true },
    })
    if (!candidate) {
      const count = await tx.roomCandidate.count({ where: { roomId: room.id } })
      if (count >= MAX_ROOM_CANDIDATES) {
        throw new ApiError(400, `Mỗi phòng chỉ chọn tối đa ${MAX_ROOM_CANDIDATES} quán ứng viên`)
      }
      candidate = await tx.roomCandidate.create({
        data: { roomId: room.id, placeId, addedByMemberId: memberId },
        select: { id: true },
      })
    }

    const existingVote = await tx.roomVote.findUnique({
      where: {
        roomId_candidateId_memberId: {
          roomId: room.id,
          candidateId: candidate.id,
          memberId,
        },
      },
      select: { id: true, decision: true },
    })

    if (existingVote?.decision === "like") {
      await tx.roomVote.delete({ where: { id: existingVote.id } })
    } else if (existingVote) {
      await tx.roomVote.update({
        where: { id: existingVote.id },
        data: { decision: "like" },
      })
    } else {
      await tx.roomVote.create({
        data: {
          roomId: room.id,
          candidateId: candidate.id,
          memberId,
          decision: "like",
        },
      })
    }

    await tx.room.update({
      where: { id: room.id },
      data: { version: { increment: 1 } },
    })
  })

  const updated = await findRoomByCode(code)
  if (updated) publishRoom(code)
  return updated
}

export async function quickPickRoomWinner(
  code: string,
  actorId: string,
  options: { placeId?: string; reopen?: boolean },
) {
  const room = await findRoomByCode(code)
  if (!room) throw new ApiError(404, "Không tìm thấy phòng")
  const isMember = room.ownerId === actorId || room.members.some((m) => m.userId === actorId)
  if (!isMember) {
    throw new ApiError(403, "Chỉ thành viên phòng mới có thể chọn hoặc mở lại quán")
  }

  if (options.reopen) {
    await prisma.$transaction(async (tx) => {
      await lockRoom(tx, room.id)
      await tx.room.update({
        where: { id: room.id },
        data: {
          phase: "filtering",
          winnerPlaceId: null,
          lockedAt: null,
          version: { increment: 1 },
        },
      })
    })
    const updated = await findRoomByCode(code)
    if (updated) publishRoom(code)
    return updated
  }

  if (!options.placeId) {
    throw new ApiError(400, "Thiếu địa điểm cần chốt")
  }

  const place = await prisma.place.findFirst({
    where: {
      id: options.placeId,
      publishedAt: { not: null },
      deletedAt: null,
      status: { not: "closed" },
    },
    select: { id: true },
  })
  if (!place) throw new ApiError(404, "Không tìm thấy địa điểm")

  await prisma.$transaction(async (tx) => {
    await lockRoom(tx, room.id)
    const current = await tx.room.findUniqueOrThrow({
      where: { id: room.id },
      select: { phase: true },
    })
    if (current.phase === "locked") {
      throw new ApiError(409, "Phòng đã chốt, hãy mở lại trước khi chọn quán khác")
    }

    const existing = await tx.roomCandidate.findUnique({
      where: { roomId_placeId: { roomId: room.id, placeId: place.id } },
      select: { id: true },
    })
    if (!existing) {
      const count = await tx.roomCandidate.count({ where: { roomId: room.id } })
      if (count >= MAX_ROOM_CANDIDATES) {
        throw new ApiError(400, `Mỗi phòng chỉ chọn tối đa ${MAX_ROOM_CANDIDATES} quán ứng viên`)
      }
      const ownerMember = room.members.find((m) => m.userId === actorId) ?? room.members[0]
      if (!ownerMember) throw new ApiError(403, "Bạn không ở trong phòng này")
      await tx.roomCandidate.create({
        data: { roomId: room.id, placeId: place.id, addedByMemberId: ownerMember.id },
      })
    }
    await tx.room.update({
      where: { id: room.id },
      data: {
        phase: "locked",
        winnerPlaceId: place.id,
        lockedAt: new Date(),
        version: { increment: 1 },
      },
    })
  })

  const updated = await findRoomByCode(code)
  if (updated) publishRoom(code)
  return updated
}
