import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import type { PlaceExplain, PlaceExplainFactor } from "@rendez/schema"

interface HeteroLightGcnArtifact {
  model: string
  dim: number
  actorEmbeddings: Record<string, number[]>
  placeEmbeddings: Record<string, number[]>
}

const MODELS_DIR = join(import.meta.dir, "..", "..", "..", "data", "models")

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
          { label: "Đồ thị người dùng–địa điểm–thuộc tính", score: params.graphScore ?? 0.35 },
          { label: "Bối cảnh & Khoảng cách", score: params.contextScore },
          { label: "Tin cậy cộng đồng", score: params.trustScore },
        ]
      : [
          { label: "Độ đầy đủ & Khám phá", score: 0.45 },
          { label: "Tin cậy cộng đồng", score: params.trustScore },
          { label: "Bối cảnh địa bàn", score: params.contextScore },
        ],
  )
  return {
    model: params.strategy === "affinity" ? "Heterogeneous-LightGCN" : "DES Cold-Start",
    summary:
      params.strategy === "affinity"
        ? "Lan truyền sở thích trên đồ thị 3 tầng"
        : "Ưu tiên độ đầy đủ hồ sơ & đa dạng loại hình",
    factors,
  }
}
