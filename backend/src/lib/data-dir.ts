import { existsSync } from "node:fs"
import { join } from "node:path"

function resolveDataDir(): string {
  const configured = process.env.DATA_DIR?.trim()
  if (configured) return configured
  const sourceRelative = join(import.meta.dir, "..", "..", "data")
  if (existsSync(sourceRelative)) return sourceRelative
  return join(process.cwd(), "backend", "data")
}

export const DATA_DIR = resolveDataDir()

export function dataPath(...segments: string[]): string {
  return join(DATA_DIR, ...segments)
}
