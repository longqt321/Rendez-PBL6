import { readFileSync } from "node:fs"

export type NumericArray = ArrayLike<number>

export interface PrStemWeighting {
  idf?: boolean
  lengthNorm?: boolean
}

export interface PrStemModel {
  model: "PR-STEM"
  version: number
  D: number
  rank: number
  temperature: number
  weighting?: PrStemWeighting
  prior: { bias: number; w: NumericArray }
  personal: {
    bias: number
    w: NumericArray
    idf?: NumericArray
    A: NumericArray[]
    B: NumericArray[]
  }
  training?: unknown
}

export interface LatLng {
  lat: number
  lng: number
}

export interface PlaceTextInput {
  name?: string | null
  category?: string | null
  schemaType?: string | null
  description?: string | null
  tags?: string | string[] | null
  priceLevel?: string | number | null
  openingHours?: string | null
  lat?: number | null
  lng?: number | null
  center?: LatLng | null
  D?: number
}

export interface UserOnboarding {
  category?: string | string[] | null
  vibes?: string | string[] | null
  price?: string | number | null
  district?: string | string[] | null
  schemaType?: string | string[] | null
}

export interface BuildUserVectorInput {
  onboarding?: UserOnboarding | null
  placeTokens?: number[][] | null
  weights?: number[] | null
  D?: number
}

export interface UserVector {
  D: number
  values: Float64Array
}

export interface UpdateUserVectorOptions {
  renormalize?: boolean
}

export type TokenLabelEntry =
  readonly [number, string] | { tokenId?: number; id?: number; label?: string; token?: string }

export interface PrStemPlace {
  id: string
  tokens: readonly number[]
  token_labels?: readonly TokenLabelEntry[]
  tokenLabels?: readonly TokenLabelEntry[]
  [key: string]: unknown
}

export type TokenLabelSource =
  readonly TokenLabelEntry[] | ReadonlyMap<number, string> | Readonly<Record<number, string>>

export interface TokenContribution {
  tokenId: number
  token: string
  prior: number
  additive: number
  lowRank: number
  total: number
}

export interface ScoreComponents {
  prior: number
  additive: number
  lowRank: number
}

export interface PlaceScoreResult {
  id: string
  score: number
  logit: number
  prior: number
  additive: number
  lowRank: number
  components: ScoreComponents
  topContributions: TokenContribution[]
}

export interface ExplainScoreResult {
  components: ScoreComponents
  logit: number
  score: number
  topContributions: TokenContribution[]
}

export type GroupAggregationMode = "average" | "least-misery"

export interface GroupAggregationResult {
  vector: UserVector
  conflictScore: number
}

export const DEFAULT_D = 8192
export const RENDEZ_CATEGORY_SCHEMA_MAP: Readonly<Record<string, string>> = {
  cafe: "CafeOrCoffeeShop",
  restaurant: "Restaurant",
  bar: "BarOrPub",
  bakery: "Bakery",
  dessert: "DessertShop",
  "street-food": "FastFoodRestaurant",
  entertainment: "EntertainmentBusiness",
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function requireFiniteNumber(value: unknown, path: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(path + " must be a finite number")
  }
  return value
}

function requirePositiveInteger(value: unknown, path: string): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value <= 0) {
    throw new Error(path + " must be a positive integer")
  }
  return value
}

function toFloat64Vector(value: unknown, length: number, path: string): Float64Array {
  if (!Array.isArray(value) && !(value instanceof Float64Array)) {
    throw new Error(path + " must be an array of numbers")
  }
  if (value.length !== length) {
    throw new Error(path + " must have length " + String(length))
  }
  const out = new Float64Array(length)
  for (let i = 0; i < length; i++) {
    out[i] = requireFiniteNumber(value[i], path + "[" + String(i) + "]")
  }
  return out
}

export function loadPrStemModel(pathOrObject: unknown): PrStemModel {
  let raw: unknown = pathOrObject
  if (typeof pathOrObject === "string") {
    let text: string
    try {
      text = readFileSync(pathOrObject, "utf8")
    } catch (error) {
      throw new Error("failed to read PR-STEM model at " + pathOrObject + ": " + String(error), {
        cause: error,
      })
    }
    try {
      raw = JSON.parse(text)
    } catch (error) {
      throw new Error("invalid PR-STEM model JSON at " + pathOrObject + ": " + String(error), {
        cause: error,
      })
    }
  }
  if (!isRecord(raw)) {
    throw new Error("model must be a JSON object")
  }
  if (raw.model !== "PR-STEM") {
    throw new Error("model must equal PR-STEM")
  }
  if (raw.version !== 1 && raw.version !== 2) {
    throw new Error("version must equal 1 or 2")
  }
  const D = requirePositiveInteger(raw.D, "D")
  if (typeof raw.rank !== "number" || !Number.isInteger(raw.rank) || raw.rank < 0) {
    throw new Error("rank must be a non-negative integer")
  }
  const normalizedRank = raw.rank
  const temperature = requireFiniteNumber(raw.temperature, "temperature")
  if (temperature <= 0) {
    throw new Error("temperature must be > 0")
  }
  if (!isRecord(raw.prior)) {
    throw new Error("prior must be an object")
  }
  if (!isRecord(raw.personal)) {
    throw new Error("personal must be an object")
  }
  const priorBias = requireFiniteNumber(raw.prior.bias, "prior.bias")
  const priorW = toFloat64Vector(raw.prior.w, D, "prior.w")
  const personalBias = requireFiniteNumber(raw.personal.bias, "personal.bias")
  const personalW = toFloat64Vector(raw.personal.w, D, "personal.w")
  let idf: Float64Array | undefined
  if (raw.personal.idf !== undefined && raw.personal.idf !== null) {
    idf = toFloat64Vector(raw.personal.idf, D, "personal.idf")
  }
  let weighting: PrStemWeighting | undefined
  if (raw.weighting !== undefined) {
    if (!isRecord(raw.weighting)) {
      throw new Error("weighting must be an object")
    }
    weighting = {
      idf: raw.weighting.idf === true,
      lengthNorm: raw.weighting.lengthNorm === true,
    }
  }
  if (!Array.isArray(raw.personal.A)) {
    throw new Error("personal.A must be an array")
  }
  if (!Array.isArray(raw.personal.B)) {
    throw new Error("personal.B must be an array")
  }
  if (raw.personal.A.length !== normalizedRank) {
    throw new Error("personal.A must have rank rows")
  }
  if (raw.personal.B.length !== normalizedRank) {
    throw new Error("personal.B must have rank rows")
  }
  const A: Float64Array[] = []
  const B: Float64Array[] = []
  for (let k = 0; k < normalizedRank; k++) {
    A.push(toFloat64Vector(raw.personal.A[k], D, "personal.A[" + String(k) + "]"))
    B.push(toFloat64Vector(raw.personal.B[k], D, "personal.B[" + String(k) + "]"))
  }
  return {
    model: "PR-STEM",
    version: raw.version,
    D,
    rank: normalizedRank,
    temperature,
    weighting,
    prior: { bias: priorBias, w: priorW },
    personal: { bias: personalBias, w: personalW, idf, A, B },
    training: raw.training,
  }
}

const encoder = new TextEncoder()
const WORD_RE = /[\p{L}\p{N}]+/gu

export function fnv1a32(text: string): number {
  const bytes = encoder.encode(text)
  let h = 2166136261
  for (const b of bytes) {
    h ^= b
    h = Math.imul(h, 16777619) >>> 0
  }
  return h >>> 0
}

export function tokenIdFor(token: string, D = DEFAULT_D): number {
  if (!Number.isInteger(D) || D <= 0) {
    throw new Error("D must be a positive integer")
  }
  return fnv1a32(token) % D
}

function extractWords(text: string): string[] {
  const matches = text.toLowerCase().match(WORD_RE)
  return matches ?? []
}

function toStringList(value: string | string[] | null | undefined): string[] {
  if (typeof value === "string") {
    return value.trim() ? [value] : []
  }
  if (Array.isArray(value)) {
    return value.filter((item) => typeof item === "string" && item.trim().length > 0)
  }
  return []
}

function stripSchemaPrefix(value: string): string {
  return value
    .trim()
    .replace(/^schema:/i, "")
    .toLowerCase()
}

function normalizeCategory(value: string): string {
  return value.trim().toLowerCase()
}

export function parsePriceLevel(value: string | number | null | undefined): number {
  if (value === null || value === undefined) return 0
  if (typeof value === "number") {
    if (!Number.isFinite(value) || value <= 0) return 0
    return Math.min(3, Math.max(1, Math.round(value)))
  }
  const text = value.trim().toLowerCase()
  if (!text) return 0
  if (/^\$+$/.test(text)) return Math.min(3, text.length)
  const numeric = Number(text)
  if (Number.isFinite(numeric)) {
    if (numeric <= 0) return 0
    return Math.min(3, Math.max(1, Math.round(numeric)))
  }
  const dollars = (text.match(/\$/g) ?? []).length
  if (dollars > 0) return Math.min(3, dollars)
  if (/free|mien phi|miễn phí/.test(text)) return 0
  if (/cheap|budget|low|inexpensive|re/.test(text)) return 1
  if (/moderate|mid|medium|standard|trung binh|trung bình/.test(text)) return 2
  if (/expensive|upscale|premium|luxury|high|fine/.test(text)) return 3
  return 0
}

function classifyHours(value: string | null | undefined): string | null {
  if (typeof value !== "string") return null
  const text = value.trim()
  if (!text) return null
  const lower = text.toLowerCase()
  if (
    /24\s*\/\s*7|24\s*hours?|always\s*open|all\s*day|open\s*24|00:00\s*[-–]\s*(?:24:00|00:00)/.test(
      lower,
    )
  ) {
    return "always_open"
  }
  const hasTime = /\d{1,2}:\d{2}/.test(text)
  const lateKeyword = /late|night|khuya/.test(lower)
  if (!hasTime && !lateKeyword) return null
  const rangeRe = /(\d{1,2})(?::(\d{2}))?\s*[-–]\s*(\d{1,2})(?::(\d{2}))?/g
  let hasRange = false
  let late = false
  for (const match of text.matchAll(rangeRe)) {
    const endHour = Number.parseInt(match[3] ?? "", 10)
    if (!Number.isFinite(endHour)) continue
    hasRange = true
    if (endHour >= 22 || endHour === 24 || endHour < 5) late = true
  }
  if (!hasRange) return lateKeyword ? "late" : null
  return late || lateKeyword ? "late" : "normal"
}

function roundGeoCell(value: number): number {
  const rounded = Math.round(value / 0.02) * 0.02
  return Math.abs(rounded) < 0.005 ? 0 : rounded
}

function formatGeoCell(value: number): string {
  const fixed = roundGeoCell(value).toFixed(2)
  return fixed === "-0.00" ? "0.00" : fixed
}

function haversineKm(a: LatLng, b: LatLng): number {
  const toRad = Math.PI / 180
  const dLat = (b.lat - a.lat) * toRad
  const dLng = (b.lng - a.lng) * toRad
  const lat1 = a.lat * toRad
  const lat2 = b.lat * toRad
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2
  return 2 * 6371.0088 * Math.asin(Math.min(1, Math.sqrt(s)))
}

function distanceBand(km: number): number {
  if (km < 1) return 0
  if (km < 3) return 1
  if (km < 8) return 2
  return 3
}

export function tokenizePlaceStrings(input: PlaceTextInput): string[] {
  const tokens: string[] = []
  const categories = toStringList(input.category)
  for (const category of categories) {
    const normalized = normalizeCategory(category)
    if (normalized) tokens.push("cat:" + normalized)
  }
  const schemaTypes = toStringList(input.schemaType)
  if (schemaTypes.length === 0) {
    for (const category of categories) {
      const mapped = RENDEZ_CATEGORY_SCHEMA_MAP[normalizeCategory(category)]
      if (mapped) schemaTypes.push(mapped)
    }
  }
  for (const schemaType of schemaTypes) {
    const normalized = stripSchemaPrefix(schemaType)
    if (normalized) tokens.push("schema:" + normalized)
  }
  tokens.push("price:" + String(parsePriceLevel(input.priceLevel)))
  const hours = classifyHours(input.openingHours)
  if (hours) tokens.push("hours:" + hours)
  const lat = input.lat
  const lng = input.lng
  if (
    typeof lat === "number" &&
    Number.isFinite(lat) &&
    typeof lng === "number" &&
    Number.isFinite(lng)
  ) {
    tokens.push("geo:" + formatGeoCell(lat) + ":" + formatGeoCell(lng))
    const center = input.center
    if (
      center &&
      typeof center.lat === "number" &&
      Number.isFinite(center.lat) &&
      typeof center.lng === "number" &&
      Number.isFinite(center.lng)
    ) {
      tokens.push("dcenter:" + String(distanceBand(haversineKm({ lat, lng }, center))))
    }
  }
  const txtSeen = new Set<string>()
  const txtTokens: string[] = []
  const textSources: string[] = []
  if (typeof input.name === "string") textSources.push(input.name)
  if (typeof input.description === "string") textSources.push(input.description)
  for (const category of categories) textSources.push(category)
  for (const schemaType of schemaTypes) textSources.push(stripSchemaPrefix(schemaType))
  for (const tag of toStringList(input.tags)) textSources.push(tag)
  for (const source of textSources) {
    for (const word of extractWords(source)) {
      if (word.length < 2 || txtSeen.has(word)) continue
      txtSeen.add(word)
      txtTokens.push("txt:" + word)
      if (txtTokens.length >= 40) break
    }
    if (txtTokens.length >= 40) break
  }
  tokens.push(...txtTokens)
  return [...new Set(tokens)]
}

export function tokenizePlaceText(input: PlaceTextInput, D = input.D ?? DEFAULT_D): number[] {
  if (!Number.isInteger(D) || D <= 0) {
    throw new Error("D must be a positive integer")
  }
  const ids = new Set<number>()
  for (const token of tokenizePlaceStrings(input)) {
    ids.add(tokenIdFor(token, D))
  }
  return [...ids]
}

function normalizeL1(values: Float64Array): number {
  let sum = 0
  for (let i = 0; i < values.length; i++) {
    const v = values[i] ?? 0
    if (v > 0) sum += v
  }
  if (sum > 0) {
    for (let i = 0; i < values.length; i++) {
      values[i] = (values[i] ?? 0) / sum
    }
  }
  return sum
}

function validateTokenId(tokenId: number, D: number): void {
  if (!Number.isInteger(tokenId) || tokenId < 0 || tokenId >= D) {
    throw new Error("token id out of range: " + String(tokenId))
  }
}

export function onboardingTokenStrings(onboarding: UserOnboarding): string[] {
  const tokens = new Set<string>()
  for (const category of toStringList(onboarding.category)) {
    const normalized = normalizeCategory(category)
    if (normalized) tokens.add("cat:" + normalized)
  }
  for (const schemaType of toStringList(onboarding.schemaType)) {
    const normalized = stripSchemaPrefix(schemaType)
    if (normalized) tokens.add("schema:" + normalized)
  }
  for (const vibe of toStringList(onboarding.vibes)) {
    for (const word of extractWords(vibe)) {
      if (word.length >= 2) tokens.add("txt:" + word)
    }
  }
  if (onboarding.price !== null && onboarding.price !== undefined && onboarding.price !== "") {
    tokens.add("price:" + String(parsePriceLevel(onboarding.price)))
  }
  for (const district of toStringList(onboarding.district)) {
    for (const word of extractWords(district)) {
      if (word.length >= 2) tokens.add("txt:" + word)
    }
  }
  return [...tokens]
}

export function buildUserVector(input: BuildUserVectorInput): UserVector {
  const D = input.D ?? DEFAULT_D
  if (!Number.isInteger(D) || D <= 0) {
    throw new Error("D must be a positive integer")
  }
  const values = new Float64Array(D)
  if (input.onboarding) {
    for (const token of onboardingTokenStrings(input.onboarding)) {
      const id = tokenIdFor(token, D)
      values[id] = (values[id] ?? 0) + 1
    }
  }
  const placeTokens = input.placeTokens ?? []
  const weights = input.weights
  for (let i = 0; i < placeTokens.length; i++) {
    const weight = weights ? (weights[i] ?? 1) : 1
    if (!Number.isFinite(weight)) {
      throw new Error("weight must be finite")
    }
    if (weight < 0) {
      throw new Error("weight must be non-negative")
    }
    const seen = new Set<number>()
    for (const tokenId of placeTokens[i] ?? []) {
      validateTokenId(tokenId, D)
      if (seen.has(tokenId)) continue
      seen.add(tokenId)
      values[tokenId] = (values[tokenId] ?? 0) + weight
    }
  }
  normalizeL1(values)
  return { D, values }
}

export function updateUserVector(
  userVector: UserVector,
  placeTokens: readonly number[],
  deltaWeight: number,
  options: UpdateUserVectorOptions = {},
): UserVector {
  if (!Number.isFinite(deltaWeight)) {
    throw new Error("deltaWeight must be finite")
  }
  if (userVector.values.length !== userVector.D) {
    throw new Error("user vector length mismatch")
  }
  const next = new Float64Array(userVector.values)
  const seen = new Set<number>()
  for (const tokenId of placeTokens) {
    validateTokenId(tokenId, userVector.D)
    if (seen.has(tokenId)) continue
    seen.add(tokenId)
    const updated = (next[tokenId] ?? 0) + deltaWeight
    next[tokenId] = updated < 0 ? 0 : updated
  }
  if (options.renormalize ?? true) normalizeL1(next)
  return { D: userVector.D, values: next }
}

const TOP_CONTRIBUTIONS = 5

function sigmoid(z: number): number {
  if (z >= 0) return 1 / (1 + Math.exp(-z))
  const e = Math.exp(z)
  return e / (1 + e)
}

function labelsToMap(
  entries?: readonly TokenLabelEntry[],
  extra?: TokenLabelSource,
): Map<number, string> | null {
  if (!entries || entries.length === 0) {
    if (!extra) return null
  }
  const map = new Map<number, string>()
  if (entries) {
    for (const entry of entries) {
      if (Array.isArray(entry)) {
        const tuple = entry as readonly [unknown, unknown]
        const id = Number(tuple[0])
        const label = tuple[1]
        if (Number.isInteger(id) && typeof label === "string") map.set(id, label)
      } else if (isRecord(entry)) {
        const idValue = entry.tokenId ?? entry.id
        const label = entry.label ?? entry.token
        if (typeof idValue === "number" && Number.isInteger(idValue) && typeof label === "string") {
          map.set(idValue, label)
        }
      }
    }
  }
  if (extra) {
    if (extra instanceof Map) {
      const extraMap = extra as ReadonlyMap<number, string>
      for (const [id, label] of extraMap) map.set(id, label)
    } else if (Array.isArray(extra)) {
      const extraEntries = extra as readonly TokenLabelEntry[]
      for (const entry of extraEntries) {
        if (Array.isArray(entry)) {
          const tuple = entry as readonly [unknown, unknown]
          const id = Number(tuple[0])
          const label = tuple[1]
          if (Number.isInteger(id) && typeof label === "string") map.set(id, label)
        } else if (isRecord(entry)) {
          const idValue = entry.tokenId ?? entry.id
          const label = entry.label ?? entry.token
          if (
            typeof idValue === "number" &&
            Number.isInteger(idValue) &&
            typeof label === "string"
          ) {
            map.set(idValue, label)
          }
        }
      }
    } else {
      for (const [key, label] of Object.entries(extra)) {
        const id = Number(key)
        if (Number.isInteger(id) && typeof label === "string") map.set(id, label)
      }
    }
  }
  return map.size > 0 ? map : null
}

interface ScoreContext {
  D: number
  rank: number
  temperature: number
  priorBias: number
  personalBias: number
  priorW: NumericArray
  personalW: NumericArray
  idf: NumericArray | null
  useIdf: boolean
  useLengthNorm: boolean
  B: NumericArray[]
  x: Float64Array
  projections: Float64Array
  visited: Uint32Array
  stamp: number
}

function prepareScoreContext(model: PrStemModel, userVector: UserVector): ScoreContext {
  if (userVector.D !== model.D || userVector.values.length !== model.D) {
    throw new Error("user vector dimension does not match model D")
  }
  const D = model.D
  const rank = model.rank
  const x = userVector.values
  const projections = new Float64Array(rank)
  for (let k = 0; k < rank; k++) {
    const row = model.personal.A[k]
    if (!row) continue
    let sum = 0
    for (let j = 0; j < D; j++) {
      const xv = x[j] ?? 0
      if (xv !== 0) sum += xv * (row[j] ?? 0)
    }
    projections[k] = sum
  }
  return {
    D,
    rank,
    temperature: model.temperature,
    priorBias: model.prior.bias,
    personalBias: model.personal.bias,
    priorW: model.prior.w,
    personalW: model.personal.w,
    idf: model.personal.idf ?? null,
    useIdf: model.weighting?.idf === true,
    useLengthNorm: model.weighting?.lengthNorm === true,
    B: model.personal.B,
    x,
    projections,
    visited: new Uint32Array(D),
    stamp: 0,
  }
}

function nextStamp(ctx: ScoreContext): number {
  ctx.stamp += 1
  if (ctx.stamp >= 4294967295) {
    ctx.visited.fill(0)
    ctx.stamp = 1
  }
  return ctx.stamp
}

function readEntryLabel(entry: TokenLabelEntry, tokenId: number): string | undefined {
  if (Array.isArray(entry)) {
    const id = Number(entry[0])
    if (id === tokenId && typeof entry[1] === "string") return entry[1]
    return undefined
  }
  if (isRecord(entry)) {
    const idValue = entry.tokenId ?? entry.id
    const label = entry.label ?? entry.token
    if (idValue === tokenId && typeof label === "string") return label
  }
  return undefined
}

function findPlaceLabel(
  tokenId: number,
  entries: readonly TokenLabelEntry[] | undefined,
  extraMap: Map<number, string> | null,
): string {
  const extraLabel = extraMap?.get(tokenId)
  if (extraLabel !== undefined) return extraLabel
  if (entries) {
    for (const entry of entries) {
      const label = readEntryLabel(entry, tokenId)
      if (label !== undefined) return label
    }
  }
  return String(tokenId)
}

function scoreOnePlace(
  ctx: ScoreContext,
  place: PrStemPlace,
  extraLabels?: TokenLabelSource,
): ExplainScoreResult & { id: string } {
  const stamp = nextStamp(ctx)
  const D = ctx.D
  const rank = ctx.rank
  const x = ctx.x
  const priorW = ctx.priorW
  const personalW = ctx.personalW
  const idf = ctx.idf
  const useIdf = ctx.useIdf
  const B = ctx.B
  const projections = ctx.projections
  const visited = ctx.visited
  const topIds: number[] = []
  const topPrior: number[] = []
  const topAdd: number[] = []
  const topLr: number[] = []
  const topTotal: number[] = []
  let topCount = 0
  let priorTokens = 0
  let additiveTokens = 0
  let lowRank = 0
  const tokens = place.tokens
  const uniqueTokens: number[] = []
  for (let index = 0; index < tokens.length; index++) {
    const rawToken = tokens[index]
    if (
      typeof rawToken !== "number" ||
      !Number.isInteger(rawToken) ||
      rawToken < 0 ||
      rawToken >= D
    ) {
      continue
    }
    if (visited[rawToken] === stamp) continue
    visited[rawToken] = stamp
    uniqueTokens.push(rawToken)
  }
  const k = uniqueTokens.length
  const lengthScale = ctx.useLengthNorm ? 1 / Math.sqrt(Math.max(1, k)) : 1
  for (let index = 0; index < k; index++) {
    const rawToken = uniqueTokens[index]!
    const prior = priorW[rawToken] ?? 0
    let additive = (personalW[rawToken] ?? 0) * (x[rawToken] ?? 0)
    if (useIdf && idf) additive *= idf[rawToken] ?? 1
    additive *= lengthScale
    let tokenLowRank = 0
    for (let r = 0; r < rank; r++) {
      const rowB = B[r]
      if (!rowB) continue
      tokenLowRank += (projections[r] ?? 0) * (rowB[rawToken] ?? 0)
    }
    priorTokens += prior
    additiveTokens += additive
    lowRank += tokenLowRank
    const total = prior + additive + tokenLowRank
    let pos = topCount < TOP_CONTRIBUTIONS ? topCount : TOP_CONTRIBUTIONS
    if (topCount === TOP_CONTRIBUTIONS) {
      const lastTotal = topTotal[TOP_CONTRIBUTIONS - 1] ?? -Infinity
      const lastId = topIds[TOP_CONTRIBUTIONS - 1] ?? Infinity
      if (!(total > lastTotal || (total === lastTotal && rawToken < lastId))) pos = -1
    } else {
      topCount += 1
    }
    if (pos >= 0) {
      while (pos > 0) {
        const prev = pos - 1
        const prevTotal = topTotal[prev] ?? -Infinity
        const prevId = topIds[prev] ?? Infinity
        if (prevTotal > total || (prevTotal === total && prevId < rawToken)) break
        topTotal[pos] = prevTotal
        topIds[pos] = prevId
        topPrior[pos] = topPrior[prev] ?? 0
        topAdd[pos] = topAdd[prev] ?? 0
        topLr[pos] = topLr[prev] ?? 0
        pos = prev
      }
      topTotal[pos] = total
      topIds[pos] = rawToken
      topPrior[pos] = prior
      topAdd[pos] = additive
      topLr[pos] = tokenLowRank
    }
  }
  const entries = place.token_labels ?? place.tokenLabels
  const extraMap = extraLabels ? labelsToMap(undefined, extraLabels) : null
  const topContributions = new Array<TokenContribution>(topCount)
  for (let i = 0; i < topCount; i++) {
    const tokenId = topIds[i]!
    topContributions[i] = {
      tokenId,
      token: findPlaceLabel(tokenId, entries, extraMap),
      prior: topPrior[i] ?? 0,
      additive: topAdd[i] ?? 0,
      lowRank: topLr[i] ?? 0,
      total: topTotal[i] ?? 0,
    }
  }
  const prior = ctx.priorBias + priorTokens
  const additive = ctx.personalBias + additiveTokens
  const logit = prior + additive + lowRank
  const score = sigmoid(logit / ctx.temperature)
  return {
    id: place.id,
    components: { prior, additive, lowRank },
    logit,
    score,
    topContributions,
  }
}

export function scorePlaces(
  model: PrStemModel,
  userVector: UserVector,
  places: readonly PrStemPlace[],
): PlaceScoreResult[] {
  const ctx = prepareScoreContext(model, userVector)
  const results = new Array<PlaceScoreResult>(places.length)
  for (let i = 0; i < places.length; i++) {
    const place = places[i]!
    const scored = scoreOnePlace(ctx, place)
    results[i] = {
      id: scored.id,
      score: scored.score,
      logit: scored.logit,
      prior: scored.components.prior,
      additive: scored.components.additive,
      lowRank: scored.components.lowRank,
      components: scored.components,
      topContributions: scored.topContributions,
    }
  }
  results.sort((a, b) => b.logit - a.logit || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
  return results
}

export function explainScore(
  model: PrStemModel,
  userVector: UserVector,
  place: PrStemPlace,
  tokenLabels?: TokenLabelSource,
): ExplainScoreResult {
  const ctx = prepareScoreContext(model, userVector)
  const scored = scoreOnePlace(ctx, place, tokenLabels)
  return {
    components: scored.components,
    logit: scored.logit,
    score: scored.score,
    topContributions: scored.topContributions,
  }
}

function cloneNormalized(vector: UserVector): Float64Array {
  if (vector.values.length !== vector.D) {
    throw new Error("user vector length mismatch")
  }
  const out = new Float64Array(vector.values)
  normalizeL1(out)
  return out
}

function computeConflict(vectors: Float64Array[]): number {
  const n = vectors.length
  if (n < 2) return 0
  const norms = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    const arr = vectors[i]!
    let sum = 0
    for (let j = 0; j < arr.length; j++) {
      const v = arr[j] ?? 0
      sum += v * v
    }
    norms[i] = Math.sqrt(sum)
  }
  let pairs = 0
  let cosineSum = 0
  for (let i = 0; i < n; i++) {
    const a = vectors[i]!
    for (let j = i + 1; j < n; j++) {
      const b = vectors[j]!
      pairs += 1
      const denom = (norms[i] ?? 0) * (norms[j] ?? 0)
      if (denom <= 0) continue
      let dot = 0
      for (let k = 0; k < a.length; k++) {
        const av = a[k] ?? 0
        if (av !== 0) dot += av * (b[k] ?? 0)
      }
      cosineSum += dot / denom
    }
  }
  if (pairs === 0) return 0
  const averageCosine = cosineSum / pairs
  return Math.min(1, Math.max(0, 1 - averageCosine))
}

export function aggregateGroupVectors(
  userVectors: readonly UserVector[],
  mode: GroupAggregationMode,
): GroupAggregationResult {
  if (mode !== "average" && mode !== "least-misery") {
    throw new Error("unknown aggregation mode: " + String(mode))
  }
  if (userVectors.length === 0) {
    return { vector: { D: DEFAULT_D, values: new Float64Array(DEFAULT_D) }, conflictScore: 0 }
  }
  const D = userVectors[0]!.D
  const normalized: Float64Array[] = []
  for (const vector of userVectors) {
    if (vector.D !== D) throw new Error("user vector dimensions differ")
    normalized.push(cloneNormalized(vector))
  }
  const average = new Float64Array(D)
  const n = normalized.length
  for (const arr of normalized) {
    for (let i = 0; i < D; i++) {
      average[i] = (average[i] ?? 0) + (arr[i] ?? 0) / n
    }
  }
  normalizeL1(average)
  let output = average
  if (mode === "least-misery") {
    const consensus = new Float64Array(D)
    for (let i = 0; i < D; i++) {
      let min = Infinity
      for (const arr of normalized) {
        const value = arr[i] ?? 0
        if (value < min) min = value
      }
      consensus[i] = min === Infinity ? 0 : min
    }
    const sum = normalizeL1(consensus)
    output = sum > 0 ? consensus : new Float64Array(average)
  }
  return { vector: { D, values: output }, conflictScore: computeConflict(normalized) }
}
