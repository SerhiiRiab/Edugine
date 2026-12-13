// Item tags for diagnostic content — see 087_self_test_responses.sql.
//
// A bulk-import line may end with a tag in braces:  "... {A7 G3}"
//   → item_code = 'A7', cluster_code = 'G3'
// The tag is stripped from what the student sees and stored in
// content_items.item_code / cluster_code (not in `data`, so it never reaches
// the browser of a student).
//
// Fill the Gap lines may also mark blanks inline with **…**; several correct
// answers go inside, separated by "/":  "I **am/'m** from Kyiv."

const TAG_RE = /\s*\{\s*([A-Za-z0-9][A-Za-z0-9_.-]*)\s+([A-Za-z0-9][A-Za-z0-9_.-]*)\s*\}\s*$/

export interface ItemTag {
  item_code: string
  cluster_code: string
}

/** Strip a trailing {ITEM CLUSTER} tag. */
export function splitItemTag(line: string): { text: string; tag: ItemTag | null } {
  const m = line.match(TAG_RE)
  if (!m) return { text: line, tag: null }
  return {
    text: line.slice(0, m.index).trimEnd(),
    tag: { item_code: m[1], cluster_code: m[2] },
  }
}

/**
 * Turn inline **answer** blanks into ___ and collect the answers, keeping
 * any ___ blanks that already exist (with their answers from `existing`) in
 * order. Returns the sentence with only ___ markers.
 */
export function extractStarBlanks(
  sentence: string,
  existing: string[] = [],
): { sentence: string; answers: string[] } {
  const answers: string[] = []
  let existingIdx = 0
  const out = sentence.replace(/\*\*(.+?)\*\*|___/g, (match, star: string | undefined) => {
    if (star !== undefined) {
      answers.push(star.split('/').map(s => s.trim()).filter(Boolean).join('/'))
    } else {
      answers.push(existing[existingIdx] ?? '')
      existingIdx++
    }
    return '___'
  })
  return { sentence: out, answers }
}

/** Move item_code / cluster_code from an item payload into separate fields. */
export function takeItemTag(data: Record<string, unknown>): {
  data: Record<string, unknown>
  item_code: string | null
  cluster_code: string | null
} {
  const { item_code, cluster_code, ...rest } = data
  return {
    data: rest,
    item_code: typeof item_code === 'string' && item_code ? item_code : null,
    cluster_code: typeof cluster_code === 'string' && cluster_code ? cluster_code : null,
  }
}
