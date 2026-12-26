import type { OddOneOutItem } from './types'

const str = (v: unknown, max: number) => typeof v === 'string' && v.trim() !== '' && v.length <= max

export function validateOddOneOutItem(data: unknown): data is OddOneOutItem {
  if (typeof data !== 'object' || data === null) return false
  const d = data as Record<string, unknown>
  const o = d.options
  return Array.isArray(o) && o.length >= 3 && o.length <= 6 && o.every(x => str(x, 60))
    && new Set(o.map(x => String(x).trim().toLowerCase())).size === o.length
    && Number.isInteger(d.correctIndex) && (d.correctIndex as number) >= 0 && (d.correctIndex as number) < o.length
    && (d.explanation === undefined || (typeof d.explanation === 'string' && d.explanation.length <= 300))
}

/** "apple | banana | *carrot | cherry | why: it's a vegetable" — the odd word marked with *. */
export function parseOddOneOutLine(line: string, sep = '|'): OddOneOutItem | null {
  const parts = line.split(sep).map(p => p.trim()).filter(Boolean)
  let explanation: string | undefined
  const words: string[] = []
  for (const p of parts) {
    const why = p.match(/^why\s*:\s*(.+)$/i)
    if (why) explanation = why[1].trim()
    else words.push(p)
  }
  const marked = words.map((w, i) => (w.startsWith('*') ? i : -1)).filter(i => i >= 0)
  if (marked.length !== 1) return null
  const item: OddOneOutItem = { options: words.map(w => w.replace(/^\*\s*/, '')), correctIndex: marked[0] }
  if (explanation) item.explanation = explanation
  return validateOddOneOutItem(item) ? item : null
}
