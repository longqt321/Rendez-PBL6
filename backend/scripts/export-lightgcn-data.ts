import { mkdirSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { Prisma } from "../generated/prisma/client"
import { prisma } from "../src/lib/prisma"

interface PlaceRow {
  id: string
  name: string
  category: string
  district: string | null
  price_level: number | null
  tags: string[] | null
}

interface EventRow {
  actor: string
  place_id: string
  weight: number
  event_type: string
  created_at: Date
  session_id: string | null
}

function parseArgs(): { out: string } {
  const argv = process.argv.slice(2)
  const outIdx = argv.indexOf("--out")
  const out =
    outIdx >= 0 && argv[outIdx + 1]
      ? argv[outIdx + 1]!
      : join(import.meta.dir, "..", "data", "models", "_lightgcn_data.json")
  return { out }
}

const { out } = parseArgs()

const places = await prisma.$queryRaw<PlaceRow[]>(Prisma.sql`
  SELECT p.id,
         p.name,
         p.category::text AS category,
         p.district,
         p.price_level,
         COALESCE(
           (SELECT array_agg(t.name ORDER BY pt.position)
              FROM place_tags pt JOIN tags t ON t.id = pt.tag_id
             WHERE pt.place_id = p.id),
           ARRAY[]::text[]
         ) AS tags
    FROM places p
   WHERE p.published_at IS NOT NULL
     AND p.deleted_at IS NULL
     AND p.status <> 'closed'
   ORDER BY p.id`)

const events = await prisma.$queryRaw<EventRow[]>(Prisma.sql`
  SELECT COALESCE(ie.user_id::text, 'anon:' || ie.anon_id) AS actor,
         ie.place_id,
         ie.weight,
         ie.event_type,
         ie.created_at,
         ie.session_id
    FROM interaction_events ie
   WHERE ie.place_id IS NOT NULL
     AND (ie.user_id IS NOT NULL OR ie.anon_id IS NOT NULL)
   ORDER BY COALESCE(ie.user_id::text, 'anon:' || ie.anon_id), ie.created_at`)

const known = new Set(places.map((p) => p.id))
const filtered = events.filter((e) => known.has(e.place_id))

const payload = {
  generatedAt: new Date().toISOString(),
  note: "Sinh bởi backend/scripts/export-lightgcn-data.ts — nguồn duy nhất cho train_hetero_lightgcn.py",
  places: places.map((p) => ({
    id: p.id,
    name: p.name,
    category: p.category,
    district: p.district,
    price_level: p.price_level,
    tags: p.tags ?? [],
  })),
  events: filtered.map((e) => ({
    actor: e.actor,
    place_id: e.place_id,
    weight: e.weight,
    event_type: e.event_type,
    created_at: e.created_at.toISOString(),
    session_id: e.session_id,
  })),
}

mkdirSync(dirname(out), { recursive: true })
writeFileSync(out, JSON.stringify(payload), "utf8")

const actors = new Set(filtered.map((e) => e.actor))
console.log(
  `places=${places.length} events=${filtered.length} actors=${actors.size} -> ${out} (${(
    JSON.stringify(payload).length / 1024
  ).toFixed(0)} KB)`,
)

await prisma.$disconnect()
