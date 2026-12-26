import { oneGap } from '@/lib/mechanics/word-formation/core'
import { acceptedAnswers } from '@/lib/self-test/grading'
import type { RephraseItem } from './types'

const str = (v: unknown, max: number) => typeof v === 'string' && v.trim() !== '' && v.length <= max

/** Every accepted answer must contain the key word (Cambridge rule). */
export function answersUseKeyword(answer: string, keyword: string): boolean {
  const k = keyword.trim().toLowerCase()
  return acceptedAnswers(answer).every(a => a.toLowerCase().split(/[^a-z']+/).includes(k))
}

export function validateRephraseItem(data: unknown): data is RephraseItem {
  if (typeof data !== 'object' || data === null) return false
  const d = data as Record<string, unknown>
  return str(d.original, 300) && str(d.keyword, 30) && !/\s/.test(String(d.keyword).trim())
    && str(d.sentence, 300) && oneGap(d.sentence) && str(d.answer, 150)
    && answersUseKeyword(String(d.answer), String(d.keyword))
}

/** "I haven't seen him for years. | LAST | The ___ him was years ago. | last time I saw" (alternatives after /). */
export function parseRephraseLine(line: string, sep = '|'): RephraseItem | null {
  const [original, keyword, sentence, answer, ...rest] = line.split(sep).map(p => p.trim())
  if (rest.some(Boolean) || !original || !keyword || !sentence || !answer) return null
  const item = { original, keyword: keyword.toUpperCase(), sentence, answer }
  return validateRephraseItem(item) ? item : null
}
