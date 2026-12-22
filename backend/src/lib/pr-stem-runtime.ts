import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import type { PlaceExplain, PlaceExplainFactor, TasteProfile } from "@rendez/schema"
import {
  DEFAULT_D,
  buildUserVector,
  loadPrStemModel,
  onboardingTokenStrings,
  scorePlaces,
  tokenIdFor,
  type PlaceScoreResult,
  type PrStemModel,
  type PrStemPlace,
  type TokenLabelEntry,
  type UserVector,
} from "./ai/pr-stem"
import { dataPath } from "./data-dir"

interface PlaceTokenArtifact {
  D: number
  places: PrStemPlace[]
  categoryMap?: Record<string, string>
}

export interface PrStemRuntime {
  model: PrStemModel
  places: PrStemPlace[]
  placeById: Map<string, PrStemPlace>
  labels: Map<number, string>
}

let runtimeCache: PrStemRuntime | null | undefined

function labelFields(entry: TokenLabelEntry): { id: number; label: string } | null {
  if (Array.isArray(entry)) {
    const id = Number(entry[0])
    if (Number.isInteger(id) && typeof entry[1] === "string") return { id, label: entry[1] }
    return null
  }
  if (typeof entry === "object" && entry !== null) {
    const record = entry as { tokenId?: number; id?: number; label?: string; token?: string }
    const id = record.tokenId ?? record.id
    const label = record.label ?? record.token
    if (typeof id === "number" && Number.isInteger(id) && typeof label === "string") {
      return { id, label }
    }
  }
  return null
}

function readTokenLabels(place: PrStemPlace, labels: Map<number, string>): void {
  const entries = place.token_labels ?? place.tokenLabels
  if (!entries) return
  for (const entry of entries) {
    const parsed = labelFields(entry)
    if (parsed) labels.set(parsed.id, parsed.label)
  }
}

export function resetPrStemRuntimeCache(): void {
  runtimeCache = undefined
}

export function loadPrStemRuntime(): PrStemRuntime | null {
  if (runtimeCache !== undefined) return runtimeCache
  try {
    const modelsDir = dataPath("models")
    const modelPath = join(modelsDir, "pr-stem.json")
    const tokensPath = join(modelsDir, "rendez-place-tokens.json")
    if (!existsSync(modelPath) || !existsSync(tokensPath)) {
      runtimeCache = null
      return runtimeCache
    }
    const model = loadPrStemModel(modelPath)
    const artifact = JSON.parse(readFileSync(tokensPath, "utf8")) as PlaceTokenArtifact
    if (!artifact || !Array.isArray(artifact.places)) {
      runtimeCache = null
      return runtimeCache
    }
    const places = artifact.places.map((place) => ({
      ...place,
      tokens: Array.isArray(place.tokens) ? place.tokens : [],
    }))
    const labels = new Map<number, string>()
    for (const place of places) readTokenLabels(place, labels)
    const placeById = new Map(places.map((place) => [place.id, place]))
    runtimeCache = { model, places, placeById, labels }
  } catch {
    runtimeCache = null
  }
  return runtimeCache
}

export function tokenTasteLabel(rawToken: string | null | undefined): string | null {
  if (!rawToken) return null
  if (rawToken === "cat:cafe") return "Cà phê"
  if (rawToken === "cat:restaurant") return "Món ngon"
  if (rawToken === "cat:bar") return "Bar"
  if (rawToken === "cat:dessert") return "Tráng miệng"
  if (rawToken === "cat:street-food") return "Ăn vặt"
  if (rawToken === "cat:bakery") return "Tiệm bánh"
  if (rawToken === "cat:entertainment") return "Vui chơi"
  if (rawToken.startsWith("price:")) {
    const level = rawToken.slice("price:".length)
    return level === "0" ? "Mức giá linh hoạt" : `Mức giá ${level}`
  }
  if (rawToken.startsWith("txt:")) {
    const word = rawToken.slice(4).trim()
    return word.length >= 2 ? word.charAt(0).toUpperCase() + word.slice(1) : null
  }
  return null
}

export function userVectorHasSignal(vector: UserVector): boolean {
  for (let i = 0; i < vector.values.length; i += 1) {
    if ((vector.values[i] ?? 0) > 0) return true
  }
  return false
}

export function userVectorSeedCount(vector: UserVector): number {
  let count = 0
  for (let i = 0; i < vector.values.length; i += 1) {
    if ((vector.values[i] ?? 0) > 0) count += 1
  }
  return count
}

export function buildTasteUserVector(
  taste: TasteProfile | null,
  seedTokenLists: readonly (readonly number[])[],
  seedWeights?: readonly number[],
  D?: number,
): UserVector {
  const dimension = D ?? DEFAULT_D
  const placeTokens: number[][] = []
  const weights: number[] = []
  if (taste && taste.vibes.length > 0) {
    const onboardingTokens = onboardingTokenStrings({
      category: taste.vibes,
      price: taste.priceLevel ?? undefined,
    })
    if (onboardingTokens.length > 0) {
      placeTokens.push(onboardingTokens.map((token) => tokenIdFor(token, dimension)))
      weights.push(2)
    }
  } else if (taste && taste.priceLevel !== null) {
    const onboardingTokens = onboardingTokenStrings({ price: taste.priceLevel })
    if (onboardingTokens.length > 0) {
      placeTokens.push(onboardingTokens.map((token) => tokenIdFor(token, dimension)))
      weights.push(2)
    }
  }
  for (let i = 0; i < seedTokenLists.length; i += 1) {
    const tokens = seedTokenLists[i] ?? []
    if (tokens.length === 0) continue
    const seen = new Set<number>()
    const valid: number[] = []
    for (const token of tokens) {
      if (!Number.isInteger(token) || token < 0 || token >= dimension) continue
      if (seen.has(token)) continue
      seen.add(token)
      valid.push(token)
    }
    if (valid.length === 0) continue
    placeTokens.push(valid)
    weights.push(seedWeights?.[i] ?? 1)
  }
  return buildUserVector({ placeTokens, weights, D: dimension })
}

export function scorePlacesWithRuntime(
  runtime: PrStemRuntime,
  userVector: UserVector,
): PlaceScoreResult[] {
  return scorePlaces(runtime.model, userVector, runtime.places)
}

function fallbackFactorLabels(placeId: string, runtime: PrStemRuntime): string[] {
  const place = runtime.placeById.get(placeId)
  if (!place) return []
  const entries = place.token_labels ?? place.tokenLabels ?? []
  const labels: string[] = []
  for (const entry of entries) {
    const parsed = labelFields(entry)
    if (!parsed) continue
    const mapped = tokenTasteLabel(parsed.label)
    if (mapped && !labels.includes(mapped)) labels.push(mapped)
    if (labels.length >= 3) break
  }
  return labels
}

export function buildPrStemExplain(
  result: PlaceScoreResult,
  runtime: PrStemRuntime,
  userVector?: UserVector | null,
): PlaceExplain {
  const chosen: { label: string; weight: number }[] = []
  if (userVector) {
    const place = runtime.placeById.get(result.id)
    if (place) {
      for (const tokenId of place.tokens) {
        const value = userVector.values[tokenId] ?? 0
        if (value <= 0) continue
        const rawLabel = runtime.labels.get(tokenId)
        const label = tokenTasteLabel(rawLabel)
        if (!label || chosen.some((entry) => entry.label === label)) continue
        chosen.push({ label, weight: value })
        if (chosen.length >= 3) break
      }
    }
  }
  if (chosen.length === 0) {
    const contributions = result.topContributions
      .map((item) => {
        const rawLabel = runtime.labels.get(item.tokenId) ?? item.token
        const label = tokenTasteLabel(rawLabel)
        if (!label) return null
        const weight = Math.abs(item.additive) > 0 ? Math.abs(item.additive) : Math.abs(item.total)
        return { label, weight }
      })
      .filter((item): item is { label: string; weight: number } => item !== null && item.weight > 0)
    for (const item of contributions) {
      if (chosen.some((entry) => entry.label === item.label)) continue
      chosen.push(item)
      if (chosen.length >= 3) break
    }
  }
  if (chosen.length === 0) {
    for (const label of fallbackFactorLabels(result.id, runtime)) {
      chosen.push({ label, weight: 1 })
      if (chosen.length >= 3) break
    }
  }

  const total = chosen.reduce((sum, item) => sum + item.weight, 0)
  const factors: PlaceExplainFactor[] =
    chosen.length === 0
      ? [{ label: "Gu của bạn", pct: 100 }]
      : chosen.map((item) => ({
          label: item.label,
          pct: Math.max(1, Math.round((item.weight / (total || 1)) * 100)),
        }))
  if (factors.length > 0) {
    const diff = 100 - factors.reduce((sum, item) => sum + item.pct, 0)
    factors[0]!.pct = Math.max(0, factors[0]!.pct + diff)
  }

  const summaryLabels = chosen.map((item) => item.label)
  return {
    model: "PR-STEM v2",
    summary:
      summaryLabels.length > 0
        ? `Hợp gu: ${summaryLabels.join(", ")}`
        : "Hợp gu theo hồ sơ sở thích của bạn",
    factors,
  }
}
