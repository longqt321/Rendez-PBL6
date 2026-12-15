#!/usr/bin/env node

import { readFile, writeFile, unlink } from "node:fs/promises"
import { existsSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const root = join(dirname(fileURLToPath(import.meta.url)), "../..")
const dataDir = join(root, "data/cold-start")
const junkFile = process.argv[2]
if (!junkFile) {
  console.error("Cách dùng: node scripts/cold-start/clean-images.mjs <junk.json>")
  process.exit(1)
}

const safeJunkPath = resolve(process.cwd(), junkFile)
const allowedRoot = resolve(root)
if (!safeJunkPath.startsWith(allowedRoot)) {
  console.error("Đường dẫn file không hợp lệ (nằm ngoài thư mục dự án):", junkFile)
  process.exit(1)
}

const junk = new Set(JSON.parse(await readFile(safeJunkPath, "utf8")))
const places = JSON.parse(await readFile(join(dataDir, "places.json"), "utf8"))

const blocklistPath = join(dataDir, ".cache/image-blocklist.json")
const blocklist = existsSync(blocklistPath) ? JSON.parse(await readFile(blocklistPath, "utf8")) : []
const sourcesPath = join(dataDir, ".cache/dish-sources.json")
const sources = existsSync(sourcesPath) ? JSON.parse(await readFile(sourcesPath, "utf8")) : {}
for (const rel of junk) {
  const url = sources[rel]
  if (url && !blocklist.includes(url)) blocklist.push(url)
}
await writeFile(blocklistPath, JSON.stringify([...new Set(blocklist)], null, 2))
console.log(`Blocklist: ${blocklist.length} URL`)

let deleted = 0
const deleteTasks = []
for (const rel of junk) {
  if (typeof rel !== "string") continue
  const abs = resolve(dataDir, rel)
  if (!abs.startsWith(dataDir)) {
    console.warn(`Bỏ qua đường dẫn không an toàn: ${rel}`)
    continue
  }
  if (existsSync(abs)) {
    deleteTasks.push(
      unlink(abs).then(() => {
        deleted++
      }),
    )
  }
}
await Promise.all(deleteTasks)
console.log(`Đã xoá ${deleted}/${junk.size} file rác`)

let venueReassigned = 0
let venueDropped = 0
let dishReset = 0
for (const p of places.places) {
  if (Array.isArray(p.images)) {
    p.images = p.images.filter((img) => !junk.has(img))
  }
  if (p.image?.startsWith("images/dishes/")) {
    p.image = null
    p.imageKind = null
    dishReset++
    continue
  }
  if (junk.has(p.image)) {
    const next = p.images?.find((img) => img !== p.image && existsSync(join(dataDir, img)))
    if (next) {
      p.image = next
      venueReassigned++
    } else {
      p.image = null
      p.imageKind = null
      venueDropped++
    }
  }
}

console.log(
  `Venue: gán lại ${venueReassigned} primary, bỏ ${venueDropped} (hết ảnh thay thế) | reset ${dishReset} ảnh dish chờ gán lại`,
)

await writeFile(join(dataDir, "places.json"), JSON.stringify(places, null, 2))
console.log("Ghi xong places.json")
