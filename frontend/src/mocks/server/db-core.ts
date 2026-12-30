import { forbidden, unauthorized } from "./http-utils"
import type { InternalAxiosRequestConfig } from "axios"
import type { AppNotification } from "@/features/notification/types/notification"
import type { Place } from "@/features/places/types/place"
import { PLACE_REPORT_REASONS } from "@/features/places/types/place-report"
import type { Post } from "@/features/social/types/post"
import {
  type AdminPlace,
  type AdminReport,
  type AdminUser,
  type AuditLogEntry,
  type UserRole,
} from "@rendez/schema"
import { MOCK_NOTIFICATIONS } from "../fixtures/notifications"
import { MOCK_PLACES, type MockPlace } from "../fixtures/cold-start-places"
import { MOCK_POSTS } from "../fixtures/posts"
import { MOCK_COMMENTS } from "../fixtures/comments"
import { MOCK_REVIEWS } from "../fixtures/reviews"
import { MOCK_COLLECTIONS } from "../fixtures/collections"
import { ME, MOCK_USERS } from "../fixtures/users"
import { env } from "@/lib/env"
import type { MockPost, MockReport, MockRoom } from "../types"

export const PLACES_PAGE_SIZE = 9

export const DAILY_PICK_REASONS = ["Gợi ý của ngày", "Quán mới", "Nhiều đánh giá"]
export const POSTS_PAGE_SIZE = 5
export const NOTIFICATIONS_PAGE_SIZE = 20

export const MOCK_EMAIL = "me@rendez.test"
export const MOCK_PASSWORD = "password123"

export interface MockAccount {
  userId: string
  email: string
  password: string
  verified: boolean
}

export const VALID_REPORT_REASONS: ReadonlySet<string> = new Set(PLACE_REPORT_REASONS)

export const MOCK_IMAGE_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
}

export const MOCK_STORAGE_HOST = "mock-media.test"

export function patchFetchForMockStorage(): void {
  const target = globalThis as { fetch: typeof fetch; __rendezMockFetchPatched?: boolean }
  if (target.__rendezMockFetchPatched) return
  const originalFetch = target.fetch.bind(globalThis)

  target.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    let url: string
    if (typeof input === "string") {
      url = input
    } else if (input instanceof URL) {
      url = input.href
    } else {
      url = input.url
    }
    const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase()

    if (method === "PUT" && new URL(url, globalThis.location?.href).host === MOCK_STORAGE_HOST) {
      return new Response(null, { status: 200 })
    }
    return originalFetch(input, init)
  }
  target.__rendezMockFetchPatched = true
}

patchFetchForMockStorage()

export const MOCK_ONBOARDING_STORAGE_KEY = "rendez_mock_onboarding_completed"

function createInitialMe() {
  const initial = { ...ME, onboardingCompleted: true }
  try {
    if (
      typeof window !== "undefined" &&
      window.localStorage.getItem(MOCK_ONBOARDING_STORAGE_KEY) === "false"
    ) {
      return { ...initial, onboardingCompleted: false }
    }
  } catch {
    return initial
  }
  return initial
}

const initialMe = createInitialMe()

export const db = {
  places: MOCK_PLACES.map((place) => ({ ...place })),
  posts: MOCK_POSTS.map((post) => ({ ...post })),
  notifications: MOCK_NOTIFICATIONS.map((notification) => ({ ...notification })),
  comments: MOCK_COMMENTS.map((comment) => ({ ...comment, deleted: false })),
  reviews: MOCK_REVIEWS.map((review) => ({ ...review })),
  collections: MOCK_COLLECTIONS.map((collection) => ({ ...collection })),
  reports: [] as MockReport[],
  users: { ...MOCK_USERS },

  me: { ...initialMe },

  accounts: [
    { userId: "u-me", email: MOCK_EMAIL, password: MOCK_PASSWORD, verified: true },
    { userId: "u-admin", email: "admin@rendez.test", password: MOCK_PASSWORD, verified: true },
  ] as MockAccount[],

  deletedUserIds: new Set<string>(),

  rooms: [] as MockRoom[],

  roomTokens: {} as Record<string, string>,

  authenticated: env.devBypassAuth,

  sessionEnded: false,

  userAdminState: {} as Record<
    string,
    { role: UserRole; bannedAt: string | null; banReason: string | null }
  >,

  placeModerationState: {} as Record<
    string,
    { status: string | null; note: string | null; moderatedAt: string | null }
  >,

  auditLogs: [] as AuditLogEntry[],
}

if (!db.me.onboardingCompleted) {
  db.users[db.me.id] = { ...db.me }
}

export const seedPlace = db.places[0]
if (seedPlace) {
  db.reports.push({
    id: "report-seed-1",
    placeId: seedPlace.id,
    reason: "wrong-info",
    detail: "Giờ mở cửa cuối tuần thay đổi từ 08:00.",
    createdAt: new Date(Date.now() - 3 * 3600_000).toISOString(),
    updatedAt: new Date(Date.now() - 3 * 3600_000).toISOString(),
    reporterId: "u-lan",
    status: "pending",
  })
}
db.auditLogs.push({
  id: "audit-seed-1",
  action: "place.publish",
  entity: "place",
  entityId: seedPlace?.id ?? null,
  meta: { name: seedPlace?.name ?? "Địa điểm" },
  ip: "127.0.0.1",
  createdAt: new Date(Date.now() - 3600_000).toISOString(),
  actor: { id: "u-admin", name: "Quản trị Rendez", handle: "rendez_admin", role: "admin" },
})

export function recomputePlaceTierStats(place: MockPlace) {
  const revs = db.reviews.filter((r) => r.placeId === place.id)
  place.reviewCount = revs.length
  const pos = revs.filter((r) => r.tier === "good" || r.tier === "must_try").length
  place.positiveRatio = revs.length > 0 ? Math.round((100 * pos) / revs.length) : 0
  place.mustTryCount = revs.filter((r) => r.tier === "must_try").length
}
for (const place of db.places) {
  recomputePlaceTierStats(place)
}

export const mockPlaceMedia = new Map<
  string,
  Array<{
    id: string
    url: string
    kind: "venue" | "dish_real" | "menu_price"
    capturedAt: string
    sourceType: "place" | "post"
    authorName?: string
  }>
>()
export const mockRoomVoting = new Map<
  string,
  {
    phase: "filtering" | "voting" | "locked"
    votingMode: "swipe_match" | "ranked_choice" | "random_wheel"
    winnerPlaceId: string | null
    candidates: Array<{
      id: string
      placeId: string
      addedByMemberId: string
      place: Place
      createdAt: string
    }>
    votes: Array<{
      candidateId: string
      memberId: string
      decision?: "like" | "pass"
      rank?: number
    }>
  }
>()

export function getRoomVotingState(code: string) {
  let st = mockRoomVoting.get(code)
  if (!st) {
    st = {
      phase: "filtering",
      votingMode: "swipe_match",
      winnerPlaceId: null,
      candidates: [],
      votes: [],
    }
    mockRoomVoting.set(code, st)
  }
  return st
}

export const notifiedPostIds = new Set<string>()

let postSeq = 0
let notificationSeq = 0
let commentSeq = 0
let reviewSeq = 0
let collectionSeq = 0
let reportSeq = 0
let userSeq = 0
let roomSeq = 0
let roomMemberSeq = 0
let roomProposalSeq = 0
let auditLogSeq = 1

export function requireMockRole(config: InternalAxiosRequestConfig, roles: UserRole[]): UserRole {
  if (!db.authenticated) unauthorized(config, "Chưa đăng nhập")
  const role: UserRole = db.userAdminState[db.me.id]?.role ?? db.me.role ?? "user"
  if (!roles.includes(role)) forbidden(config, "Bạn không có quyền truy cập khu vực này")
  return role
}

export function appendMockAuditLog(
  action: string,
  entity: string,
  entityId: string | null,
  meta: Record<string, unknown>,
): void {
  const actorRole: UserRole = db.userAdminState[db.me.id]?.role ?? db.me.role ?? "admin"
  db.auditLogs.unshift({
    id: `audit-${++auditLogSeq}`,
    action,
    entity,
    entityId,
    meta,
    ip: "127.0.0.1",
    createdAt: new Date().toISOString(),
    actor: { id: db.me.id, name: db.me.name, handle: db.me.handle, role: actorRole },
  })
}

export function toMockAdminReport(report: MockReport): AdminReport {
  const place = findPlace(report.placeId)
  const reporter = db.users[report.reporterId]
  return {
    id: report.id,
    placeId: report.placeId,
    placeName: place?.name ?? report.placeId,
    placePublished: place ? place.publishedAt !== null : false,
    placeStatus: place?.status ?? "unknown",
    reporterName: reporter?.name ?? "Người dùng",
    reporterHandle: reporter?.handle ?? "user",
    reason: report.reason,
    detail: report.detail,
    status: report.status ?? "pending",
    createdAt: report.createdAt,
    updatedAt: report.updatedAt ?? report.createdAt,
  }
}

export function toMockAdminPlace(place: MockPlace): AdminPlace {
  const mod = db.placeModerationState[place.id]
  return {
    id: place.id,
    name: place.name,
    address: place.address,
    district: place.district ?? null,
    category: place.category,
    priceLevel: place.priceLevel,
    status: place.status ?? "unknown",
    lat: place.lat ?? null,
    lng: place.lng ?? null,
    publishedAt: place.publishedAt,
    moderationStatus: mod?.status ?? null,
    moderationNote: mod?.note ?? null,
    moderatedAt: mod?.moderatedAt ?? null,
    reviewCount: place.reviewCount,
    reportCount: db.reports.filter((item) => item.placeId === place.id).length,
    createdAt: place.publishedAt ?? "2026-11-10T00:00:00Z",
  }
}

export function toMockAdminUser(userId: string): AdminUser {
  const user = db.users[userId]
  const adminMeta = db.userAdminState[userId]
  const account = db.accounts.find((acc) => acc.userId === userId)
  return {
    id: user.id,
    name: user.name,
    handle: user.handle,
    email: account?.email ?? `${user.handle}@rendez.test`,
    emailVerified: account?.verified ?? true,
    role: adminMeta?.role ?? user.role ?? (user.id === "u-admin" ? "admin" : "user"),
    bannedAt: adminMeta?.bannedAt ?? null,
    banReason: adminMeta?.banReason ?? null,
    postCount: db.posts.filter((p) => p.author.id === user.id).length,
    reviewCount: db.reviews.filter((r) => r.author.id === user.id).length,
    createdAt: user.joinedAt,
  }
}

export function toPlaceDto(place: MockPlace): Place {
  return {
    id: place.id,
    name: place.name,
    address: place.address,
    city: place.city,
    district: place.district,
    category: place.category,
    tags: place.tags,
    positiveRatio: place.positiveRatio,
    mustTryCount: place.mustTryCount ?? 0,
    reviewCount: place.reviewCount,
    priceLevel: place.priceLevel,
    imageUrl: place.imageUrl,
    imageHeight: place.imageHeight,
    lat: place.lat,
    lng: place.lng,
    status: place.status,
    ...(place.openingHours ? { openingHours: place.openingHours } : {}),
    publishedAt: place.publishedAt,
  }
}

export function findPlace(placeId: string): MockPlace | undefined {
  return db.places.find((place) => place.id === placeId)
}

export function toPlaceSummary(place: MockPlace) {
  return {
    id: place.id,
    name: place.name,
    address: place.address,
    district: place.district,
    category: place.category,
    imageUrl: place.imageUrl,
    isPublished: place.publishedAt !== null,
    lat: place.lat,
    lng: place.lng,
  }
}

export function toPostDto(post: MockPost): Post {
  const place = post.placeId === null ? undefined : findPlace(post.placeId)
  return { ...post, place: place ? toPlaceSummary(place) : null }
}

export function toNotificationDto(notification: AppNotification): AppNotification {
  if (notification.kind !== "place-suggestion") return { ...notification }
  const post = db.posts.find((item) => item.id === notification.postId)
  return { ...notification, postPlaceId: post?.placeId ?? null }
}

export const nextPostSeq = () => ++postSeq
export const nextNotificationSeq = () => ++notificationSeq
export const nextCommentSeq = () => ++commentSeq
export const nextReportSeq = () => ++reportSeq
export const nextReviewSeq = () => ++reviewSeq
export const nextCollectionSeq = () => ++collectionSeq
export const nextRoomId = () => `room-${++roomSeq}`
export const nextRoomMemberId = () => `room-member-${++roomMemberSeq}`
export const nextRoomProposalId = () => `room-proposal-${++roomProposalSeq}`
export const nextUserId = () => `u-${++userSeq}`

export {
  attachPlaceToPost,
  filterMockPlacesCore,
  isPubliclyVisible,
  listPublishedPlaces,
  matchesBbox,
  matchesKeywords,
  paginate,
  sortPublishedPlaces,
  suggestPlacesForCaption,
  syncPlaceSuggestions,
  type Bbox,
} from "./db-places"
