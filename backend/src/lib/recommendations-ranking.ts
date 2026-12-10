import { isOpenNow } from "@rendez/schema"
import { Prisma } from "../../generated/prisma/client"
import { prisma } from "./prisma"
import type { PlaceRow } from "./places"

const MMR_LAMBDA = 0.75

export function parsePgVector(raw: string): Float32Array | null {
  if (!raw || raw.length < 3) return null
  const inner = raw.startsWith("[") && raw.endsWith("]") ? raw.slice(1, -1) : raw
  const parts = inner.split(",")
  const arr = new Float32Array(parts.length)
  for (let i = 0; i < parts.length; i += 1) {
    const val = Number(parts[i])
    if (!Number.isFinite(val)) return null
    arr[i] = val
  }
  return arr
}

export function cosineSim(a: Float32Array, b: Float32Array): number {
  const len = Math.min(a.length, b.length)
  let dot = 0
  let na = 0
  let nb = 0
  for (let i = 0; i < len; i += 1) {
    const x = a[i]!
    const y = b[i]!
    dot += x * y
    na += x * x
    nb += y * y
  }
  const denom = Math.sqrt(na * nb)
  return denom > 1e-12 ? dot / denom : 0
}

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

export function selectWithCap(
  rows: PlaceRow[],
  limit: number,
  cap: number,
  counts: Map<string, number>,
): { picked: PlaceRow[]; overflow: PlaceRow[] } {
  const picked: PlaceRow[] = []
  const overflow: PlaceRow[] = []
  for (const row of rows) {
    if (picked.length >= limit) break
    const count = counts.get(row.category) ?? 0
    if (count < cap) {
      picked.push(row)
      counts.set(row.category, count + 1)
    } else {
      overflow.push(row)
    }
  }
  return { picked, overflow }
}

/**
 * Áp giới hạn `cap` quán mỗi ngành hàng ở vòng 1 để đa dạng danh sách;
 * nếu vòng 1 vẫn thiếu `< limit` thì bổ sung từ overflow theo đúng thứ tự điểm.
 */
export function applyCategoryCap(rows: PlaceRow[], limit: number, cap = 3): PlaceRow[] {
  const counts = new Map<string, number>()
  const { picked, overflow } = selectWithCap(rows, limit, cap, counts)
  for (const row of overflow) {
    if (picked.length >= limit) break
    picked.push(row)
  }
  return picked
}

/** MMR Diversity Reranker trên `place_embeddings` kèm category cap. */
export async function rerankWithMmr(
  candidates: PlaceRow[],
  baseScores: Map<string, number>,
  limit: number,
  capPerCategory: number,
): Promise<PlaceRow[]> {
  if (candidates.length <= 1) return candidates.slice(0, limit)
  const ids = candidates.map((r) => r.id)
  const embRows = await prisma.$queryRaw<{ place_id: string; vec_text: string }[]>(Prisma.sql`
    SELECT place_id, embedding::text AS vec_text
    FROM place_embeddings
    WHERE place_id IN (${Prisma.join(ids)})
  `)
  const embMap = new Map<string, Float32Array>()
  for (const row of embRows) {
    const v = parsePgVector(row.vec_text)
    if (v) embMap.set(row.place_id, v)
  }

  const remaining = [...candidates]
  const picked: PlaceRow[] = []
  const catCounts = new Map<string, number>()

  while (picked.length < limit && remaining.length > 0) {
    let bestIdx = -1
    let bestMmr = -Infinity
    for (let i = 0; i < remaining.length; i += 1) {
      const cand = remaining[i]!
      if ((catCounts.get(cand.category) ?? 0) >= capPerCategory) continue
      const rel = baseScores.get(cand.id) ?? 0
      const cVec = embMap.get(cand.id)
      let maxSim = 0
      if (cVec && picked.length > 0) {
        for (const chosen of picked) {
          const pVec = embMap.get(chosen.id)
          if (pVec) {
            const sim = cosineSim(cVec, pVec)
            if (sim > maxSim) maxSim = sim
          }
        }
      }
      const mmr = MMR_LAMBDA * rel - (1 - MMR_LAMBDA) * maxSim
      if (mmr > bestMmr) {
        bestMmr = mmr
        bestIdx = i
      }
    }
    if (bestIdx === -1) break
    const chosen = remaining.splice(bestIdx, 1)[0]!
    picked.push(chosen)
    catCounts.set(chosen.category, (catCounts.get(chosen.category) ?? 0) + 1)
  }
  return picked
}

export function getDaypartBoost(category: string, name: string, now = new Date()): number {
  // Chuyển sang giờ Việt Nam (UTC+7)
  const vnHour = (now.getUTCHours() + 7 + now.getUTCMinutes() / 60) % 24
  const lowerName = name.toLowerCase()
  if (vnHour >= 5.5 && vnHour < 10.5) {
    if (category === "cafe" || category === "bakery") return 0.08
    if (
      category === "restaurant" &&
      /\b(phở|pho|bún|bun|mì quảng|mi quang|bánh mì|banh mi|xôi|cháo)\b/u.test(lowerName)
    ) {
      return 0.06
    }
  } else if (vnHour >= 10.5 && vnHour < 14) {
    if (category === "restaurant" || category === "street-food") return 0.08
  } else if (vnHour >= 14 && vnHour < 17.5) {
    if (category === "cafe" || category === "dessert" || category === "bakery") return 0.08
  } else if (vnHour >= 17.5 && vnHour < 21.5) {
    if (category === "restaurant" || category === "street-food") return 0.08
  } else {
    if (category === "bar" || category === "entertainment" || category === "street-food") return 0.1
  }
  return 0
}

export function applyContextualScore(
  rows: PlaceRow[],
  baseScoreMap: Map<string, number>,
  actor: { lat?: number; lng?: number },
  impressionCounts?: Map<string, number>,
): Map<string, number> {
  const now = new Date()
  const adjusted = new Map<string, number>()
  for (const row of rows) {
    let score = baseScoreMap.get(row.id) ?? 0
    if (
      actor.lat !== undefined &&
      actor.lng !== undefined &&
      row.lat !== null &&
      row.lng !== null
    ) {
      const distKm = haversineKm(actor.lat, actor.lng, row.lat, row.lng)
      score += 0.12 * Math.exp(-distKm / 4.0)
    }
    if (row.opening_hours && isOpenNow(row.opening_hours) === true) {
      score += 0.08
    }
    score += getDaypartBoost(row.category, row.name, now)
    // Giảm nhẹ điểm lặp với quán đã hiển thị/xem nhiều lần thay vì ẩn cứng 90 ngày
    const imp = impressionCounts?.get(row.id) ?? 0
    if (imp > 0) {
      score *= Math.pow(0.88, Math.min(imp, 5))
    }
    adjusted.set(row.id, score)
  }
  return adjusted
}
