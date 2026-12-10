import { isOpenNow } from "@rendez/schema"
import { toApiCategory } from "./enums"
import { selectPlacesQuery } from "./places/select"
import { toPlaceDto, type PlaceDto, type PlaceRow } from "./places/types"
import { getDaypartBoost, haversineKm } from "./recommendations-ranking"
import { toRoomDtoAsync, type RoomWithRelations } from "./rooms"

export interface RoomMeetingPoint {
  lat: number
  lng: number
}

export interface RoomRecommendedItem {
  place: PlaceDto
  candidateId: string | null
  isPinned: boolean
  voteCount: number
  votedByMe: boolean
  matchCount: number
  totalPrefMembers: number
  excludedCount: number
  avgDistanceKm: number | null
  maxDistanceKm: number | null
  score: number
  reasons: string[]
}

export interface RoomRecommendationsResult {
  meetingPoint: RoomMeetingPoint | null
  items: RoomRecommendedItem[]
}

interface MemberPrefSummary {
  memberId: string
  categories: Set<string>
  districts: Set<string>
  priceMax: number | null
  openNow: boolean
  excludeCategories: Set<string>
  excludeDistricts: Set<string>
}

export async function getRoomRecommendations(
  room: RoomWithRelations,
  viewerId: string | null,
  myMemberId: string | null,
  limit = 15,
): Promise<RoomRecommendationsResult> {
  const dto = await toRoomDtoAsync(room, viewerId, myMemberId)

  // 1. Tính điểm trung tâm (centroid) từ các thành viên đã chia sẻ vị trí
  const membersWithCoords = dto.members.filter(
    (m): m is typeof m & { lat: number; lng: number } =>
      typeof m.lat === "number" && typeof m.lng === "number",
  )
  const meetingPoint: RoomMeetingPoint | null =
    membersWithCoords.length > 0
      ? {
          lat: membersWithCoords.reduce((sum, m) => sum + m.lat, 0) / membersWithCoords.length,
          lng: membersWithCoords.reduce((sum, m) => sum + m.lng, 0) / membersWithCoords.length,
        }
      : null

  // 2. Gom tiêu chí riêng theo từng thành viên
  const prefsByMember = new Map<string, MemberPrefSummary>()
  const activeProposals = room.proposals.filter((p) => p.status !== "dismissed")
  for (const p of activeProposals) {
    let pref = prefsByMember.get(p.memberId)
    if (!pref) {
      pref = {
        memberId: p.memberId,
        categories: new Set(),
        districts: new Set(),
        priceMax: null,
        openNow: false,
        excludeCategories: new Set(),
        excludeDistricts: new Set(),
      }
      prefsByMember.set(p.memberId, pref)
    }
    if (p.kind === "exclude") {
      if (p.field === "category") pref.excludeCategories.add(p.value)
      if (p.field === "district") pref.excludeDistricts.add(p.value)
    } else {
      if (p.field === "category") pref.categories.add(p.value)
      if (p.field === "district") pref.districts.add(p.value)
      if (p.field === "price_max") {
        const parsed = Number(p.value)
        if (Number.isFinite(parsed)) {
          pref.priceMax = pref.priceMax === null ? parsed : Math.min(pref.priceMax, parsed)
        }
      }
    }
  }

  const memberPrefs = [...prefsByMember.values()]
  const totalPrefMembers = memberPrefs.filter(
    (p) => p.categories.size > 0 || p.districts.size > 0 || p.priceMax !== null || p.openNow,
  ).length

  // 3. Lấy ứng viên đã ghim + tập quán công khai đang mở
  const pinnedByPlaceId = new Map(room.candidates.map((c) => [c.placeId, c]))
  const votesByCandidateId = new Map<string, { count: number; votedByMe: boolean }>()
  for (const v of room.votes) {
    if (v.decision !== "like") continue
    const prev = votesByCandidateId.get(v.candidateId) ?? { count: 0, votedByMe: false }
    prev.count += 1
    if (myMemberId && v.memberId === myMemberId) prev.votedByMe = true
    votesByCandidateId.set(v.candidateId, prev)
  }

  const rows = (await selectPlacesQuery()
    .where("p.published_at", "is not", null)
    .where("p.deleted_at", "is", null)
    .where("p.status", "!=", "closed")
    .execute()) as PlaceRow[]

  const now = new Date()
  const scored: RoomRecommendedItem[] = []

  for (const row of rows) {
    const apiCat = toApiCategory(row.category)
    const openState = row.opening_hours ? isOpenNow(row.opening_hours) : null
    const pinned = pinnedByPlaceId.get(row.id)

    let excludedCount = 0
    let matchCount = 0

    for (const pref of memberPrefs) {
      if (pref.excludeCategories.has(apiCat)) excludedCount += 1
      if (row.district && pref.excludeDistricts.has(row.district)) excludedCount += 1

      const hasInclude =
        pref.categories.size > 0 ||
        pref.districts.size > 0 ||
        pref.priceMax !== null ||
        pref.openNow
      if (!hasInclude) continue

      let ok = true
      if (pref.categories.size > 0 && !pref.categories.has(apiCat)) ok = false
      if (pref.districts.size > 0 && (!row.district || !pref.districts.has(row.district))) {
        ok = false
      }
      if (pref.priceMax !== null && row.price_level !== null && row.price_level > pref.priceMax) {
        ok = false
      }
      if (ok) matchCount += 1
    }

    // Nếu không phải quán được thành viên chủ động ghim và bị exclude -> bỏ qua
    if (excludedCount > 0 && !pinned) continue

    let avgDistanceKm: number | null = null
    let maxDistanceKm: number | null = null
    let distanceScore = 0
    if (membersWithCoords.length > 0 && row.lat !== null && row.lng !== null) {
      const dists = membersWithCoords.map((m) => haversineKm(m.lat, m.lng, row.lat!, row.lng!))
      avgDistanceKm = dists.reduce((a, b) => a + b, 0) / dists.length
      maxDistanceKm = Math.max(...dists)
      const fairDist = 0.6 * avgDistanceKm + 0.4 * maxDistanceKm
      distanceScore = 0.35 * Math.exp(-fairDist / 4.0)
    }

    const voteInfo = pinned ? votesByCandidateId.get(pinned.id) : undefined
    const voteCount = voteInfo?.count ?? 0
    const votedByMe = voteInfo?.votedByMe ?? false

    const prefRatio = totalPrefMembers > 0 ? matchCount / totalPrefMembers : 0.5
    const qualityScore = row.review_count > 0 ? 0.15 * (row.positive_ratio / 100) : 0.08
    const openBoost = openState === true ? 0.12 : openState === false ? -0.08 : 0
    const daypartBoost = getDaypartBoost(apiCat, row.name, now)
    const voteBoost = voteCount * 0.25
    const pinnedBoost = pinned ? 0.12 : 0
    const excludePenalty = excludedCount * 0.5

    const score =
      0.45 * prefRatio +
      distanceScore +
      qualityScore +
      openBoost +
      daypartBoost +
      voteBoost +
      pinnedBoost -
      excludePenalty

    const reasons: string[] = []
    if (totalPrefMembers > 0) {
      reasons.push(`Hợp ${matchCount}/${totalPrefMembers} người`)
    }
    if (avgDistanceKm !== null) {
      reasons.push(`Cách TB ${avgDistanceKm.toFixed(1)} km`)
    }
    if (openState === true) {
      reasons.push("Đang mở")
    }
    if (voteCount > 0) {
      reasons.push(`${voteCount} bình chọn`)
    }

    scored.push({
      place: toPlaceDto(row),
      candidateId: pinned?.id ?? null,
      isPinned: Boolean(pinned),
      voteCount,
      votedByMe,
      matchCount,
      totalPrefMembers,
      excludedCount,
      avgDistanceKm,
      maxDistanceKm,
      score,
      reasons,
    })
  }

  scored.sort(
    (a, b) =>
      b.voteCount - a.voteCount ||
      b.score - a.score ||
      Number(b.isPinned) - Number(a.isPinned) ||
      a.place.id.localeCompare(b.place.id),
  )

  return {
    meetingPoint,
    items: scored.slice(0, limit),
  }
}
