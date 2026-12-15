export const RRF_K = 60

export function calculateEgrfK(corpusSize?: number): number {
  if (corpusSize === undefined || corpusSize <= 0) return RRF_K
  return Math.max(10, Math.floor(2 * Math.sqrt(corpusSize)))
}

export interface FusionBranch {
  ids: string[]
  weight?: number
}

export interface ScoredRrfId {
  id: string
  score: number
}

export function fuseRrfScored(branches: FusionBranch[], k: number = RRF_K): ScoredRrfId[] {
  const scores = new Map<string, number>()
  const add = ({ ids, weight = 1 }: FusionBranch) => {
    if (weight <= 0) return
    ids.forEach((id, index) => {
      scores.set(id, (scores.get(id) ?? 0) + weight / (k + index + 1))
    })
  }
  for (const branch of branches) add(branch)
  return [...scores.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([id, score]) => ({ id, score }))
}

export function fuseRrf(branches: FusionBranch[], k?: number): string[]
export function fuseRrf(...branches: (FusionBranch | undefined)[]): string[]
export function fuseRrf(
  first: FusionBranch[] | FusionBranch | undefined,
  ...rest: (FusionBranch | number | undefined)[]
): string[] {
  let branches: FusionBranch[] = []
  let k = RRF_K

  if (Array.isArray(first)) {
    branches = first.filter((b): b is FusionBranch => Boolean(b))
    if (typeof rest[0] === "number") {
      k = rest[0]
    }
  } else {
    const all = [first, ...rest]
    for (const item of all) {
      if (typeof item === "number") {
        k = item
      } else if (item && typeof item === "object" && "ids" in item) {
        branches.push(item)
      }
    }
  }

  return fuseRrfScored(branches, k).map((entry) => entry.id)
}
