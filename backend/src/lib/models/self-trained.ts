import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import type { PlaceExplain, PlaceExplainFactor } from "@rendez/schema"

interface HeteroLightGcnArtifact {
  model: string
  dim: number
  alphaRel: number
  layerBetas: number[]
  actorEmbeddings: Record<string, number[]>
  placeEmbeddings: Record<string, number[]>
}

interface GatedLtrArtifact {
  model: string
  features: string[]
  gateWeights: number[]
  gateBias: number
  entityWeights: number[]
  semanticWeights: number[]
}

const MODELS_DIR = join(import.meta.dir, "..", "..", "..", "data", "models")

let lightGcnCache: HeteroLightGcnArtifact | null | undefined
let gatedLtrCache: GatedLtrArtifact | null | undefined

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

export function getGatedLtrModel(): GatedLtrArtifact | null {
  if (gatedLtrCache === undefined) {
    gatedLtrCache = loadJson<GatedLtrArtifact>("gated-ltr.json")
  }
  return gatedLtrCache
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

export function scoreGatedLtr(
  queryMeta: readonly number[],
  feats: readonly number[],
): { score: number; gate: number; explain: PlaceExplain } | null {
  const model = getGatedLtrModel()
  if (!model) return null

  const gate = sigmoid(dot(model.gateWeights, queryMeta) + model.gateBias)
  const entityScore = dot(model.entityWeights, feats)
  const semanticScore = dot(model.semanticWeights, feats)
  const rawScore = gate * entityScore + (1 - gate) * semanticScore
  const score = sigmoid(rawScore)

  const entitySignal =
    Math.abs((feats[2] ?? 0) * 3 + (feats[3] ?? 0) * 2 + (feats[4] ?? 0) + (feats[5] ?? 0) * 2) *
    gate
  const semanticSignal =
    ((feats[0] ?? 0) + (feats[6] ?? 0) * 0.8 + (feats[7] ?? 0) * 0.5) * (1 - gate)
  const trustSignal = (feats[8] ?? 0) * 0.8 + (feats[9] ?? 0) * 0.2

  const factors = normalizeFactors([
    { label: "Khớp tên & từ khoá", score: entitySignal },
    { label: "Ngữ nghĩa & thẻ món", score: semanticSignal },
    { label: "Độ tin cậy & hồ sơ", score: trustSignal },
  ])

  const dominant = gate >= 0.5 ? "Chuyên gia Thực thể/Tên" : "Chuyên gia Ngữ nghĩa"
  return {
    score,
    gate,
    explain: {
      model: "Intent-Conditioned Gated LTR",
      summary: `${dominant} (cổng ${(gate * 100).toFixed(0)}%)`,
      factors,
    },
  }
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
          { label: "Đồ thị Hetero-Geo-LightGCN", score: params.graphScore ?? 0.35 },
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
    model: params.strategy === "affinity" ? "Hetero-Geo-LightGCN" : "DES Cold-Start",
    summary:
      params.strategy === "affinity"
        ? "Lan truyền sở thích trên đồ thị 3 tầng"
        : "Ưu tiên độ đầy đủ hồ sơ & đa dạng loại hình",
    factors,
  }
}
