import type { WordFormationItem } from './types'

const str = (v: unknown, max: number) => typeof v === 'string' && v.trim() !== '' && v.length <= max
export const GAP = '___'
export const oneGap = (s: unknown): boolean => typeof s === 'string' && s.split(GAP).length === 2

export function validateWordFormationItem(data: unknown): data is WordFormationItem {
  if (typeof data !== 'object' || data === null) return false
  const d = data as Record<string, unknown>
  return str(d.sentence, 300) && oneGap(d.sentence) && str(d.base, 40) && str(d.answer, 100)
}

/** "She was very ___ in her new job. | SUCCESS | successful" (alternatives after /). */
export function parseWordFormationLine(line: string, sep = '|'): WordFormationItem | null {
  const [sentence, base, answer, ...rest] = line.split(sep).map(p => p.trim())
  if (rest.some(Boolean) || !sentence || !base || !answer) return null
  const item = { sentence, base: base.toUpperCase(), answer }
  return validateWordFormationItem(item) ? item : null
}
