import { Prisma } from "../generated/prisma/client"
import { prisma } from "../src/lib/prisma"
import { writeFileSync } from "node:fs"
import { join } from "node:path"

interface Constraints {
  category?: string[]
  tagsAll?: string[]
  tagsAny?: string[]
  city?: string[]
}

interface EvalQuery {
  id: string
  intent: string
  variant: string
  query: string
  constraints: Constraints
}

const PHRASE: Record<string, string> = {
  Pizza: "pizza",
  Mexican: "mexican food",
  Japanese: "japanese food",
  Vietnamese: "vietnamese food",
  Thai: "thai food",
  Indian: "indian food",
  Korean: "korean food",
  Chinese: "chinese food",
  Italian: "italian food",
  Seafood: "seafood",
  Steakhouses: "steak",
  Barbeque: "barbecue",
  Burgers: "burgers",
  "Chicken Wings": "chicken wings",
  Sandwiches: "sandwiches",
  Salad: "salad",
  Delis: "deli sandwiches",
  Ramen: "ramen",
  Noodles: "noodles",
  "Bubble Tea": "bubble tea",
  Cheesesteaks: "cheesesteak",
  "Food Trucks": "food truck",
  Vegetarian: "vegetarian food",
  Vegan: "vegan food",
  Desserts: "dessert",
  Bakeries: "bakery",
  Donuts: "donuts",
  "Ice Cream & Frozen Yogurt": "ice cream",
  "Breakfast & Brunch": "breakfast",
  "Coffee & Tea": "coffee",
  "Cocktail Bars": "cocktail bar",
  "Sports Bars": "sports bar",
  Pubs: "pub",
  Breweries: "brewery",
  "Wine Bars": "wine bar",
  "Dive Bars": "dive bar",
  "Fast Food": "fast food",
  Diners: "diner",
  Soup: "soup",
  Bagels: "bagels",
  "Hot Dogs": "hot dogs",
  "Gluten-Free": "gluten free food",
  "Juice Bars & Smoothies": "smoothie",
}

const MODIFIERS: readonly { tag: string; phrase: string }[] = [
  { tag: "Takeout", phrase: "for takeout" },
  { tag: "Outdoor Seating", phrase: "with outdoor seating" },
  { tag: "Wifi", phrase: "with wifi" },
  { tag: "Good for Groups", phrase: "good for groups" },
  { tag: "Happy Hour", phrase: "with happy hour" },
  { tag: "Reservations", phrase: "taking reservations" },
  { tag: "Waiter Service", phrase: "with table service" },
  { tag: "Alcohol", phrase: "serving alcohol" },
]

const CITIES = ["Philadelphia", "Tucson"] as const

function variantsFor(mainPhrase: string, suffix: string, city: string | null): string[] {
  if (city) {
    return [`${mainPhrase} in ${city}`, `best ${mainPhrase} ${city}`, `${city} ${mainPhrase}`]
  }
  return [
    `${mainPhrase} ${suffix}`,
    `good ${mainPhrase} ${suffix}`,
    `where to get ${mainPhrase} ${suffix}`,
  ]
}

async function countExact(c: Constraints): Promise<number> {
  const parts: Prisma.Sql[] = [
    Prisma.sql`p.published_at IS NOT NULL`,
    Prisma.sql`p.deleted_at IS NULL`,
    Prisma.sql`p.status <> 'closed'`,
  ]
  if (c.category?.length) parts.push(Prisma.sql`p.category::text IN (${Prisma.join(c.category)})`)

  if (c.tagsAll?.length) {
    const allTags = [...new Set(c.tagsAll)]
    parts.push(
      Prisma.sql`(SELECT count(*) FROM place_tags pt JOIN tags t ON t.id = pt.tag_id WHERE pt.place_id = p.id AND t.name = ANY(ARRAY[${Prisma.join(allTags)}]::text[])) = ${allTags.length}`,
    )
  }
  if (c.tagsAny?.length) {
    parts.push(
      Prisma.sql`EXISTS (SELECT 1 FROM place_tags pt JOIN tags t ON t.id = pt.tag_id WHERE pt.place_id = p.id AND t.name = ANY(ARRAY[${Prisma.join(c.tagsAny)}]::text[]))`,
    )
  }
  if (c.city?.length) parts.push(Prisma.sql`p.city IN (${Prisma.join(c.city)})`)
  const rows = await prisma.$queryRaw<{ n: bigint }[]>(
    Prisma.sql`SELECT count(*)::bigint AS n FROM places p WHERE ${Prisma.join(parts, " AND ")}`,
  )
  return Number(rows[0]?.n ?? 0)
}

const MIN_EXACT = 5
const MAX_EXACT = 30

async function main(): Promise<void> {
  const candidates: { intent: string; constraints: Constraints }[] = []
  const seen = new Set<string>()

  const push = (intent: string, c: Constraints, exact: number): void => {
    const key = JSON.stringify(c)
    if (seen.has(key)) return
    if (exact < MIN_EXACT || exact > MAX_EXACT) return
    seen.add(key)
    candidates.push({ intent, constraints: c })
  }

  for (const tag of Object.keys(PHRASE)) {
    for (const city of CITIES) {
      const c: Constraints = { tagsAll: [tag], city: [city] }
      const exact = await countExact(c)
      push(`${tag.toLowerCase()}-${city.toLowerCase()}`, c, exact)
    }
  }

  for (const [tag] of Object.entries(PHRASE)) {
    for (const mod of MODIFIERS) {
      const c: Constraints = { tagsAll: [tag, mod.tag] }
      const exact = await countExact(c)
      push(`${tag.toLowerCase()}-${mod.tag.toLowerCase().replace(/\s+/g, "-")}`, c, exact)
    }
  }

  for (const category of ["cafe", "bar", "bakery", "restaurant"] as const) {
    for (const mod of MODIFIERS) {
      const c: Constraints = { category: [category], tagsAll: [mod.tag] }
      const exact = await countExact(c)
      push(`${category}-${mod.tag.toLowerCase().replace(/\s+/g, "-")}`, c, exact)
    }
  }

  const withVariants: EvalQuery[] = []
  for (const cand of candidates) {
    const tag = cand.constraints.tagsAll?.[0] ?? ""
    const category = cand.constraints.category?.[0]

    const phrase = PHRASE[tag] ?? category ?? tag
    const city = cand.constraints.city?.[0] ?? null
    const modTag = cand.constraints.tagsAll?.[1]
    const modPhrase = MODIFIERS.find((m) => m.tag === modTag)?.phrase ?? ""
    const all = variantsFor(phrase, modPhrase, city).map((q) => q.replace(/\s+/g, " ").trim())
    for (const [i, query] of all.slice(0, 2).entries()) {
      withVariants.push({
        id: `yelp-${withVariants.length + 1}`,
        intent: cand.intent,
        variant: `v${i + 1}`,
        query,
        constraints: cand.constraints,
      })
    }
  }

  const counts: string[] = []
  const exactCounts: number[] = []
  for (const q of withVariants) {
    const n = await countExact(q.constraints)
    exactCounts.push(n)
    counts.push(`${q.id} ${q.intent.padEnd(28)} exact=${String(n).padStart(4)}  ${q.query}`)
  }
  const sorted = [...exactCounts].sort((a, b) => a - b)
  const median = sorted[Math.floor(sorted.length / 2)] ?? 0
  const over30 = exactCounts.filter((n) => n > 30).length
  const zero = exactCounts.filter((n) => n === 0).length

  console.log(counts.join("\n"))
  console.log(
    `\nTổng ${withVariants.length} query | median=${median} | >30: ${over30} (${Math.round((over30 / withVariants.length) * 100)}%) | zero=${zero}`,
  )
  const pass = median >= 10 && median <= 40 && over30 / withVariants.length <= 0.25 && zero === 0
  console.log(`Kiểm phân bố: ${pass ? "ĐẠT" : "KHÔNG ĐẠT"}`)

  if (pass) {
    const out = join(import.meta.dir, "..", "data", "eval", "search-eval-yelp.json")
    writeFileSync(out, `${JSON.stringify({ version: "yelp-1", queries: withVariants }, null, 2)}\n`)
    console.log(`\nĐã ghi ${out} (${withVariants.length} query)`)
  } else {
    console.log("\nKHÔNG ghi file — phải thiết kế lại ràng buộc.")
  }
  process.exit(pass ? 0 : 2)
}

void main()
