import type {
  NotificationType,
  ReportReason,
  RoomProposalField as PrismaProposalField,
} from "../../generated/prisma/client"
import type { NotificationKind } from "./notifications"
import {
  PLACE_CATEGORY_LABELS,
  type PlaceCategory,
  type PlaceReportReason,
  type RoomProposalField,
} from "@rendez/schema"

const CATEGORY_TO_PRISMA: Record<PlaceCategory, string> = {
  cafe: "cafe",
  restaurant: "restaurant",
  "street-food": "street_food",
  bakery: "bakery",
  dessert: "dessert",
  bar: "bar",
  entertainment: "entertainment",
}

const CATEGORY_TO_API: Record<string, PlaceCategory> = {
  cafe: "cafe",
  restaurant: "restaurant",

  street_food: "street-food",
  "street-food": "street-food",
  bakery: "bakery",
  dessert: "dessert",
  bar: "bar",
  entertainment: "entertainment",
}

export function toApiCategory(value: string): PlaceCategory {
  const mapped = CATEGORY_TO_API[value]
  if (!mapped) throw new Error(`Loại hình địa điểm không rõ: ${value}`)
  return mapped
}

export function parseApiCategory(value: string): PlaceCategory | null {
  return CATEGORY_TO_API[value] ?? null
}

export const CATEGORY_LABEL: Record<PlaceCategory, string> = PLACE_CATEGORY_LABELS

export function toPrismaCategory(value: PlaceCategory): string {
  return CATEGORY_TO_PRISMA[value]
}

const REPORT_REASON_TO_PRISMA: Record<PlaceReportReason, ReportReason> = {
  closed: "closed",
  "wrong-info": "wrong_info",
  duplicate: "duplicate",
  outdated_menu: "outdated_menu",
  wrong_image: "wrong_image",
  other: "other",
}

export function toPrismaReportReason(reason: PlaceReportReason): ReportReason {
  return REPORT_REASON_TO_PRISMA[reason]
}

const REPORT_REASON_TO_API: Record<string, PlaceReportReason> = {
  closed: "closed",
  wrong_info: "wrong-info",
  "wrong-info": "wrong-info",
  duplicate: "duplicate",
  outdated_menu: "outdated_menu",
  "outdated-menu": "outdated_menu",
  wrong_image: "wrong_image",
  "wrong-image": "wrong_image",
  other: "other",
}

export function toApiReportReason(reason: string): PlaceReportReason {
  const mapped = REPORT_REASON_TO_API[reason]
  if (!mapped) throw new Error(`Lý do báo cáo không rõ: ${reason}`)
  return mapped
}

const NOTIFICATION_TO_PRISMA: Record<NotificationKind, NotificationType> = {
  "place-suggestion": "place_suggestion",
  like: "like",
  comment: "comment",
  follow: "follow",
  system: "system",
  "direct-message": "direct_message",
  "room-event": "room_event",
}

export function toPrismaNotificationType(kind: NotificationKind): NotificationType {
  return NOTIFICATION_TO_PRISMA[kind]
}

export function toApiNotificationType(value: string): NotificationKind {
  const normalized = value.replaceAll("-", "_")
  if (normalized === "place_suggestion") return "place-suggestion"
  if (normalized === "direct_message") return "direct-message"
  if (normalized === "room_event") return "room-event"
  if (
    normalized === "like" ||
    normalized === "comment" ||
    normalized === "follow" ||
    normalized === "system"
  ) {
    return normalized
  }
  throw new Error(`Loại thông báo không rõ: ${value}`)
}

const PROPOSAL_FIELD_TO_PRISMA: Record<RoomProposalField, PrismaProposalField> = {
  category: "category",
  district: "district",
  priceMax: "price_max",
  keyword: "keyword",
}

const PROPOSAL_FIELD_TO_API: Record<PrismaProposalField, RoomProposalField> = {
  category: "category",
  district: "district",
  price_max: "priceMax",
  keyword: "keyword",
}

export function toPrismaProposalField(field: RoomProposalField): PrismaProposalField {
  return PROPOSAL_FIELD_TO_PRISMA[field]
}

export function toApiProposalField(field: PrismaProposalField): RoomProposalField {
  return PROPOSAL_FIELD_TO_API[field]
}
