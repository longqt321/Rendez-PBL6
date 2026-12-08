import type { InternalAxiosRequestConfig } from "axios"
import type { PlaceCategory } from "@/features/places/types/place"
import type { Room, RoomFilter, RoomProposal } from "@/features/rooms/types/room"
import { categoryLabel } from "@/features/places/lib/category-meta"
import { priceLevelLabel } from "@/features/places/lib/price-level"
import { CURRENT_USER } from "../fixtures/users"
import type { MockRoom, MockRoomMember } from "../types"
import { db, getRoomVotingState } from "./db-core"
import { forbidden } from "./http-utils"

export const ROOM_CODE_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"

export function generateRoomCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(6))
  let code = ""
  for (const byte of bytes) code += ROOM_CODE_ALPHABET[byte % ROOM_CODE_ALPHABET.length]
  return code
}

export function emptyRoomFilter(): RoomFilter {
  return {
    categories: [],
    excludedCategories: [],
    districts: [],
    excludedDistricts: [],
    includeKeywords: [],
    excludeKeywords: [],
  }
}

export function toRoomDto(room: MockRoom): Room {
  const tokenMemberId = db.roomTokens[room.code]
  return {
    id: room.id,
    code: room.code,
    name: room.name,
    ...(() => {
      const st = getRoomVotingState(room.code)
      const me = room.members.find(
        (m) =>
          (tokenMemberId !== undefined && m.id === tokenMemberId) ||
          (db.authenticated && m.userId === CURRENT_USER.id),
      )
      const votedIds = new Set<string>()
      const voteSummaries = st.candidates.map((c) => {
        const cv = st.votes.filter((v) => v.candidateId === c.id)
        let likeCount = 0
        let passCount = 0
        let myDecision: "like" | "pass" | undefined
        let myRank: number | undefined
        for (const v of cv) {
          votedIds.add(v.memberId)
          if (v.decision === "like") likeCount++
          if (v.decision === "pass") passCount++
          if (me && v.memberId === me.id) {
            myDecision = v.decision
            myRank = v.rank
          }
        }
        return {
          candidateId: c.id,
          likeCount,
          passCount,
          ...(myDecision ? { myDecision } : {}),
          ...(myRank ? { myRank } : {}),
        }
      })
      return {
        phase: st.phase,
        votingMode: st.votingMode,
        votingDeadlineAt: null,
        winnerPlaceId: st.winnerPlaceId,
        lockedAt: st.phase === "locked" ? new Date().toISOString() : null,
        candidates: st.candidates,
        voteSummaries,
        votingProgress: {
          votedMemberIds: [...votedIds],
          totalActiveMembers: room.members.length,
          matchedCandidateIds: voteSummaries
            .filter((vs) => vs.likeCount >= room.members.length && room.members.length > 0)
            .map((vs) => vs.candidateId),
        },
      }
    })(),
    members: room.members.map((member) => ({
      id: member.id,
      displayName: member.displayName,
      isMe: (db.authenticated && member.userId === CURRENT_USER.id) || member.id === tokenMemberId,
      joinedAt: member.joinedAt,
    })),
    proposals: room.proposals.map((proposal) => ({ ...proposal })),
    filter: {
      categories: [...room.filter.categories],
      excludedCategories: [...room.filter.excludedCategories],
      districts: [...room.filter.districts],
      excludedDistricts: [...room.filter.excludedDistricts],
      includeKeywords: [...room.filter.includeKeywords],
      excludeKeywords: [...room.filter.excludeKeywords],
      ...(room.filter.priceMax ? { priceMax: room.filter.priceMax } : {}),
    },
    createdAt: room.createdAt,
  }
}

export function resolveMockRoomActor(
  config: InternalAxiosRequestConfig,
  room: MockRoom,
): MockRoomMember {
  if (db.authenticated) {
    const owner = room.members.find((member) => member.userId === CURRENT_USER.id)
    if (owner) return owner
  }
  const member = room.members.find((item) => item.id === db.roomTokens[room.code])
  if (member) return member
  forbidden(config, "Bạn không ở trong phòng này")
}

export function describeMockProposal(proposal: RoomProposal): string {
  const sign = proposal.kind === "include" ? "＋" : "－"
  if (proposal.field === "category")
    return `${sign} Loại hình: ${categoryLabel(proposal.value as PlaceCategory)}`
  if (proposal.field === "district") return `${sign} Quận: ${proposal.value}`
  if (proposal.field === "priceMax") {
    const level = Number(proposal.value)
    const label = level === 1 || level === 2 || level === 3 ? priceLevelLabel(level) : "-"
    return `＋ Mức giá tối đa: ${label}`
  }
  return `${sign} Từ khoá: ${proposal.value}`
}

export function applyMockProposalToFilter(
  filter: RoomFilter,
  proposal: { kind: "include" | "exclude"; field: RoomProposal["field"]; value: string },
): RoomFilter {
  const value = proposal.value
  if (proposal.field === "category") {
    const category = value as PlaceCategory
    return proposal.kind === "include"
      ? {
          ...filter,
          categories: [...new Set([...filter.categories, category])],
          excludedCategories: filter.excludedCategories.filter((item) => item !== category),
        }
      : {
          ...filter,
          excludedCategories: [...new Set([...filter.excludedCategories, category])],
          categories: filter.categories.filter((item) => item !== category),
        }
  }
  if (proposal.field === "district") {
    return proposal.kind === "include"
      ? {
          ...filter,
          districts: [...new Set([...filter.districts, value])],
          excludedDistricts: filter.excludedDistricts.filter((item) => item !== value),
        }
      : {
          ...filter,
          excludedDistricts: [...new Set([...filter.excludedDistricts, value])],
          districts: filter.districts.filter((item) => item !== value),
        }
  }
  if (proposal.field === "priceMax") {
    if (proposal.kind !== "include") return filter
    const parsed = Number(value)
    if (parsed !== 1 && parsed !== 2 && parsed !== 3) return filter
    return { ...filter, priceMax: parsed }
  }
  return proposal.kind === "include"
    ? { ...filter, includeKeywords: [...new Set([...filter.includeKeywords, value])] }
    : { ...filter, excludeKeywords: [...new Set([...filter.excludeKeywords, value])] }
}

export function removeMockFilterConstraint(
  filter: RoomFilter,
  target: { kind: "include" | "exclude"; field: RoomProposal["field"]; value: string },
): RoomFilter {
  const value = target.value.trim()
  if (target.field === "category") {
    const category = value as PlaceCategory
    return target.kind === "include"
      ? { ...filter, categories: filter.categories.filter((c) => c !== category) }
      : { ...filter, excludedCategories: filter.excludedCategories.filter((c) => c !== category) }
  }
  if (target.field === "district") {
    return target.kind === "include"
      ? { ...filter, districts: filter.districts.filter((d) => d !== value) }
      : { ...filter, excludedDistricts: filter.excludedDistricts.filter((d) => d !== value) }
  }
  if (target.field === "priceMax") {
    const next = { ...filter }
    delete next.priceMax
    return next
  }
  return target.kind === "include"
    ? { ...filter, includeKeywords: filter.includeKeywords.filter((k) => k !== value) }
    : { ...filter, excludeKeywords: filter.excludeKeywords.filter((k) => k !== value) }
}

export function hasMockFilterConstraint(
  filter: RoomFilter,
  target: { kind: "include" | "exclude"; field: RoomProposal["field"]; value: string },
): boolean {
  const value = target.value.trim()
  if (target.field === "category") {
    const category = value as PlaceCategory
    return target.kind === "include"
      ? filter.categories.includes(category)
      : filter.excludedCategories.includes(category)
  }
  if (target.field === "district") {
    return target.kind === "include"
      ? filter.districts.includes(value)
      : filter.excludedDistricts.includes(value)
  }
  if (target.field === "priceMax") {
    return filter.priceMax !== undefined && String(filter.priceMax) === value
  }
  return target.kind === "include"
    ? filter.includeKeywords.includes(value)
    : filter.excludeKeywords.includes(value)
}

export function toggleMockFilterConstraint(
  filter: RoomFilter,
  target: { kind: "include" | "exclude"; field: RoomProposal["field"]; value: string },
): RoomFilter {
  return hasMockFilterConstraint(filter, target)
    ? removeMockFilterConstraint(filter, target)
    : applyMockProposalToFilter(filter, target)
}

export const VALID_ROOM_CATEGORIES: ReadonlySet<PlaceCategory> = new Set([
  "cafe",
  "restaurant",
  "street-food",
  "bakery",
  "dessert",
  "bar",
  "entertainment",
])

export function normalizeMockProposalValue(
  field: RoomProposal["field"],
  value: string,
): string | null {
  if (field === "category") {
    const normalized = value.trim().replace(/_/gu, "-")
    return VALID_ROOM_CATEGORIES.has(normalized as PlaceCategory) ? normalized : null
  }
  if (field === "priceMax") return value === "1" || value === "2" || value === "3" ? value : null
  return value
}
