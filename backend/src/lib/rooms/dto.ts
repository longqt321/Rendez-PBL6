import type { Prisma } from "../../../generated/prisma/client"
import { getRoomMemberLocations, type EphemeralMemberLocation } from "../room-location"
import { parseApiCategory, toApiCategory, toApiProposalField, toPrismaCategory } from "../enums"
import type {
  Room,
  RoomCandidate,
  RoomFilter,
  RoomMember,
  RoomProposal,
  RoomVoteSummary,
} from "@rendez/schema"

export function createEmptyFilter(): RoomFilter {
  return {
    categories: [],
    excludedCategories: [],
    districts: [],
    excludedDistricts: [],
    includeKeywords: [],
    excludeKeywords: [],
  }
}

export function parseRoomFilter(raw: unknown): RoomFilter {
  const base = createEmptyFilter()
  if (typeof raw !== "object" || raw === null) return base
  const value = raw as Partial<Record<keyof RoomFilter, unknown>>
  const list = (input: unknown): string[] =>
    Array.isArray(input) ? input.filter((item): item is string => typeof item === "string") : []

  const priceRaw = Number(value.priceMax)
  const priceMax =
    priceRaw === 1 || priceRaw === 2 || priceRaw === 3 ? (priceRaw as 1 | 2 | 3) : undefined

  return {
    // Loại hình lạ (dữ liệu cũ/hỏng) bị bỏ qua thay vì làm sập route — filter
    // JSONB không được phép biến một phòng thành 500.
    categories: list(value.categories)
      .map(parseApiCategory)
      .filter((item): item is RoomFilter["categories"][number] => item !== null),
    excludedCategories: list(value.excludedCategories)
      .map(parseApiCategory)
      .filter((item): item is RoomFilter["excludedCategories"][number] => item !== null),
    districts: list(value.districts),
    excludedDistricts: list(value.excludedDistricts),
    includeKeywords: list(value.includeKeywords),
    excludeKeywords: list(value.excludeKeywords),
    ...(priceMax ? { priceMax } : {}),
  }
}

export function serializeRoomFilter(filter: RoomFilter): Prisma.InputJsonValue {
  return {
    categories: filter.categories.map(toPrismaCategory),
    excludedCategories: filter.excludedCategories.map(toPrismaCategory),
    districts: filter.districts,
    excludedDistricts: filter.excludedDistricts,
    includeKeywords: filter.includeKeywords,
    excludeKeywords: filter.excludeKeywords,
    ...(filter.priceMax ? { priceMax: filter.priceMax } : {}),
  } as Prisma.InputJsonValue
}

export const ROOM_INCLUDE = {
  members: {
    orderBy: { joinedAt: "asc" },
    include: { user: { select: { avatarUrl: true } } },
  },
  proposals: { orderBy: { createdAt: "desc" } },
  candidates: {
    orderBy: { createdAt: "asc" },
    include: {
      place: {
        include: {
          images: { orderBy: { position: "asc" }, take: 1 },
          placeTags: { include: { tag: true }, orderBy: { position: "asc" } },
          reviews: { where: { deletedAt: null }, select: { tier: true } },
        },
      },
    },
  },
  votes: true,
} satisfies Prisma.RoomInclude

export type RoomWithRelations = Prisma.RoomGetPayload<{ include: typeof ROOM_INCLUDE }>

export function toRoomDto(
  room: RoomWithRelations,
  viewerId: string | null,
  viewerMemberId: string | null,
  locations?: ReadonlyMap<string, EphemeralMemberLocation>,
): Room {
  const members: RoomMember[] = room.members.map((member) => {
    const loc = locations?.get(member.id)
    return {
      id: member.id,
      displayName: member.displayName,
      avatarUrl: member.user?.avatarUrl ?? null,
      lat: loc?.lat ?? null,
      lng: loc?.lng ?? null,
      locationLabel: loc?.locationLabel ?? null,
      isMe:
        (viewerId !== null && member.userId === viewerId) ||
        (viewerMemberId !== null && member.id === viewerMemberId),
      isOwner: member.userId !== null && member.userId === room.ownerId,
      joinedAt: member.joinedAt.toISOString(),
    }
  })

  const myMemberId = members.find((m) => m.isMe)?.id ?? null

  const proposals: RoomProposal[] = room.proposals.map((proposal) => ({
    id: proposal.id,
    memberId: proposal.memberId,
    kind: proposal.kind,
    field: toApiProposalField(proposal.field),
    value: proposal.value,
    status: proposal.status,
    createdAt: proposal.createdAt.toISOString(),
  }))

  const candidates: RoomCandidate[] = room.candidates.map((cand) => {
    const p = cand.place
    const totalReviews = p.reviews.length
    const positiveCount = p.reviews.filter((r) => r.tier === "good" || r.tier === "must_try").length
    const positiveRatio = totalReviews > 0 ? Math.round((100 * positiveCount) / totalReviews) : 0
    const img = p.images[0]
    return {
      id: cand.id,
      placeId: cand.placeId,
      addedByMemberId: cand.addedByMemberId,
      createdAt: cand.createdAt.toISOString(),
      place: {
        id: p.id,
        name: p.name,
        address: p.address,
        city: p.city,
        ...(p.district ? { district: p.district } : {}),
        category: toApiCategory(p.category),
        tags: p.placeTags.map((pt) => pt.tag.name),
        positiveRatio,
        reviewCount: totalReviews,
        priceLevel:
          p.priceLevel === 1 || p.priceLevel === 2 || p.priceLevel === 3 ? p.priceLevel : null,
        ...(img ? { imageUrl: img.url, imageHeight: img.height } : { imageHeight: 320 }),
        ...(p.lat !== null ? { lat: p.lat } : {}),
        ...(p.lng !== null ? { lng: p.lng } : {}),
        status: p.status,
        ...(p.description ? { description: p.description } : {}),
        ...(p.openingHours ? { openingHours: p.openingHours } : {}),
        publishedAt: p.publishedAt ? p.publishedAt.toISOString() : null,
      },
    }
  })

  const activeMemberIds = new Set(members.map((m) => m.id))
  const votedMemberIds = new Set<string>()
  const voteSummaries: RoomVoteSummary[] = candidates.map((cand) => {
    const candVotes = room.votes.filter((v) => v.candidateId === cand.id)
    let likeCount = 0
    let passCount = 0
    let myDecision: "like" | "pass" | undefined
    let myRank: number | undefined
    for (const v of candVotes) {
      if (activeMemberIds.has(v.memberId)) votedMemberIds.add(v.memberId)
      if (v.decision === "like") likeCount++
      if (v.decision === "pass") passCount++
      if (myMemberId && v.memberId === myMemberId) {
        if (v.decision === "like" || v.decision === "pass") myDecision = v.decision
        if (v.rank !== null) myRank = v.rank
      }
    }
    return {
      candidateId: cand.id,
      likeCount,
      passCount,
      ...(myDecision ? { myDecision } : {}),
      ...(myRank ? { myRank } : {}),
    }
  })

  const matchedCandidateIds =
    members.length > 0
      ? voteSummaries.filter((s) => s.likeCount >= members.length).map((s) => s.candidateId)
      : []

  return {
    id: room.id,
    code: room.code,
    name: room.name,
    phase: room.phase,
    votingMode: room.votingMode,
    votingDeadlineAt: room.votingDeadlineAt ? room.votingDeadlineAt.toISOString() : null,
    winnerPlaceId: room.winnerPlaceId ?? null,
    lockedAt: room.lockedAt ? room.lockedAt.toISOString() : null,
    members,
    proposals,
    candidates,
    voteSummaries,
    votingProgress: {
      votedMemberIds: [...votedMemberIds],
      totalActiveMembers: members.length,
      matchedCandidateIds,
    },
    filter: parseRoomFilter(room.filter),
    createdAt: room.createdAt.toISOString(),
  }
}

export async function toRoomDtoAsync(
  room: RoomWithRelations,
  viewerId: string | null,
  viewerMemberId: string | null,
): Promise<Room> {
  const locations = await getRoomMemberLocations(
    room.code,
    room.members.map((m) => m.id),
  )
  return toRoomDto(room, viewerId, viewerMemberId, locations)
}
