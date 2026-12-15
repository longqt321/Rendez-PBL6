#!/usr/bin/env node

import { readFile, writeFile, readdir } from "node:fs/promises"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const root = join(dirname(fileURLToPath(import.meta.url)), "../..")
const dataDir = join(root, "data/cold-start")
const researchDir = join(dataDir, "research")

const DANANG_BOUNDS = { minLat: 15.93, maxLat: 16.16, minLng: 107.9, maxLng: 108.3 }

const OUTSIDE_PLACES = ["Hội An", "Tam Kỳ", "Điện Bàn", "Duy Xuyên", "Quế Sơn"]

function hasHouseNumber(address) {
  if (!address) return false
  const relative = /^(đối diện|lô |bên cạnh|gần |khu |hẻm |kiệt |ngõ )/i.test(address.trim())
  if (relative) return false
  return /\d/.test(address) && /[a-zàáạảăâđèéẹẻêìíịỉòóọỏôơùúụủưỳýỵỷ]/i.test(address)
}

function normalizeName(name) {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
}

function distanceMeters(a, b) {
  const dLat = (a.lat - b.lat) * 111_320
  const dLng = (a.lng - b.lng) * 111_320 * Math.cos((a.lat * Math.PI) / 180)
  return Math.hypot(dLat, dLng)
}

const old = JSON.parse(await readFile(join(dataDir, "places.json"), "utf8"))

const kept = old.places.filter(
  (p) =>
    hasHouseNumber(p.address) &&
    p.lat != null &&
    p.lng != null &&
    p.lat >= DANANG_BOUNDS.minLat &&
    p.lat <= DANANG_BOUNDS.maxLat &&
    p.lng >= DANANG_BOUNDS.minLng &&
    p.lng <= DANANG_BOUNDS.maxLng,
)
console.log(`Dataset cũ: ${old.places.length} → đạt chuẩn: ${kept.length}`)

const files = (await readdir(researchDir)).filter((f) => f.endsWith(".json"))
const candidateGroups = await Promise.all(
  files.map(async (file) => JSON.parse(await readFile(join(researchDir, file), "utf8"))),
)
const candidates = candidateGroups.flat()
console.log(`Ứng viên nghiên cứu: ${candidates.length}`)

const CATEGORY_SET = new Set(["cafe", "quan-an", "an-vat", "hai-san", "banh", "khac"])
let rejectedBounds = 0
let rejectedNoGeo = 0
let rejectedDupName = 0
let rejectedDupNear = 0
let rejectedBadCategory = 0

const merged = [...kept]

for (const c of candidates) {
  if (c.geocodeMiss || c.lat == null) {
    rejectedNoGeo++
    continue
  }
  if (
    c.lat < DANANG_BOUNDS.minLat ||
    c.lat > DANANG_BOUNDS.maxLat ||
    c.lng < DANANG_BOUNDS.minLng ||
    c.lng > DANANG_BOUNDS.maxLng ||
    OUTSIDE_PLACES.some((place) => (c.displayName ?? "").includes(place))
  ) {
    rejectedBounds++
    continue
  }
  const name = normalizeName(c.name)

  const sameNameNear = merged.some(
    (p) => normalizeName(p.name) === name && distanceMeters(p, c) < 120,
  )
  if (sameNameNear) {
    rejectedDupName++
    continue
  }
  if (!CATEGORY_SET.has(c.category)) {
    rejectedBadCategory++
    continue
  }
  const near = merged.some((p) => Math.abs(p.lat - c.lat) < 0.002 && distanceMeters(p, c) < 80)
  if (near) {
    rejectedDupNear++
    continue
  }
  merged.push({
    id: `${normalizeName(c.name).slice(0, 40)}-${merged.length}`,
    name: c.name.trim(),
    category: c.category,
    district: c.district,
    address: c.address.trim(),
    lat: c.lat,
    lng: c.lng,
    geoPrecision: "address",
    geoSource: "nominatim",
    phone: c.phone ?? null,
    openingHours: c.openingHours ?? null,
    description: null,
    sources: [c.sourceUrl],
    image: null,
    imageKind: null,
    verified: false,
    collectedAt: new Date().toISOString().slice(0, 10),
    tier: "curated-v2",
    status: "unknown",
  })
}

console.log(
  `Gộp: +${merged.length - kept.length} mới | loại: ngoài Đà Nẵng ${rejectedBounds}, ` +
    `không toạ độ ${rejectedNoGeo}, trùng tên ${rejectedDupName}, trùng vị trí ${rejectedDupNear}, ` +
    `category lạ ${rejectedBadCategory}`,
)

let rejectedSamePlace = 0
const deduped = []
for (const p of merged) {
  const dup = deduped.some(
    (q) => normalizeName(q.name) === normalizeName(p.name) && distanceMeters(q, p) < 120,
  )
  if (dup) {
    rejectedSamePlace++
    continue
  }
  deduped.push(p)
}
const finalPlaces = deduped
console.log(`Khử trùng trong nội bộ: -${rejectedSamePlace} mục`)

const byDistrict = {}
for (const p of finalPlaces) byDistrict[p.district] = (byDistrict[p.district] ?? 0) + 1
console.log("Theo quận:", JSON.stringify(byDistrict, null, 1))

const output = {
  ...old,
  meta: {
    ...old.meta,
    count: finalPlaces.length,
    curatedCount: finalPlaces.filter((p) => p.tier === "curated").length,
    curatedV2Count: finalPlaces.filter((p) => p.tier === "curated-v2").length,
    osmCount: finalPlaces.filter((p) => p.tier === "osm").length,
    note: `${old.meta.note} — tái sinh 2026-11-09: chỉ giữ địa điểm có địa chỉ số nhà + đường (quyết định D-046).`,
  },
  stats: { ...old.stats, byDistrict },
  places: finalPlaces,
}
await writeFile(join(dataDir, "places.json"), JSON.stringify(output, null, 2))

const csvHeader = "id,name,category,district,address,lat,lng,tier,image\n"
const csvBody = finalPlaces
  .map((p) =>
    [p.id, p.name, p.category, p.district, p.address, p.lat, p.lng, p.tier, p.image ?? ""]
      .map((v) => `"${String(v).replaceAll('"', '""')}"`)
      .join(","),
  )
  .join("\n")
await writeFile(join(dataDir, "places.csv"), csvHeader + csvBody)
console.log(`\nĐã ghi places.json (${finalPlaces.length} địa điểm) + places.csv`)
