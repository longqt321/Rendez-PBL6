import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import type { PlaceExplain, PlaceExplainFactor } from "@rendez/schema"
import { dataPath } from "../data-dir"

interface HeteroLightGcnArtifact {
  model: string
  dim: number
  actorEmbeddings: Record<string, number[]>
  placeEmbeddings: Record<string, number[]>
}

const MODELS_DIR = dataPath("models")

let lightGcnCache: HeteroLightGcnArtifact | null | undefined

function loadJson<T>(fileName: string): T | null {
  try {
    const filePath = join(MODELS_DIR, fileName)
    if (!existsSync(filePath)) return null
    return JSON.parse(readFileSync(filePath, "utf8")) as T
  } catch {
    return null
  }
}

export function getLightGcnModel(): HeteroLightGcnArtifact | null {
  if (lightGcnCache === undefined) {
    lightGcnCache = loadJson<HeteroLightGcnArtifact>("hetero-lightgcn.json")
  }
  return lightGcnCache
}

function sigmoid(x: number): number {
  const clamped = Math.max(-20, Math.min(20, x))
  return 1 / (1 + Math.exp(-clamped))
}

function dot(a: readonly number[], b: readonly number[]): number {
  let sum = 0
  const len = Math.min(a.length, b.length)
  for (let i = 0; i < len; i += 1) {
    sum += (a[i] ?? 0) * (b[i] ?? 0)
  }
  return sum
}

function normalizeFactors(raw: { label: string; score: number }[]): PlaceExplainFactor[] {
  const positive = raw.map((item) => ({
    label: item.label,
    score: Math.max(0.05, item.score),
  }))
  const total = positive.reduce((acc, item) => acc + item.score, 0) || 1
  const pcts = positive.map((item) => Math.round((item.score / total) * 100))
  const diff = 100 - pcts.reduce((acc, v) => acc + v, 0)
  if (pcts.length > 0 && diff !== 0) {
    pcts[0] = (pcts[0] ?? 0) + diff
  }
  return positive.map((item, idx) => ({ label: item.label, pct: pcts[idx] ?? 0 }))
}

export function scoreHeteroLightGcn(actorKey: string, placeId: string): number | null {
  const model = getLightGcnModel()
  if (!model) return null
  const uVec = model.actorEmbeddings[actorKey]
  const iVec = model.placeEmbeddings[placeId]
  if (!uVec || !iVec) return null
  return sigmoid(dot(uVec, iVec))
}

export function buildRecExplain(params: {
  strategy: "affinity" | "cold-start"
  graphScore: number | null
  contextScore: number
  trustScore: number
}): PlaceExplain {
  const factors = normalizeFactors(
    params.strategy === "affinity"
      ? [
          { label: "Cùng gu với bạn", score: params.graphScore ?? 0.35 },
          { label: "Gần bạn hoặc đang mở", score: params.contextScore },
          { label: "Được cộng đồng đánh giá tốt", score: params.trustScore },
        ]
      : [
          { label: "Phù hợp để khám phá", score: 0.45 },
          { label: "Được cộng đồng đánh giá tốt", score: params.trustScore },
          { label: "Thuận tiện khu vực", score: params.contextScore },
        ],
  )
  return {
    model: params.strategy === "affinity" ? "Gợi ý cá nhân hoá" : "Gợi ý cho người mới",
    summary:
      params.strategy === "affinity"
        ? "Dựa trên gu, lịch sử tương tác và vị trí của bạn"
        : "Những quán đa dạng, nhiều thông tin để bạn bắt đầu khám phá",
    factors,
  }
}
