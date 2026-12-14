// Competency-map codes on a lesson (`lessons.map_codes`, 094): cluster 'G11'
// or node 'G11.3'. Separate from tags because tags are public.

export const MAX_MAP_CODES = 15

export type MapCodeOption = { code: string; label: string; level: string; isCluster: boolean }

/** 'karta:g11.3 ' → 'G11.3' (the prefix from the old tag rule is accepted). */
export function cleanMapCode(raw: string): string {
  return raw.trim().replace(/^karta:/i, '').trim().toUpperCase()
}

/**
 * Clean, de-duplicate and validate codes against the map. Order: clusters and
 * nodes in map order (`known` is that order), so the list reads the same
 * whatever order they were typed in.
 */
export function normalizeMapCodes(
  input: readonly string[],
  known: readonly string[],
): { codes: string[]; unknown: string[] } {
  const rank = new Map(known.map((c, i) => [c, i]))
  const picked = new Set<string>()
  const unknown: string[] = []
  for (const raw of input) {
    const code = cleanMapCode(raw)
    if (!code) continue
    if (rank.has(code)) picked.add(code)
    else if (!unknown.includes(code)) unknown.push(code)
  }
  const codes = [...picked].sort((a, b) => rank.get(a)! - rank.get(b)!).slice(0, MAX_MAP_CODES)
  return { codes, unknown }
}
