#!/usr/bin/env node

import { readdir } from "node:fs/promises"
import { join } from "node:path"

const root = join(import.meta.dirname, "..")
const venuesDir = join(root, "../data/images/venues")

const files = await readdir(venuesDir)

const originals = files.filter((name) => !/-[48]00\.webp$/.test(name))

const missing = []
for (const original of originals) {
  const base = original.replace(/\.[^.]+$/, "")
  for (const width of [400, 800]) {
    const variant = `${base}-${width}.webp`
    if (!files.includes(variant)) missing.push(variant)
  }
}

if (missing.length > 0) {
  console.error(
    `Thiếu ${missing.length} biến thể ảnh cold-start:\n` +
      missing.map((name) => `  - ${name}`).join("\n") +
      `\nChạy: bash scripts/generate-image-variants.sh`,
  )
  process.exit(1)
}

console.log(`OK: ${originals.length} ảnh gốc đều có đủ 2 biến thể WebP (400w/800w).`)
