import { describe, expect, test } from "bun:test"
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import {
  DEFAULT_D,
  aggregateGroupVectors,
  buildUserVector,
  explainScore,
  fnv1a32,
  loadPrStemModel,
  parsePriceLevel,
  scorePlaces,
  tokenIdFor,
  tokenizePlaceStrings,
  tokenizePlaceText,
  updateUserVector,
  type PrStemPlace,
  type UserVector,
} from "../src/lib/ai/pr-stem"

const FEATURES_PATH = resolve(import.meta.dir, "../data/eval/prstem/rendez_places_features.json")
const FEATURES_EXISTS = existsSync(FEATURES_PATH)
const MODEL_PATH = resolve(import.meta.dir, "../data/models/pr-stem.json")
const TOKENS_PATH = resolve(import.meta.dir, "../data/models/rendez-place-tokens.json")
const ARTIFACTS_EXIST = existsSync(MODEL_PATH) && existsSync(TOKENS_PATH)

function sigmoid(z: number): number {
  if (z >= 0) return 1 / (1 + Math.exp(-z))
  const e = Math.exp(z)
  return e / (1 + e)
}

function makeRawModel(
  D: number,
  rank: number,
  temperature = 1,
): {
  model: "PR-STEM"
  version: number
  D: number
  rank: number
  temperature: number
  weighting?: { idf?: boolean; lengthNorm?: boolean }
  prior: { bias: number; w: number[] }
  personal: { bias: number; w: number[]; idf?: number[]; A: number[][]; B: number[][] }
} {
  return {
    model: "PR-STEM",
    version: 1,
    D,
    rank,
    temperature,
    prior: { bias: 0, w: new Array<number>(D).fill(0) },
    personal: {
      bias: 0,
      w: new Array<number>(D).fill(0),
      A: Array.from({ length: rank }, () => new Array<number>(D).fill(0)),
      B: Array.from({ length: rank }, () => new Array<number>(D).fill(0)),
    },
  }
}

function makeVector(D: number, values: Record<number, number>): UserVector {
  const data = new Float64Array(D)
  for (const [key, value] of Object.entries(values)) {
    data[Number(key)] = value
  }
  return { D, values: data }
}

describe("FNV-1a hashing", () => {
  test("known 32-bit vectors", () => {
    expect(fnv1a32("")).toBe(0x811c9dc5)
    expect(fnv1a32("a")).toBe(0xe40c292c)
    expect(fnv1a32("foobar")).toBe(0xbf9cf968)
    expect(fnv1a32("hello")).toBe(0x4f9f2cab)
  })

  test("token id is hash modulo D", () => {
    expect(tokenIdFor("cat:cafe")).toBe(fnv1a32("cat:cafe") % DEFAULT_D)
    expect(tokenIdFor("cat:cafe", 64)).toBe(fnv1a32("cat:cafe") % 64)
  })
})

describe("tokenizePlaceText", () => {
  test("token strings and hashes match the spec", () => {
    const input = {
      name: "The Morning Cafe",
      category: "cafe",
      schemaType: "schema:CafeOrCoffeeShop",
      description: "Coffee and cake",
      tags: ["wifi", "cozy"],
      priceLevel: "$$",
      openingHours: "Mo-Su 07:00-20:00",
      lat: 10.011,
      lng: 106.751,
      center: { lat: 10.0, lng: 106.75 },
    }
    const strings = tokenizePlaceStrings(input)
    expect(strings).toContain("cat:cafe")
    expect(strings).toContain("schema:cafeorcoffeeshop")
    expect(strings).toContain("price:2")
    expect(strings).toContain("hours:normal")
    expect(strings).toContain("geo:10.02:106.76")
    expect(strings).toContain("dcenter:1")
    expect(strings).toContain("txt:the")
    expect(strings).toContain("txt:morning")
    expect(strings).toContain("txt:cafe")
    expect(strings).toContain("txt:coffee")
    expect(strings).toContain("txt:wifi")
    const ids = tokenizePlaceText(input)
    const expected = [...new Set(strings.map((token) => tokenIdFor(token)))].sort((a, b) => a - b)
    expect([...ids].sort((a, b) => a - b)).toEqual(expected)
  })

  test("deduplicates repeated words and hashed ids", () => {
    const strings = tokenizePlaceStrings({
      name: "Cafe cafe CAFE",
      category: "cafe",
      description: "cafe",
    })
    expect(strings.filter((token) => token === "txt:cafe")).toHaveLength(1)
    const ids = tokenizePlaceText({ name: "Cafe cafe CAFE", category: "cafe", description: "cafe" })
    expect(new Set(ids).size).toBe(ids.length)
  })

  test("caps txt tokens at 40", () => {
    const words = Array.from({ length: 60 }, (_, index) => "word" + String(index)).join(" ")
    const strings = tokenizePlaceStrings({ name: words })
    const txtTokens = strings.filter((token) => token.startsWith("txt:"))
    expect(txtTokens).toHaveLength(40)
  })

  test("price mapping", () => {
    expect(parsePriceLevel(undefined)).toBe(0)
    expect(parsePriceLevel("unknown")).toBe(0)
    expect(parsePriceLevel("$")).toBe(1)
    expect(parsePriceLevel("$$")).toBe(2)
    expect(parsePriceLevel("$$$")).toBe(3)
    expect(parsePriceLevel("$$$$")).toBe(3)
    expect(parsePriceLevel(2)).toBe(2)
    expect(tokenizePlaceStrings({})).toContain("price:0")
    expect(tokenizePlaceStrings({ priceLevel: "$" })).toContain("price:1")
    expect(tokenizePlaceStrings({ priceLevel: "$$$" })).toContain("price:3")
  })

  test("hours classification", () => {
    expect(tokenizePlaceStrings({ openingHours: "24/7" })).toContain("hours:always_open")
    expect(tokenizePlaceStrings({ openingHours: "Mo-Su 00:00-24:00" })).toContain(
      "hours:always_open",
    )
    expect(tokenizePlaceStrings({ openingHours: "Mo-Su 08:00-23:30" })).toContain("hours:late")
    expect(tokenizePlaceStrings({ openingHours: "Mo-Su 22:00-02:00" })).toContain("hours:late")
    expect(tokenizePlaceStrings({ openingHours: "Mo-Su 08:00-20:00" })).toContain("hours:normal")
    expect(
      tokenizePlaceStrings({ openingHours: "mo-tu" }).some((token) => token.startsWith("hours:")),
    ).toBe(false)
    expect(
      tokenizePlaceStrings({ openingHours: "08:00" }).some((token) => token.startsWith("hours:")),
    ).toBe(false)
  })

  test("geo cells and distance bands", () => {
    const center = { lat: 10.0, lng: 106.75 }
    expect(tokenizePlaceStrings({ lat: 10.0, lng: 106.75, center })).toContain("geo:10.00:106.76")
    expect(tokenizePlaceStrings({ lat: 10.0, lng: 106.75, center })).toContain("dcenter:0")
    expect(tokenizePlaceStrings({ lat: 10.01, lng: 106.75, center })).toContain("dcenter:1")
    expect(tokenizePlaceStrings({ lat: 10.03, lng: 106.75, center })).toContain("dcenter:2")
    expect(tokenizePlaceStrings({ lat: 10.1, lng: 106.75, center })).toContain("dcenter:3")
    expect(
      tokenizePlaceStrings({ lat: 10.0, lng: 106.75 }).some((token) =>
        token.startsWith("dcenter:"),
      ),
    ).toBe(false)
    expect(tokenizePlaceStrings({ lat: -0.004, lng: -0.004 })).toContain("geo:0.00:0.00")
  })

  test("schema prefix stripped and category map fallback", () => {
    expect(tokenizePlaceStrings({ category: "street-food" })).toContain("schema:fastfoodrestaurant")
    expect(tokenizePlaceStrings({ schemaType: "SCHEMA:Restaurant" })).toContain("schema:restaurant")
    expect(tokenizePlaceStrings({ description: "Phở bò & Bánh mì" })).toContain("txt:phở")
  })

  test("custom D hashes modulo D", () => {
    const ids = tokenizePlaceText({ category: "cafe" }, 17)
    expect(ids).toContain(fnv1a32("cat:cafe") % 17)
    expect(ids.every((id) => id >= 0 && id < 17)).toBe(true)
  })
})

describe("user vectors", () => {
  test("builds L1 normalized weighted vector from onboarding and places", () => {
    const D = 64
    const t1 = 3
    const t2 = 9
    const vector = buildUserVector({
      D,
      onboarding: {
        category: "cafe",
        vibes: "Chill Romantic",
        price: "$$",
        district: "District 1",
      },
      placeTokens: [[t1, t2], [t1]],
      weights: [2, 1],
    })
    let sum = 0
    for (const value of vector.values) sum += value
    expect(sum).toBeCloseTo(1, 10)
    expect(vector.values[t1]).toBeCloseTo(0.3, 10)
    expect(vector.values[t2]).toBeCloseTo(0.2, 10)
    expect(vector.values[tokenIdFor("cat:cafe", D)]).toBeCloseTo(0.1, 10)
    expect(vector.values[tokenIdFor("txt:chill", D)]).toBeCloseTo(0.1, 10)
    expect(vector.values[tokenIdFor("price:2", D)]).toBeCloseTo(0.1, 10)
  })

  test("empty input yields zero vector", () => {
    const vector = buildUserVector({ D: 16 })
    expect(vector.values.every((value) => value === 0)).toBe(true)
  })

  test("few-shot update adds weight and renormalizes without mutating original", () => {
    const D = 32
    const base = buildUserVector({ D, placeTokens: [[1]] })
    const updated = updateUserVector(base, [2], 1)
    expect(base.values[1]).toBe(1)
    expect(base.values[2]).toBe(0)
    expect(updated.values[1]).toBeCloseTo(0.5, 10)
    expect(updated.values[2]).toBeCloseTo(0.5, 10)
    const unnormalized = updateUserVector(base, [2, 2], 1, { renormalize: false })
    expect(unnormalized.values[1]).toBe(1)
    expect(unnormalized.values[2]).toBe(1)
    const removed = updateUserVector(base, [1], -1)
    expect(removed.values[1]).toBe(0)
  })
})

describe("scoring and explanations", () => {
  test("additive scoring matches the model formula and sorts places", () => {
    const D = 32
    const t1 = 3
    const t2 = 7
    const raw = makeRawModel(D, 0, 2)
    raw.prior.bias = 0.1
    raw.prior.w[t1] = 0.5
    raw.prior.w[t2] = -0.2
    raw.personal.bias = -0.2
    raw.personal.w[t1] = 2
    raw.personal.w[t2] = 3
    const model = loadPrStemModel(raw)
    const user = buildUserVector({ D, placeTokens: [[t1]] })
    const places: PrStemPlace[] = [
      {
        id: "a",
        tokens: [t1, t2],
        token_labels: [
          [t1, "cat:cafe"],
          [t2, "txt:coffee"],
        ],
      },
      { id: "b", tokens: [t1], token_labels: [[t1, "cat:cafe"]] },
    ]
    const results = scorePlaces(model, user, places)
    expect(results.map((result) => result.id)).toEqual(["b", "a"])
    const a = results.find((result) => result.id === "a")!
    expect(a.components.prior).toBeCloseTo(0.4, 10)
    expect(a.components.additive).toBeCloseTo(1.8, 10)
    expect(a.components.lowRank).toBe(0)
    expect(a.logit).toBeCloseTo(2.2, 10)
    expect(a.score).toBeCloseTo(sigmoid(2.2 / 2), 10)
    const b = results.find((result) => result.id === "b")!
    expect(b.components.prior).toBeCloseTo(0.6, 10)
    expect(b.components.additive).toBeCloseTo(1.8, 10)
    expect(b.logit).toBeCloseTo(2.4, 10)
  })

  test("low-rank rank=2 scoring matches matrix projections", () => {
    const D = 32
    const t1 = 1
    const t2 = 4
    const t3 = 5
    const raw = makeRawModel(D, 2, 1)
    raw.personal.A[0]![t1] = 2
    raw.personal.A[1]![t1] = -1
    raw.personal.B[0]![t2] = 3
    raw.personal.B[0]![t3] = 1
    raw.personal.B[1]![t2] = 4
    raw.personal.B[1]![t3] = -2
    const model = loadPrStemModel(raw)
    const user = buildUserVector({ D, placeTokens: [[t1]] })
    const place: PrStemPlace = {
      id: "p",
      tokens: [t2, t3],
      token_labels: [
        [t2, "txt:one"],
        [t3, "txt:two"],
      ],
    }
    const explanation = explainScore(model, user, place)
    expect(explanation.components.prior).toBeCloseTo(0, 10)
    expect(explanation.components.additive).toBeCloseTo(0, 10)
    expect(explanation.components.lowRank).toBeCloseTo(6, 10)
    expect(explanation.logit).toBeCloseTo(6, 10)
    expect(explanation.score).toBeCloseTo(sigmoid(6), 10)
    expect(explanation.topContributions.find((entry) => entry.tokenId === t2)?.lowRank).toBeCloseTo(
      2,
      10,
    )
    expect(explanation.topContributions.find((entry) => entry.tokenId === t3)?.lowRank).toBeCloseTo(
      4,
      10,
    )
  })

  test("explain components sum to logit and match scorePlaces", () => {
    const D = 32
    const raw = makeRawModel(D, 2, 0.5)
    raw.prior.bias = 0.3
    raw.personal.bias = -0.1
    raw.prior.w[2] = 0.7
    raw.personal.w[2] = 1.5
    raw.personal.w[6] = -0.4
    raw.personal.A[0]![2] = 1.2
    raw.personal.A[1]![2] = -0.7
    raw.personal.B[0]![6] = 0.9
    raw.personal.B[1]![6] = -1.1
    const model = loadPrStemModel(raw)
    const user = buildUserVector({ D, placeTokens: [[2]] })
    const place: PrStemPlace = {
      id: "p",
      tokens: [2, 6],
      token_labels: [
        [2, "cat:cafe"],
        [6, "txt:quiet"],
      ],
    }
    const result = scorePlaces(model, user, [place])[0]!
    const explanation = explainScore(model, user, place)
    const sum =
      explanation.components.prior +
      explanation.components.additive +
      explanation.components.lowRank
    expect(sum).toBeCloseTo(explanation.logit, 10)
    expect(explanation.logit).toBeCloseTo(result.logit, 10)
    expect(explanation.score).toBeCloseTo(result.score, 10)
    expect(explanation.components.prior).toBeCloseTo(1.0, 10)
    expect(explanation.components.additive).toBeCloseTo(-0.1 + 1.5, 10)
    expect(explanation.components.lowRank).toBeCloseTo(1.2 * 0.9 + -0.7 * -1.1, 10)
    const labels = explanation.topContributions.map((entry) => entry.token)
    expect(labels[0]).toBe("cat:cafe")
    expect(labels).toContain("txt:quiet")
    for (const entry of explanation.topContributions) {
      expect(entry.total).toBeCloseTo(entry.prior + entry.additive + entry.lowRank, 10)
    }
  })

  test("v2 additive applies idf and sqrt place length normalization", () => {
    const D = 16
    const raw = {
      ...makeRawModel(D, 0, 2),
      version: 2,
      weighting: { idf: true, lengthNorm: true },
      personal: {
        ...makeRawModel(D, 0, 2).personal,
        bias: -0.1,
        idf: new Array<number>(D).fill(1),
      },
    }
    raw.prior.bias = 0.2
    raw.prior.w[1] = 0.5
    raw.prior.w[2] = -0.25
    raw.prior.w[3] = 0.1
    raw.personal.w[1] = 2
    raw.personal.w[2] = 4
    raw.personal.w[3] = -1
    const idf = raw.personal.idf
    if (!idf) throw new Error("expected idf")
    idf[1] = 1.5
    idf[2] = 2
    idf[3] = 3
    const model = loadPrStemModel(raw)
    const user = makeVector(D, { 1: 0.5, 2: 0.3, 3: 0.2 })
    const place: PrStemPlace = {
      id: "p",
      tokens: [1, 2, 3, 3],
      token_labels: [
        [1, "cat:cafe"],
        [2, "price:2"],
        [3, "txt:chill"],
      ],
    }
    const explanation = explainScore(model, user, place)
    const expectedAdditive = -0.1 + (2 * 0.5 * 1.5 + 4 * 0.3 * 2 + -1 * 0.2 * 3) / Math.sqrt(3)
    expect(explanation.components.prior).toBeCloseTo(0.55, 10)
    expect(explanation.components.additive).toBeCloseTo(expectedAdditive, 10)
    expect(explanation.logit).toBeCloseTo(0.55 + expectedAdditive, 10)
    expect(explanation.score).toBeCloseTo(sigmoid((0.55 + expectedAdditive) / 2), 10)
    const addSum = explanation.topContributions.reduce((acc, entry) => acc + entry.additive, 0)
    expect(addSum).toBeCloseTo(expectedAdditive - -0.1, 10)
    const t1 = explanation.topContributions.find((entry) => entry.tokenId === 1)!
    expect(t1.additive).toBeCloseTo((2 * 0.5 * 1.5) / Math.sqrt(3), 10)
    expect(t1.total).toBeCloseTo(0.5 + t1.additive, 10)
    for (const entry of explanation.topContributions) {
      expect(entry.total).toBeCloseTo(entry.prior + entry.additive + entry.lowRank, 10)
    }
    const v2NoIdf = loadPrStemModel({
      ...raw,
      weighting: { idf: true, lengthNorm: true },
      personal: { ...raw.personal, idf: undefined },
    })
    const missingIdf = explainScore(v2NoIdf, user, place)
    const expectedMissingIdf = -0.1 + (2 * 0.5 + 4 * 0.3 + -1 * 0.2) / Math.sqrt(3)
    expect(missingIdf.components.additive).toBeCloseTo(expectedMissingIdf, 10)
  })

  test("v2 ablation weighting flags toggle idf and length normalization independently", () => {
    const D = 16
    const base = {
      ...makeRawModel(D, 0, 1),
      version: 2,
      personal: {
        ...makeRawModel(D, 0, 1).personal,
        bias: 0.1,
        idf: new Array<number>(D).fill(2),
      },
    }
    base.personal.w[1] = 3
    base.personal.w[2] = 1
    const user = makeVector(D, { 1: 0.5, 2: 0.25 })
    const place: PrStemPlace = { id: "p", tokens: [1, 2] }
    const idfOnly = explainScore(
      loadPrStemModel({ ...base, weighting: { idf: true, lengthNorm: false } }),
      user,
      place,
    )
    expect(idfOnly.components.additive).toBeCloseTo(0.1 + (3 * 0.5 * 2 + 1 * 0.25 * 2), 10)
    const lenOnly = explainScore(
      loadPrStemModel({ ...base, weighting: { idf: false, lengthNorm: true } }),
      user,
      place,
    )
    expect(lenOnly.components.additive).toBeCloseTo(0.1 + (3 * 0.5 + 1 * 0.25) / Math.sqrt(2), 10)
    const v1 = explainScore(loadPrStemModel(makeRawModel(D, 0, 1)), makeVector(D, {}), place)
    expect(v1.components.additive).toBeCloseTo(0, 10)
  })

  test("deduplicates place tokens during scoring and labels via map", () => {
    const D = 16
    const raw = makeRawModel(D, 0, 1)
    raw.prior.w[5] = 2
    const model = loadPrStemModel(raw)
    const user = buildUserVector({ D, placeTokens: [[5]] })
    const place: PrStemPlace = { id: "p", tokens: [5, 5, 5] }
    const explanation = explainScore(model, user, place, new Map([[5, "txt:repeat"]]))
    expect(explanation.components.prior).toBeCloseTo(2, 10)
    expect(explanation.topContributions).toHaveLength(1)
    expect(explanation.topContributions[0]!.token).toBe("txt:repeat")
  })
})

describe("group aggregation", () => {
  test("average blends vectors and conflict is one minus mean pairwise cosine", () => {
    const v1 = makeVector(4, { 0: 0.6, 1: 0.4 })
    const v2 = makeVector(4, { 0: 0.2, 1: 0.8 })
    const result = aggregateGroupVectors([v1, v2], "average")
    expect(result.vector.values[0]).toBeCloseTo(0.4, 10)
    expect(result.vector.values[1]).toBeCloseTo(0.6, 10)
    const cosine = (0.6 * 0.2 + 0.4 * 0.8) / (Math.hypot(0.6, 0.4) * Math.hypot(0.2, 0.8))
    expect(result.conflictScore).toBeCloseTo(1 - cosine, 10)
  })

  test("least-misery takes the elementwise minimum token mass and normalizes", () => {
    const v1 = makeVector(4, { 0: 0.6, 1: 0.4 })
    const v2 = makeVector(4, { 0: 0.2, 1: 0.8 })
    const result = aggregateGroupVectors([v1, v2], "least-misery")
    expect(result.vector.values[0]).toBeCloseTo(1 / 3, 10)
    expect(result.vector.values[1]).toBeCloseTo(2 / 3, 10)
  })

  test("least-misery falls back to average for disjoint supports", () => {
    const v1 = makeVector(4, { 0: 1 })
    const v2 = makeVector(4, { 1: 1 })
    const result = aggregateGroupVectors([v1, v2], "least-misery")
    expect(result.vector.values[0]).toBeCloseTo(0.5, 10)
    expect(result.vector.values[1]).toBeCloseTo(0.5, 10)
    expect(result.conflictScore).toBeCloseTo(1, 10)
  })

  test("identical and single vectors have zero conflict", () => {
    const v1 = makeVector(4, { 0: 1 })
    expect(aggregateGroupVectors([v1, v1], "average").conflictScore).toBeCloseTo(0, 10)
    expect(aggregateGroupVectors([v1], "least-misery").conflictScore).toBe(0)
    const empty = aggregateGroupVectors([], "average")
    expect(empty.conflictScore).toBe(0)
    expect(empty.vector.values.length).toBe(DEFAULT_D)
  })
})

describe("model loading and validation", () => {
  test("loads from object and path", () => {
    const raw = makeRawModel(8, 2, 1.5)
    raw.prior.w[0] = 0.25
    const loaded = loadPrStemModel(raw)
    expect(loaded.D).toBe(8)
    expect(loaded.rank).toBe(2)
    expect(loaded.temperature).toBe(1.5)
    expect(loaded.prior.w[0]).toBeCloseTo(0.25, 10)
    expect(loaded.personal.A).toHaveLength(2)
    const dir = mkdtempSync(join(tmpdir(), "prstem-"))
    try {
      const file = join(dir, "model.json")
      writeFileSync(file, JSON.stringify(raw))
      const fromPath = loadPrStemModel(file)
      expect(fromPath.D).toBe(8)
      expect(fromPath.prior.w[0]).toBeCloseTo(0.25, 10)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  test("rejects malformed models", () => {
    expect(() => loadPrStemModel(null)).toThrow()
    expect(() => loadPrStemModel({ ...makeRawModel(8, 0), model: "OTHER" })).toThrow()
    expect(() => loadPrStemModel({ ...makeRawModel(8, 0), version: 3 })).toThrow()
    const v2 = { ...makeRawModel(8, 0), version: 2, weighting: { idf: true, lengthNorm: true } }
    v2.personal = { ...v2.personal, idf: new Array<number>(8).fill(1) }
    expect(loadPrStemModel(v2).version).toBe(2)
    expect(loadPrStemModel(v2).weighting).toEqual({ idf: true, lengthNorm: true })
    expect(loadPrStemModel(v2).personal.idf?.length).toBe(8)
    expect(() => loadPrStemModel({ ...makeRawModel(8, 0), D: 0 })).toThrow()
    expect(() => loadPrStemModel({ ...makeRawModel(8, 0), rank: -1 })).toThrow()
    expect(() => loadPrStemModel({ ...makeRawModel(8, 0), temperature: 0 })).toThrow()
    const shortW = makeRawModel(8, 0)
    shortW.prior.w = [1, 2]
    expect(() => loadPrStemModel(shortW)).toThrow()
    const badRank = makeRawModel(8, 2)
    badRank.personal.A = [badRank.personal.A[0]!]
    expect(() => loadPrStemModel(badRank)).toThrow()
    const badRow = makeRawModel(8, 2)
    badRow.personal.B[0] = [1, 2]
    expect(() => loadPrStemModel(badRow)).toThrow()
    expect(() => loadPrStemModel("/tmp/opencode/does-not-exist-prstem.json")).toThrow()
  })
})

if (FEATURES_EXISTS) {
  test("scores Rendez features export correctly", () => {
    const data = JSON.parse(readFileSync(FEATURES_PATH, "utf8")) as {
      D: number
      places: PrStemPlace[]
    }
    expect(data.places.length).toBe(1729)
    const raw = makeRawModel(data.D, 2, 1)
    const model = loadPrStemModel(raw)
    const user = buildUserVector({
      D: data.D,
      onboarding: { category: "cafe", vibes: "chill", price: "$$", district: "District 1" },
      placeTokens: [Array.from(data.places[0]!.tokens)],
    })
    const results = scorePlaces(model, user, data.places)
    expect(results).toHaveLength(1729)
    expect(results[0]!.score).toBeGreaterThanOrEqual(results[results.length - 1]!.score)
    expect(results[0]!.topContributions.length).toBeGreaterThan(0)
  })
}

if (ARTIFACTS_EXIST) {
  test("bundled v2 model scores 1729 Rendez places under 10ms", () => {
    const model = loadPrStemModel(MODEL_PATH)
    expect(model.version).toBe(2)
    expect(model.weighting).toEqual({ idf: true, lengthNorm: false })
    expect(model.personal.idf?.length).toBe(model.D)
    const data = JSON.parse(readFileSync(TOKENS_PATH, "utf8")) as {
      D: number
      places: PrStemPlace[]
    }
    expect(data.places.length).toBe(1729)
    const user = buildUserVector({
      D: data.D,
      onboarding: { category: "cafe", vibes: "chill", price: "$$" },
    })
    for (let i = 0; i < 3; i++) scorePlaces(model, user, data.places)
    const runs = 10
    const started = performance.now()
    let last = scorePlaces(model, user, data.places)
    for (let i = 1; i < runs; i++) last = scorePlaces(model, user, data.places)
    const averageMs = (performance.now() - started) / runs
    console.log("PR-STEM bundled v2 benchmark: 1729 places, avg " + averageMs.toFixed(3) + " ms")
    expect(last).toHaveLength(1729)
    expect(last[0]!.score).toBeGreaterThanOrEqual(last[last.length - 1]!.score)
    expect(averageMs).toBeLessThan(10)
  }, 20000)
}

describe("benchmark", () => {
  test("scores 1729 places under 10ms average", () => {
    let D = DEFAULT_D
    let places: PrStemPlace[]
    let source = "synthetic"
    if (FEATURES_EXISTS) {
      const data = JSON.parse(readFileSync(FEATURES_PATH, "utf8")) as {
        D: number
        places: PrStemPlace[]
      }
      D = data.D
      places = data.places
      source = "features"
      expect(places.length).toBe(1729)
    } else {
      let seed = 123456789
      const next = (): number => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
        return seed
      }
      places = []
      for (let index = 0; index < 1729; index++) {
        const tokens: number[] = []
        const seen = new Set<number>()
        while (tokens.length < 15) {
          const token = next() % D
          if (!seen.has(token)) {
            seen.add(token)
            tokens.push(token)
          }
        }
        places.push({
          id: "place-" + String(index),
          tokens,
          token_labels: tokens.map(
            (token) => [token, "txt:tok" + String(token)] as [number, string],
          ),
        })
      }
    }
    const raw = makeRawModel(D, 2, 1)
    for (let i = 0; i < D; i++) {
      raw.prior.w[i] = ((i % 17) - 8) / 100
      raw.personal.w[i] = (((i * 7) % 23) - 11) / 100
      raw.personal.A[0]![i] = ((i % 13) - 6) / 50
      raw.personal.A[1]![i] = (((i * 3) % 11) - 5) / 50
      raw.personal.B[0]![i] = (((i * 5) % 19) - 9) / 50
      raw.personal.B[1]![i] = (((i * 11) % 29) - 14) / 50
    }
    const model = loadPrStemModel(raw)
    const user = buildUserVector({
      D,
      onboarding: { category: "cafe", vibes: "chill cozy", price: "$$", district: "District 1" },
      placeTokens: places.slice(0, 5).map((place) => Array.from(place.tokens)),
    })
    for (let i = 0; i < 3; i++) scorePlaces(model, user, places)
    const runs = 10
    const started = performance.now()
    let last = scorePlaces(model, user, places)
    for (let i = 1; i < runs; i++) {
      last = scorePlaces(model, user, places)
    }
    const elapsed = performance.now() - started
    const averageMs = elapsed / runs
    console.log(
      "PR-STEM benchmark (" +
        source +
        "): " +
        String(places.length) +
        " places, avg " +
        averageMs.toFixed(3) +
        " ms",
    )
    expect(last).toHaveLength(1729)
    expect(averageMs).toBeLessThan(10)
  }, 20000)
})
