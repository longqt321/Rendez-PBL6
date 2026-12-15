#!/usr/bin/env node

import { copyFile, mkdir, readdir, rm, stat } from "node:fs/promises"
import { dirname, join, relative } from "node:path"
import { fileURLToPath } from "node:url"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")
const source = join(root, "../data/images")
const target = join(root, "public/data/images")

async function walk(dir) {
  let entries
  try {
    entries = await readdir(dir, { withFileTypes: true })
  } catch (error) {
    if (error && error.code === "ENOENT") return []
    throw error
  }
  const files = []
  for (const entry of entries) {
    const fullPath = join(dir, entry.name)
    if (entry.isDirectory()) files.push(...(await walk(fullPath)))
    else if (entry.isFile()) files.push(fullPath)
  }
  return files
}

async function isUpToDate(from, to) {
  try {
    const [a, b] = await Promise.all([stat(from), stat(to)])
    return a.size === b.size && a.mtimeMs <= b.mtimeMs
  } catch {
    return false
  }
}

async function main() {
  const files = await walk(source)
  let copied = 0

  for (const from of files) {
    const to = join(target, relative(source, from))
    if (await isUpToDate(from, to)) continue
    await mkdir(dirname(to), { recursive: true })
    await copyFile(from, to)
    copied += 1
  }

  const sourceRel = new Set(files.map((from) => relative(source, from)))
  let removed = 0
  for (const to of await walk(target)) {
    if (!sourceRel.has(relative(target, to))) {
      await rm(to)
      removed += 1
    }
  }

  console.log(
    copied === 0 && removed === 0
      ? `[cold-start] Ảnh đã đồng bộ (${files.length} file).`
      : `[cold-start] Đã chép ${copied}/${files.length} ảnh, xoá ${removed} file cũ ở public/data/images.`,
  )
}

main().catch((error) => {
  console.error("[cold-start] Không chép được ảnh:", error)
  process.exit(1)
})
