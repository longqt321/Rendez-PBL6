import { isOpenNow, type TasteProfile } from "@rendez/schema"
import { Prisma } from "../../generated/prisma/client"
import { toApiCategory } from "./enums"
import { selectPlacesQuery } from "./places/select"
import { toPlaceDto, type PlaceDto, type PlaceRow } from "./places/types"
import { prisma } from "./prisma"
import {
  buildTasteUserVector,
  loadPrStemRuntime,
  scorePlacesWithRuntime,
  tokenTasteLabel,
  userVectorHasSignal,
  type PrStemRuntime,
} from "./pr-stem-runtime"
import { getDaypartBoost, haversineKm } from "./recommendations-ranking"
import { toRoomDtoAsync, type RoomWithRelations } from "./rooms"
import {
  isTasteEmpty,
  normalizeTasteProfile,
  onboardingDecayFactor,
  onboardingPlaceBoost,
} from "./taste-profile"
import type { PlaceScoreResult, UserVector } from "./ai/pr-stem"

export interface RoomMeetingPoint {
  lat: number
  lng: number
}

export type RoomGroupStrategy = "aligned" | "balanced" | "conflict"

export interface RoomMemberSatisfaction {
  memberId: string
  displayName: string
  score: number
  matchesCriteria: boolean
}

export interface RoomGroupInsight {
  consensus: number
  strategy: RoomGroupStrategy
  memberCount: number
  signalCount: number
  summary: string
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
  groupScore: number
  consensus: number
  minSatisfaction: number
  satisfactionByMember: RoomMemberSatisfaction[]
}

export interface RoomRecommendationsResult {
  meetingPoint: RoomMeetingPoint | null
  items: RoomRecommendedItem[]
  groupInsight: RoomGroupInsight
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

interface MemberSignal {
  memberId: string
  displayName: string
  pref: MemberPrefSummary
  taste: TasteProfile
  vector: UserVector | null
  hasTasteSignal: boolean
  hasCriteriaSignal: boolean
  hasSignal: boolean
  distribution: Map<string, number>
  scoreMap: Map<string, PlaceScoreResult> | null
}

function emptyPref(memberId: string): MemberPrefSummary {
  return {
    memberId,
    categories: new Set(),
    districts: new Set(),
    priceMax: null,
    openNow: false,
    excludeCategories: new Set(),
    excludeDistricts: new Set(),
  }
}

function hasIncludeCriteria(pref: MemberPrefSummary): boolean {
  return (
    pref.categories.size > 0 || pref.districts.size > 0 || pref.priceMax !== null || pref.openNow
  )
}

function hasAnyCriteria(pref: MemberPrefSummary): boolean {
  return (
    hasIncludeCriteria(pref) || pref.excludeCategories.size > 0 || pref.excludeDistricts.size > 0
  )
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value))
}

function sigmoidFallbackScore(oldScore: number): number {
  return clamp01(oldScore)
}

async function loadMemberSeedIds(userId: string): Promise<string[]> {
  const [eventRows, reviewRows] = await Promise.all([
    prisma.$queryRaw<{ place_id: string }[]>(Prisma.sql`
      SELECT place_id, MAX(created_at) AS last_at
      FROM interaction_events
      WHERE user_id = ${userId}::uuid
        AND place_id IS NOT NULL
        AND event_type IN ('place_save', 'post_checkin', 'checkin', 'review_created')
      GROUP BY place_id
      ORDER BY last_at DESC
      LIMIT 20
    `),
    prisma.review.findMany({
      where: {
        authorId: userId,
        deletedAt: null,
        tier: { in: ["good", "must_try"] },
      },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: { placeId: true },
    }),
  ])
  const ids: string[] = []
  const seen = new Set<string>()
  for (const id of [
    ...eventRows.map((row) => row.place_id),
    ...reviewRows.map((row) => row.placeId),
  ]) {
    if (!id || seen.has(id)) continue
    seen.add(id)
    ids.push(id)
  }
  return ids
}

function computeVectorDispersion(vectors: UserVector[]): number {
  const usable = vectors.filter((vector) => userVectorHasSignal(vector))
  if (usable.length < 2) return 0
  const norms = usable.map((vector) => {
    let sum = 0
    for (let i = 0; i < vector.values.length; i += 1) {
      const value = vector.values[i] ?? 0
      sum += value * value
    }
    return Math.sqrt(sum)
  })
  let pairs = 0
  let cosineSum = 0
  for (let i = 0; i < usable.length; i += 1) {
    const a = usable[i]!
    for (let j = i + 1; j < usable.length; j += 1) {
      const b = usable[j]!
      const denom = (norms[i] ?? 0) * (norms[j] ?? 0)
      pairs += 1
      if (denom <= 0) continue
      let dot = 0
      for (let k = 0; k < a.values.length; k += 1) {
        const av = a.values[k] ?? 0
        if (av !== 0) dot += av * (b.values[k] ?? 0)
      }
      cosineSum += dot / denom
    }
  }
  if (pairs === 0) return 0
  return clamp01(1 - cosineSum / pairs)
}

function computeDistributionDispersion(distributions: Map<string, number>[]): number {
  const usable = distributions.filter((dist) => dist.size > 0)
  if (usable.length < 2) return 0
  let pairs = 0
  let tvSum = 0
  for (let i = 0; i < usable.length; i += 1) {
    const a = usable[i]!
    for (let j = i + 1; j < usable.length; j += 1) {
      const b = usable[j]!
      const keys = new Set([...a.keys(), ...b.keys()])
      let tv = 0
      for (const key of keys) {
        tv += Math.abs((a.get(key) ?? 0) - (b.get(key) ?? 0))
      }
      tvSum += tv / 2
      pairs += 1
    }
  }
  if (pairs === 0) return 0
  return clamp01(tvSum / pairs)
}

function buildDistribution(pref: MemberPrefSummary, taste: TasteProfile): Map<string, number> {
  const weights = new Map<string, number>()
  for (const category of pref.categories) {
    weights.set(category, (weights.get(category) ?? 0) + 1)
  }
  for (const vibe of taste.vibes) {
    weights.set(vibe, (weights.get(vibe) ?? 0) + 1)
  }
  const addSignal = (key: string) => {
    weights.set(key, (weights.get(key) ?? 0) + 0.5)
  }
  for (const need of taste.needs) addSignal(`need:${need}`)
  for (const companion of taste.companions) addSignal(`companion:${companion}`)
  for (const slot of taste.timeSlots) addSignal(`time:${slot}`)
  for (const amenity of taste.amenities) addSignal(`amenity:${amenity}`)
  const total = [...weights.values()].reduce((sum, value) => sum + value, 0)
  if (total <= 0) return new Map()
  const normalized = new Map<string, number>()
  for (const [key, value] of weights) normalized.set(key, value / total)
  return normalized
}

function criteriaScore(
  pref: MemberPrefSummary,
  apiCat: string,
  row: PlaceRow,
  openState: boolean | null,
): number | null {
  const excluded =
    pref.excludeCategories.has(apiCat) ||
    (row.district !== null && pref.excludeDistricts.has(row.district))
  if (excluded) return 0
  const checks: boolean[] = []
  if (pref.categories.size > 0) checks.push(pref.categories.has(apiCat))
  if (pref.districts.size > 0) {
    checks.push(row.district !== null && pref.districts.has(row.district))
  }
  if (pref.priceMax !== null) {
    checks.push(row.price_level === null || row.price_level <= pref.priceMax)
  }
  if (pref.openNow) checks.push(openState === true)
  if (checks.length > 0) {
    return checks.filter(Boolean).length / checks.length
  }
  if (pref.excludeCategories.size > 0 || pref.excludeDistricts.size > 0) return 1
  return null
}

function strategyForDispersion(dispersion: number): RoomGroupStrategy {
  if (dispersion < 0.25) return "aligned"
  if (dispersion < 0.55) return "balanced"
  return "conflict"
}

function lagaRankMaxScores(memberScoreRows: number[][], count: number): number[] {
  const out = new Array<number>(count).fill(0)
  if (count <= 1) return out
  for (const row of memberScoreRows) {
    const order = Array.from({ length: count }, (_, index) => index).sort(
      (a, b) => row[a]! - row[b]! || a - b,
    )
    for (let rank = 0; rank < count; rank += 1) {
      const placeIndex = order[rank]!
      const pct = rank / (count - 1)
      if (pct > out[placeIndex]!) out[placeIndex] = pct
    }
  }
  return out
}

function summaryForStrategy(
  strategy: RoomGroupStrategy,
  signalCount: number,
  consensus: number,
): string {
  if (signalCount === 0) return "Chưa đủ tín hiệu gu để tính mức đồng thuận"
  if (strategy === "aligned") {
    return `Nhóm ${signalCount} người có gu tương đồng (đồng thuận ${consensus}%) — ưu tiên lựa chọn hợp ý số đông`
  }
  if (strategy === "balanced") {
    return `Nhóm ${signalCount} người có gu khá đa dạng (đồng thuận ${consensus}%) — cân bằng lợi ích chung và người khó tính nhất`
  }
  return `Nhóm ${signalCount} người có gu khác biệt (đồng thuận ${consensus}%) — ưu tiên không để ai phải chịu quá thiệt`
}

function topContributionReason(
  result: PlaceScoreResult | undefined,
  runtime: PrStemRuntime | null,
): string | null {
  if (!result) return null
  for (const contribution of result.topContributions) {
    const raw = runtime?.labels.get(contribution.tokenId) ?? contribution.token
    const label = tokenTasteLabel(raw)
    if (label) return `Nổi bật: ${label}`
  }
  return null
}

export async function getRoomRecommendations(
  room: RoomWithRelations,
  viewerId: string | null,
  myMemberId: string | null,
  limit = 15,
): Promise<RoomRecommendationsResult> {
  const dto = await toRoomDtoAsync(room, viewerId, myMemberId)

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

  const prefsByMember = new Map<string, MemberPrefSummary>()
  for (const member of room.members) {
    prefsByMember.set(member.id, emptyPref(member.id))
  }
  const activeProposals = room.proposals.filter((p) => p.status !== "dismissed")
  for (const p of activeProposals) {
    let pref = prefsByMember.get(p.memberId)
    if (!pref) {
      pref = emptyPref(p.memberId)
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
  const totalPrefMembers = memberPrefs.filter(hasIncludeCriteria).length

  const pinnedByPlaceId = new Map(room.candidates.map((c) => [c.placeId, c]))
  const votesByCandidateId = new Map<string, { count: number; votedByMe: boolean }>()
  for (const v of room.votes) {
    if (v.decision !== "like") continue
    const prev = votesByCandidateId.get(v.candidateId) ?? { count: 0, votedByMe: false }
    prev.count += 1
    if (myMemberId && v.memberId === myMemberId) prev.votedByMe = true
    votesByCandidateId.set(v.candidateId, prev)
  }

  const runtime = loadPrStemRuntime()
  const userIds = room.members
    .map((member) => member.userId)
    .filter((id): id is string => typeof id === "string" && id.length > 0)
  const tasteByUser = new Map<string, TasteProfile>()
  if (userIds.length > 0) {
    const userRows = await prisma.user.findMany({
      where: { id: { in: userIds } },
      select: { id: true, tastePrefs: true },
    })
    for (const row of userRows) {
      tasteByUser.set(row.id, normalizeTasteProfile(row.tastePrefs))
    }
  }

  const signals: MemberSignal[] = await Promise.all(
    room.members.map(async (member) => {
      const pref = prefsByMember.get(member.id) ?? emptyPref(member.id)
      const taste = member.userId
        ? (tasteByUser.get(member.userId) ?? normalizeTasteProfile(null))
        : normalizeTasteProfile(null)
      let seedIds: string[] = []
      if (member.userId) {
        try {
          seedIds = await loadMemberSeedIds(member.userId)
        } catch {
          seedIds = []
        }
      }
      const seedTokens: number[][] = []
      if (runtime) {
        for (const id of seedIds) {
          const place = runtime.placeById.get(id)
          if (place && place.tokens.length > 0) seedTokens.push([...place.tokens])
        }
      }
      const hasTasteSignal = !isTasteEmpty(taste) || seedIds.length > 0
      const hasCriteriaSignal = hasAnyCriteria(pref)
      const vector =
        runtime && (hasTasteSignal || seedTokens.length > 0)
          ? buildTasteUserVector(taste, seedTokens, undefined, runtime.model.D)
          : null
      let scoreMap: Map<string, PlaceScoreResult> | null = null
      if (runtime && vector && userVectorHasSignal(vector)) {
        const results = scorePlacesWithRuntime(runtime, vector)
        scoreMap = new Map(results.map((result) => [result.id, result]))
      }
      return {
        memberId: member.id,
        displayName: member.displayName,
        pref,
        taste,
        vector,
        hasTasteSignal,
        hasCriteriaSignal,
        hasSignal: hasTasteSignal || hasCriteriaSignal,
        distribution: buildDistribution(pref, taste),
        scoreMap,
      }
    }),
  )

  const signalMembers = signals.filter((signal) => signal.hasSignal)
  const signalCount = signalMembers.length
  const memberCount = room.members.length
  const vectorDispersion = computeVectorDispersion(
    signalMembers
      .map((signal) => signal.vector)
      .filter((vector): vector is UserVector => vector !== null),
  )
  const distributionDispersion = computeDistributionDispersion(
    signalMembers.map((signal) => signal.distribution),
  )
  const vectorsWithSignal = signalMembers.filter(
    (signal) => signal.vector !== null && userVectorHasSignal(signal.vector),
  ).length
  const dispersion = vectorsWithSignal >= 2 ? vectorDispersion : distributionDispersion
  const consensus = signalCount < 2 ? 50 : Math.round(100 * clamp01(1 - dispersion))
  const strategy: RoomGroupStrategy =
    signalCount === 0 ? "balanced" : strategyForDispersion(dispersion)
  const effectiveConsensus = signalCount === 0 ? 50 : consensus

  const rows = (await selectPlacesQuery()
    .where("p.published_at", "is not", null)
    .where("p.deleted_at", "is", null)
    .where("p.status", "!=", "closed")
    .execute()) as PlaceRow[]

  const now = new Date()
  const scored: RoomRecommendedItem[] = []
  const adjustByPlace = new Map<string, number>()
  const avgSatByPlace = new Map<string, number>()

  for (const row of rows) {
    const apiCat = toApiCategory(row.category)
    const openState = row.opening_hours ? isOpenNow(row.opening_hours) : null
    const pinned = pinnedByPlaceId.get(row.id)

    let excludedCount = 0
    let matchCount = 0

    for (const pref of memberPrefs) {
      if (pref.excludeCategories.has(apiCat)) excludedCount += 1
      if (row.district && pref.excludeDistricts.has(row.district)) excludedCount += 1
      if (!hasIncludeCriteria(pref)) continue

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
    const heuristicScore =
      0.45 * prefRatio +
      distanceScore +
      qualityScore +
      openBoost +
      daypartBoost +
      voteBoost +
      pinnedBoost -
      excludePenalty

    const satisfactionByMember: RoomMemberSatisfaction[] = []
    const memberScores: number[] = []
    let hasPersonalMatch = false
    let topReasonSource: PlaceScoreResult | undefined

    for (const signal of signalMembers) {
      const criteria = criteriaScore(signal.pref, apiCat, row, openState)
      const aiResult = signal.scoreMap?.get(row.id)
      let aiScore: number | null = null
      if (aiResult) {
        aiScore = aiResult.score
      } else if (signal.hasTasteSignal) {
        aiScore = sigmoidFallbackScore(heuristicScore)
      }
      let score: number | null = null
      if (aiScore !== null && criteria !== null) {
        score = 0.55 * aiScore + 0.45 * criteria
      } else if (aiScore !== null) {
        score = aiScore
      } else if (criteria !== null) {
        score = criteria
      }
      if (score === null) continue
      score = clamp01(
        score +
          onboardingPlaceBoost(signal.taste, row, now) * onboardingDecayFactor(signal.taste, now),
      )
      if (aiScore !== null && aiScore >= 0.5) hasPersonalMatch = true
      if (!topReasonSource && aiResult) topReasonSource = aiResult
      memberScores.push(score)
      satisfactionByMember.push({
        memberId: signal.memberId,
        displayName: signal.displayName,
        score: clamp01(score),
        matchesCriteria: criteria !== null && criteria >= 1 - 1e-9,
      })
    }

    let groupScore: number
    let minSatisfaction: number
    let score: number
    if (memberScores.length === 0) {
      groupScore = clamp01(heuristicScore)
      minSatisfaction = 0
      score = heuristicScore
    } else {
      const averageSat = memberScores.reduce((sum, value) => sum + value, 0) / memberScores.length
      avgSatByPlace.set(row.id, averageSat)
      adjustByPlace.set(row.id, voteBoost + pinnedBoost - excludePenalty)
      groupScore = memberScores.length === 1 ? clamp01(memberScores[0]!) : averageSat
      minSatisfaction = clamp01(Math.min(...memberScores))
      score = Math.max(0, groupScore + voteBoost + pinnedBoost - excludePenalty)
    }

    const reasons: string[] = []
    if (totalPrefMembers > 0) {
      reasons.push(`Hợp ${matchCount}/${totalPrefMembers} người`)
    }
    if (satisfactionByMember.length > 0) {
      if (hasPersonalMatch) reasons.push("Hợp gu cá nhân")
      if (strategy === "aligned" || strategy === "balanced") reasons.push("Cân bằng cả nhóm")
      const satisfiedCount = satisfactionByMember.filter((entry) => entry.score >= 0.5).length
      reasons.push(`Hợp ${satisfiedCount}/${satisfactionByMember.length} người`)
      const topReason = topContributionReason(topReasonSource, runtime)
      if (topReason && !reasons.includes(topReason)) reasons.push(topReason)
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
      reasons: [...new Set(reasons)],
      groupScore,
      consensus: effectiveConsensus,
      minSatisfaction,
      satisfactionByMember,
    })
  }

  const lagaCandidates = scored.filter((item) => item.satisfactionByMember.length > 0)
  if (lagaCandidates.length > 1) {
    const memberCount = lagaCandidates[0]!.satisfactionByMember.length
    const memberScoreRows: number[][] = []
    for (let memberIndex = 0; memberIndex < memberCount; memberIndex += 1) {
      memberScoreRows.push(
        lagaCandidates.map((item) => item.satisfactionByMember[memberIndex]?.score ?? 0),
      )
    }
    const lagaRanks = lagaRankMaxScores(memberScoreRows, lagaCandidates.length)
    for (let index = 0; index < lagaCandidates.length; index += 1) {
      const item = lagaCandidates[index]!
      const groupScore = clamp01(lagaRanks[index]!)
      const adjust = adjustByPlace.get(item.place.id) ?? 0
      item.groupScore = groupScore
      item.score = Math.max(0, groupScore + adjust)
    }
  }

  scored.sort(
    (a, b) =>
      b.voteCount - a.voteCount ||
      b.score - a.score ||
      (avgSatByPlace.get(b.place.id) ?? 0) - (avgSatByPlace.get(a.place.id) ?? 0) ||
      Number(b.isPinned) - Number(a.isPinned) ||
      a.place.id.localeCompare(b.place.id),
  )

  return {
    meetingPoint,
    items: scored.slice(0, limit),
    groupInsight: {
      consensus: effectiveConsensus,
      strategy,
      memberCount,
      signalCount,
      summary: summaryForStrategy(strategy, signalCount, effectiveConsensus),
    },
  }
}
