#!/usr/bin/env node

import { readFile, writeFile, readdir } from "node:fs/promises"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const root = join(dirname(fileURLToPath(import.meta.url)), "../..")
const dataDir = join(root, "data/cold-start")
const researchDir = join(dataDir, "research")

const data = JSON.parse(await readFile(join(dataDir, "places.json"), "utf8"))

const DISTRICTS = Object.keys(data.stats.byDistrict)

function districtFromDisplayName(displayName) {
  if (!displayName) return null
  const normalized = displayName
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
  let best = null
  for (const district of DISTRICTS) {
    const needle = district
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
    if (normalized.includes(needle) && (!best || district.length > best.length)) best = district
  }
  return best
}

const files = (await readdir(researchDir)).filter((f) => f.endsWith(".json"))
let changed = 0
for (const file of files) {
  const items = JSON.parse(await readFile(join(researchDir, file), "utf8"))
  for (const item of items) {
    const fromNominatim = districtFromDisplayName(item.displayName)
    if (fromNominatim && fromNominatim !== item.district) {
      console.log(`  ${item.name}: "${item.district}" → "${fromNominatim}"`)
      item.district = fromNominatim
      changed++
    }
  }
  await writeFile(join(researchDir, file), JSON.stringify(items, null, 2))
}
console.log(`Đã sửa ${changed} nhãn quận`)
