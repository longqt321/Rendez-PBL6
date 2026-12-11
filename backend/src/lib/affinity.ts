import { subDays } from "date-fns"
import { chunk } from "es-toolkit"
import { db, sql } from "./kysely"

export interface AffinityEvent {
  userId: string | null
  anonId: string | null
  placeId: string
  weight: number
  createdAt?: Date
}

export interface AffinityItem {
  id: string

  score: number
}

export interface ComputeItemItemOptions {
  topK?: number
  lambda?: number
  halfLifeDays?: number
  shrinkageBeta?: number
  now?: Date
}

const DEFAULT_TOP_K = 20
const DEFAULT_EASE_LAMBDA = 1000
const DEFAULT_HALF_LIFE_DAYS = 90

const CACHE_WINDOW_DAYS = 90

const INSERT_CHUNK_SIZE = 500

function actorKey(event: AffinityEvent): string | null {
  if (event.userId) return event.userId
  if (event.anonId) return `anon:${event.anonId}`
  return null
}

/**
 * Tính item-item affinity THUẦN (không I/O) — dễ test và dùng lại cho eval.
 *
 * Trả về Map placeId → danh sách place liên quan (score giảm dần). Place không
 * đồng xuất hiện với place nào khác sẽ KHÔNG có mặt trong Map (không phải mảng
 * rỗng) — nơi đọc cache phải coi "không có khoá" là "không có gợi ý".
 */
export function computeItemItem(
  events: readonly AffinityEvent[],
  opts: ComputeItemItemOptions = {},
): Map<string, AffinityItem[]> {
  const topK = opts.topK ?? DEFAULT_TOP_K
  if (!Number.isInteger(topK) || topK <= 0) {
    throw new Error(`topK phải là số nguyên dương, nhận ${topK}`)
  }

  // (1) Vector thô theo actor. Cùng một place lặp lại trong một actor thì cộng
  // dồn weight — "xem 3 lần" mạnh hơn "xem 1 lần" nhưng vẫn nằm trong 1 chiều.
  const rawVectors = new Map<string, Map<string, number>>()
  for (const event of events) {
    if (event.weight === 0) continue
    if (!Number.isFinite(event.weight)) continue
    const actor = actorKey(event)
    if (!actor) continue

    let vector = rawVectors.get(actor)
    if (!vector) {
      vector = new Map<string, number>()
      rawVectors.set(actor, vector)
    }
    vector.set(event.placeId, (vector.get(event.placeId) ?? 0) + event.weight)
  }

  // (2) Chuẩn hoá L2 từng vector actor. Vector toàn số 0 (weight dương và âm
  // triệt tiêu nhau) không mang hướng → bỏ, tránh chia cho 0.
  const normalizedVectors: Map<string, number>[] = []
  for (const vector of rawVectors.values()) {
    let sumSquares = 0
    for (const weight of vector.values()) sumSquares += weight * weight
    const norm = Math.sqrt(sumSquares)
    if (norm === 0) continue

    const normalized = new Map<string, number>()
    for (const [placeId, weight] of vector) normalized.set(placeId, weight / norm)
    normalizedVectors.push(normalized)
  }

  // (3) Tích vô hướng theo cặp place trong từng actor kèm tích luỹ bậc phổ biến từng place (itemNormSq) & số lần đồng xuất hiện (coCounts).
  const shrinkageBeta = opts.shrinkageBeta ?? 0
  const accumulators = new Map<string, Map<string, number>>()
  const coCounts = shrinkageBeta > 0 ? new Map<string, Map<string, number>>() : null
  const itemNormSq = new Map<string, number>()
  for (const vector of normalizedVectors) {
    const entries = [...vector]
    for (let i = 0; i < entries.length; i += 1) {
      const [placeA, weightA] = entries[i]!
      itemNormSq.set(placeA, (itemNormSq.get(placeA) ?? 0) + weightA * weightA)
      let row = accumulators.get(placeA)
      if (!row) {
        row = new Map<string, number>()
        accumulators.set(placeA, row)
      }
      let coRow = coCounts?.get(placeA)
      if (coCounts && !coRow) {
        coRow = new Map<string, number>()
        coCounts.set(placeA, coRow)
      }
      for (let j = 0; j < entries.length; j += 1) {
        if (i === j) continue
        const [placeB, weightB] = entries[j]!
        row.set(placeB, (row.get(placeB) ?? 0) + weightA * weightB)
        if (coRow) coRow.set(placeB, (coRow.get(placeB) ?? 0) + 1)
      }
    }
  }

  // (4) Item-Degree Cosine Damping + Bell-Koren Shrinkage (n_ij / (n_ij + beta)) để khử nhiễu trùng ngẫu nhiên.
  const result = new Map<string, AffinityItem[]>()
  for (const [placeId, row] of accumulators) {
    const normASq = itemNormSq.get(placeId) ?? 1
    const coRow = coCounts?.get(placeId)
    const items: AffinityItem[] = []
    for (const [relatedId, rawScore] of row) {
      if (relatedId === placeId) continue
      if (rawScore <= 0) continue
      const normBSq = itemNormSq.get(relatedId) ?? 1
      let damped = rawScore / Math.sqrt(Math.sqrt(normASq * normBSq))
      if (shrinkageBeta > 0 && coRow) {
        const nij = coRow.get(relatedId) ?? 0
        damped *= nij / (nij + shrinkageBeta)
      }
      items.push({ id: relatedId, score: damped })
    }
    if (items.length === 0) continue
    items.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))
    result.set(placeId, items.slice(0, topK))
  }

  return result
}

/**
 * Tính lại toàn bộ `affinity_cache` từ event 90 ngày gần nhất.
 *
 * Ghi theo kiểu "thay toàn bộ trong MỘT transaction": DELETE + INSERT nằm cùng
 * transaction nên reader (API gợi ý) không bao giờ thấy cache rỗng giữa chừng —
 * MVCC chỉ cho thấy dữ liệu cũ cho tới khi commit.
 *
 * Trả về số place đã ghi (place có ít nhất 1 place liên quan).
 */
/**
 * Giải hệ phương trình tuyến tính đối xứng xác định dương (SPD) A * X = I bằng phân rã Cholesky A = L * L^T.
 * Dùng Float64Array phẳng cho ma trận n×n (với n ≈ 552, bộ nhớ ~2.4MB, chạy ~25ms trên Bun).
 */
function invertSpdCholesky(a: Float64Array, n: number): Float64Array | null {
  const l = new Float64Array(n * n)
  for (let i = 0; i < n; i += 1) {
    const rowI = i * n
    for (let j = 0; j <= i; j += 1) {
      const rowJ = j * n
      let sum = a[rowI + j]!
      for (let k = 0; k < j; k += 1) {
        sum -= l[rowI + k]! * l[rowJ + k]!
      }
      if (i === j) {
        if (sum <= 1e-12) return null
        l[rowI + j] = Math.sqrt(sum)
      } else {
        l[rowI + j] = sum / l[rowJ + j]!
      }
    }
  }

  // Invert lower triangular L → L^{-1}
  const linv = new Float64Array(n * n)
  for (let i = 0; i < n; i += 1) {
    const diag = l[i * n + i]!
    linv[i * n + i] = 1 / diag
    for (let j = i + 1; j < n; j += 1) {
      let sum = 0
      const rowJ = j * n
      for (let k = i; k < j; k += 1) {
        sum -= l[rowJ + k]! * linv[k * n + i]!
      }
      linv[rowJ + i] = sum / l[rowJ + j]!
    }
  }

  // P = A^{-1} = L^{-T} * L^{-1}
  const inv = new Float64Array(n * n)
  for (let i = 0; i < n; i += 1) {
    for (let j = i; j < n; j += 1) {
      let sum = 0
      for (let k = j; k < n; k += 1) {
        const rowK = k * n
        sum += linv[rowK + i]! * linv[rowK + j]!
      }
      inv[i * n + j] = sum
      inv[j * n + i] = sum
    }
  }
  return inv
}

/**
 * EASE^R (Embarrassingly Shallow Autoencoders for Sparse Data — Steck, WWW 2019):
 *   G = X^T X + λ I,  P = G^{-1},  B = I - P · diag(1 / diag(P)),  diag(B) = 0.
 * Hỗ trợ time-decay (half-life 30 ngày) + log-damping ln(1 + s) trên implicit feedback.
 */
export function computeEaseR(
  events: readonly AffinityEvent[],
  opts: ComputeItemItemOptions = {},
): Map<string, AffinityItem[]> {
  const topK = opts.topK ?? DEFAULT_TOP_K
  const lambda = opts.lambda ?? DEFAULT_EASE_LAMBDA
  const halfLifeDays = opts.halfLifeDays ?? DEFAULT_HALF_LIFE_DAYS
  const nowMs = (opts.now ?? new Date()).getTime()
  const ln2 = Math.LN2

  const actorVectors = new Map<string, Map<string, number>>()
  const placeIndex = new Map<string, number>()
  const placeIds: string[] = []

  for (const event of events) {
    if (event.weight <= 0 || !Number.isFinite(event.weight)) continue
    const actor = actorKey(event)
    if (!actor) continue

    let decayed = event.weight
    if (event.createdAt) {
      const ageDays = Math.max(0, (nowMs - event.createdAt.getTime()) / 86_400_000)
      decayed *= Math.exp((-ln2 * ageDays) / halfLifeDays)
    }

    let vec = actorVectors.get(actor)
    if (!vec) {
      vec = new Map<string, number>()
      actorVectors.set(actor, vec)
    }
    vec.set(event.placeId, (vec.get(event.placeId) ?? 0) + decayed)

    if (!placeIndex.has(event.placeId)) {
      placeIndex.set(event.placeId, placeIds.length)
      placeIds.push(event.placeId)
    }
  }

  const n = placeIds.length
  if (n < 2) return new Map()
  // Bảo vệ RAM nếu catalog phát triển rất lớn (> 2500 quán fallback về sparse item-item).
  if (n > 2_500) return computeItemItem(events, opts)

  // G = X^T X + λ I (với log-damping w = ln(1 + sum))
  const g = new Float64Array(n * n)
  for (let i = 0; i < n; i += 1) {
    g[i * n + i] = lambda
  }

  for (const vec of actorVectors.values()) {
    const entries: [number, number][] = []
    for (const [pid, raw] of vec) {
      if (raw <= 0) continue
      const idx = placeIndex.get(pid)
      if (idx !== undefined) entries.push([idx, Math.log1p(raw)])
    }
    for (let a = 0; a < entries.length; a += 1) {
      const [i, wi] = entries[a]!
      const rowI = i * n
      g[rowI + i] = g[rowI + i]! + wi * wi
      for (let b = a + 1; b < entries.length; b += 1) {
        const [j, wj] = entries[b]!
        const prod = wi * wj
        g[rowI + j] = g[rowI + j]! + prod
        g[j * n + i] = g[j * n + i]! + prod
      }
    }
  }

  const p = invertSpdCholesky(g, n)
  if (!p) return computeItemItem(events, opts)

  // B[i, j] = -P[i, j] / P[j, j] với i != j
  const result = new Map<string, AffinityItem[]>()
  for (let i = 0; i < n; i += 1) {
    const items: AffinityItem[] = []
    const rowI = i * n
    for (let j = 0; j < n; j += 1) {
      if (i === j) continue
      const denom = p[j * n + j]!
      if (denom <= 1e-12) continue
      const score = -p[rowI + j]! / denom
      if (score > 1e-6) {
        items.push({ id: placeIds[j]!, score })
      }
    }
    if (items.length === 0) continue
    items.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))
    result.set(placeIds[i]!, items.slice(0, topK))
  }
  return result
}

export async function refreshAffinityCache(): Promise<number> {
  const since = subDays(new Date(), CACHE_WINDOW_DAYS)

  const rows = await db
    .selectFrom("interaction_events")
    .select([
      sql<string | null>`user_id::text`.as("user_id"),
      "anon_id",
      "place_id",
      "weight",
      "created_at",
    ])
    .where("created_at", ">=", since)
    .where("place_id", "is not", null)
    .where("weight", ">", 0)
    .where("event_type", "!=", "place_impression")
    .execute()

  const related = computeItemItem(
    rows
      .filter((row): row is typeof row & { place_id: string } => row.place_id !== null)
      .map((row) => ({
        userId: row.user_id,
        anonId: row.anon_id,
        placeId: row.place_id,
        weight: Number(row.weight),
        createdAt: row.created_at,
      })),
    { shrinkageBeta: 5 },
  )

  const entries = [...related]
  await db.transaction().execute(async (trx) => {
    await trx.deleteFrom("affinity_cache").execute()
    for (const batch of chunk(entries, INSERT_CHUNK_SIZE)) {
      await trx
        .insertInto("affinity_cache")
        .values(
          batch.map(([placeId, items]) => ({
            place_id: placeId,
            related: JSON.stringify(items),
            computed_at: new Date(),
          })),
        )
        .execute()
    }
  })

  return entries.length
}
