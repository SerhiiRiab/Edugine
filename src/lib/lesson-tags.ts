// Lesson tags are public (cards, public lessons, preview), so keep them
// clean: lowercase, no "#", no stray punctuation at the ends, one tag per
// comma-separated piece ("speaking, roleplay" → two tags).

export const MAX_TAGS = 15
export const MAX_TAG_LENGTH = 30

/** Turn whatever was typed or pasted into clean tags (may be several). */
export function splitTag(raw: string): string[] {
  return raw
    .split(/[,;\n]/)
    .map(part => part
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .replace(/^[\s#.,;:!?'"«»()[\]-]+/, '')
      .replace(/[\s.,;:!?'"«»()[\]-]+$/, '')
      .slice(0, MAX_TAG_LENGTH)
      .trim())
    .filter(Boolean)
}

/** Clean, de-duplicated, at most MAX_TAGS. */
export function normalizeTags(tags: string[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const raw of tags) {
    for (const tag of splitTag(raw)) {
      if (seen.has(tag)) continue
      seen.add(tag)
      out.push(tag)
      if (out.length >= MAX_TAGS) return out
    }
  }
  return out
}
