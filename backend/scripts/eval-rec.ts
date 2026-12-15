
import { writeFileSync } from "node:fs"
import { join } from "node:path"
import {
  computeEaseR,
  computeItemItem,
  type AffinityEvent,
  type AffinityItem,
} from "../src/lib/affinity"
import { mulberry32, pairedBootstrap, score } from "../src/lib/eval-metrics"
import { prisma } from "../src/lib/prisma"


const MIN_POSITIVE_EVENTS = 5


const MAX_K = 20


const BOOTSTRAP_ITERATIONS = 10_000
const SEED = 42

interface EventRow {
  actor: string
  place_id: string
  weight: number
  created_at: Date
}

interface UserMetrics {
  recall5: number
  recall10: number
  recall20: number
  ndcg10: number
  mrr: number
}

interface MethodResult {
  name: string

  perUser: Map<string, UserMetrics>
}

function mean(values: number[]): number {
  if (values.length === 0) return 0
  return values.reduce((sum, value) => sum + value, 0) / values.length
}


function recallAt(ids: string[], relevant: string, k: number): number {
  return ids.slice(0, k).includes(relevant) ? 1 : 0
}


function fnv1a(text: string): number {
  let hash = 0x811c9dc5
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.codePointAt(i) ?? 0
    hash = Math.imul(hash, 0x01000193)
  }
  return hash >>> 0
}


function seededShuffle<T>(items: readonly T[], rng: () => number): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1))
    const swap = out[i]!
    out[i] = out[j]!
    out[j] = swap
  }
  return out
}


function toAffinityEvent(
  actor: string,
  placeId: string,
  weight: number,
  createdAt?: Date,
): AffinityEvent {
  return actor.startsWith("anon:")
    ? { userId: null, anonId: actor.slice("anon:".length), placeId, weight, createdAt }
    : { userId: actor, anonId: null, placeId, weight, createdAt }
}

function metricsFor(ranked: string[], relevant: string): UserMetrics {


  const graded = score(ranked, { [relevant]: 2 })
  return {
    recall5: recallAt(ranked, relevant, 5),
    recall10: recallAt(ranked, relevant, 10),
    recall20: recallAt(ranked, relevant, 20),
    ndcg10: graded.ndcg10,
    mrr: graded.mrr,
  }
}


function rankByAffinity(seen: ReadonlySet<string>, related: Map<string, AffinityItem[]>): string[] {
  const scores = new Map<string, number>()
  for (const placeId of seen) {
    for (const item of related.get(placeId) ?? []) {
      if (seen.has(item.id)) continue
      scores.set(item.id, (scores.get(item.id) ?? 0) + item.score)
    }
  }
  return [...scores]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, MAX_K)
    .map(([id]) => id)
}


const COLUMN_WIDTHS = [8, 8, 8, 9, 8] as const

function formatRow(name: string, values: number[]): string {
  const cells = values.map((value, index) => value.toFixed(3).padStart(COLUMN_WIDTHS[index] ?? 8))
  return `  ${name.padEnd(12)}${cells.join("")}`
}

function formatHeader(labels: readonly string[]): string {
  const cells = labels.map((label, index) => label.padStart(COLUMN_WIDTHS[index] ?? 8))
  return `  ${"method".padEnd(12)}${cells.join("")}`
}

async function main(): Promise<void> {
  const rows = await prisma.$queryRaw<EventRow[]>`
    SELECT coalesce(user_id::text, 'anon:' || anon_id) AS actor,
           place_id,
           weight,
           created_at
    FROM interaction_events
    WHERE place_id IS NOT NULL
      AND weight > 0
      AND (user_id IS NOT NULL OR anon_id IS NOT NULL)
    ORDER BY actor, created_at, id
  `

  const byActor = new Map<string, EventRow[]>()
  const universe = new Set<string>()
  for (const row of rows) {
    universe.add(row.place_id)
    const list = byActor.get(row.actor)
    if (list) list.push(row)
    else byActor.set(row.actor, [row])
  }


  const trainEvents: AffinityEvent[] = []
  const testByActor = new Map<string, string>()
  const seenByActor = new Map<string, Set<string>>()
  let identified = 0
  let anonymous = 0
  let skippedSeen = 0

  for (const [actor, events] of byActor) {
    if (events.length < MIN_POSITIVE_EVENTS) continue

    const test = events[events.length - 1]!
    const train = events.slice(0, -1)
    const seen = new Set(train.map((event) => event.place_id))
    if (seen.has(test.place_id)) {
      skippedSeen += 1
      continue
    }

    testByActor.set(actor, test.place_id)
    seenByActor.set(actor, seen)
    for (const event of train) {
      trainEvents.push(toAffinityEvent(actor, event.place_id, event.weight, event.created_at))
    }
    if (actor.startsWith("anon:")) anonymous += 1
    else identified += 1
  }

  const evalActors = [...testByActor.keys()].sort((a, b) => a.localeCompare(b))
  const catalog = [...universe].sort((a, b) => a.localeCompare(b))

  console.log("=== Split leave-one-out ===")
  console.log(`  event dương đọc từ DB : ${rows.length}`)
  console.log(`  actor trong log       : ${byActor.size}`)
  console.log(
    `  actor vào tập eval    : ${evalActors.length} (định danh ${identified}, ẩn danh ${anonymous})`,
  )
  console.log(`  actor bị bỏ (test đã có trong train): ${skippedSeen}`)
  console.log(`  place trong catalog   : ${catalog.length}`)
  console.log(`  event train           : ${trainEvents.length}`)
  console.log(`  event test            : ${testByActor.size}`)

  if (evalActors.length === 0) {
    console.log(
      `\nCẢNH BÁO: chưa có actor nào đạt ≥ ${MIN_POSITIVE_EVENTS} event dương — bảng dưới đây toàn 0.`,
    )
  }


  const popularityScore = new Map<string, number>()
  for (const event of trainEvents) {
    popularityScore.set(event.placeId, (popularityScore.get(event.placeId) ?? 0) + event.weight)
  }
  const popularityRanked = [...popularityScore]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([placeId]) => placeId)

  const related = computeItemItem(trainEvents, { topK: MAX_K })
  const relatedShrinkage = computeItemItem(trainEvents, { topK: MAX_K, shrinkageBeta: 5 })
  const relatedEase = computeEaseR(trainEvents, { topK: MAX_K })

  const randomResult: MethodResult = { name: "random", perUser: new Map() }
  const popularityResult: MethodResult = { name: "popularity", perUser: new Map() }
  const itemItemResult: MethodResult = { name: "item-item", perUser: new Map() }
  const shrinkageResult: MethodResult = { name: "shrinkage-5", perUser: new Map() }
  const easeResult: MethodResult = { name: "ease-r", perUser: new Map() }

  const results = [randomResult, popularityResult, itemItemResult, shrinkageResult, easeResult]

  for (const actor of evalActors) {
    const relevant = testByActor.get(actor)!
    const seen = seenByActor.get(actor)!

    const randomRanked = seededShuffle(
      catalog.filter((placeId) => !seen.has(placeId)),
      mulberry32(SEED + fnv1a(actor)),
    )
    randomResult.perUser.set(actor, metricsFor(randomRanked, relevant))

    const popularRanked = popularityRanked.filter((placeId) => !seen.has(placeId))
    popularityResult.perUser.set(actor, metricsFor(popularRanked, relevant))

    itemItemResult.perUser.set(actor, metricsFor(rankByAffinity(seen, related), relevant))
    shrinkageResult.perUser.set(actor, metricsFor(rankByAffinity(seen, relatedShrinkage), relevant))
    easeResult.perUser.set(actor, metricsFor(rankByAffinity(seen, relatedEase), relevant))
  }


  const metricKeys: (keyof UserMetrics)[] = ["recall5", "recall10", "recall20", "ndcg10", "mrr"]
  console.log("\n=== So sánh (trung bình trên actor) ===")
  console.log(formatHeader(["R@5", "R@10", "R@20", "NDCG@10", "MRR"]))
  for (const result of results) {
    const values = metricKeys.map((key) =>
      mean(evalActors.map((actor) => result.perUser.get(actor)![key])),
    )
    console.log(formatRow(result.name, values))
  }


  console.log(
    `\n=== Paired bootstrap vs item-item (NDCG@10, ${BOOTSTRAP_ITERATIONS} vòng, seed ${SEED}) ===`,
  )
  console.log(
    `  ${"baseline".padEnd(12)}${"Δ mean".padStart(9)}${"CI95".padStart(20)}${"p".padStart(9)}`,
  )
  const significance: { baseline: string; meanDelta: number; ci95: string; p: number }[] = []
  for (const baseline of [randomResult, popularityResult]) {
    const diffs = evalActors.map(
      (actor) => itemItemResult.perUser.get(actor)!.ndcg10 - baseline.perUser.get(actor)!.ndcg10,
    )
    const bootstrap = pairedBootstrap(diffs, BOOTSTRAP_ITERATIONS, SEED)
    const ci = `[${bootstrap.ciLow.toFixed(3)}, ${bootstrap.ciHigh.toFixed(3)}]`
    console.log(
      `  ${baseline.name.padEnd(12)}${bootstrap.meanDelta.toFixed(3).padStart(9)}${ci.padStart(20)}${bootstrap.pOneSided.toFixed(3).padStart(9)}`,
    )
    significance.push({
      baseline: baseline.name,
      meanDelta: Number(bootstrap.meanDelta.toFixed(4)),
      ci95: ci,
      p: Number(bootstrap.pOneSided.toFixed(4)),
    })
  }


  const summary = Object.fromEntries(
    results.map((result) => {
      const avg = (f: (m: UserMetrics) => number): number =>
        Number(mean(evalActors.map((actor) => f(result.perUser.get(actor)!))).toFixed(4))
      return [
        result.name,
        {
          recall5: avg((m) => m.recall5),
          recall10: avg((m) => m.recall10),
          recall20: avg((m) => m.recall20),
          ndcg10: avg((m) => m.ndcg10),
          mrr: avg((m) => m.mrr),
        },
      ]
    }),
  )
  const baselineOut = {
    runAt: new Date().toISOString(),
    dataset: process.env["EVAL_DATASET_LABEL"] ?? "db",
    split: {
      evalActors: evalActors.length,
      trainEvents: trainEvents.length,
      catalog: catalog.length,
    },
    methods: summary,
    significance,
  }
  const outFile = join(import.meta.dir, "..", "data", "eval", "rec-eval-baseline.json")
  writeFileSync(outFile, `${JSON.stringify(baselineOut, null, 2)}\n`)
  console.log(`\nĐã ghi ${outFile}`)
}

try {
  await main()
} catch (error: unknown) {
  console.error("eval-rec lỗi:", error)
  process.exitCode = 1
} finally {
  await prisma.$disconnect()
}
