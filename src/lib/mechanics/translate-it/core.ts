import type { TranslateItItem } from './types'

// Pure rules of Translate It (plan stage 12б). Tested in translate-it.test.ts.

/** The language students see the sentence in now (like VOCAB_UI_LANG). */
export const SOURCE_LANG = 'uk'

const LANG_RE = /^[a-z]{2,3}(-[A-Z]{2})?$/

/** The sentence in the student's language: that language, else the default
 *  one, else any. Empty when the item has none. */
export function sourceText(source: unknown, lang: string = SOURCE_LANG): string {
  if (!source || typeof source !== 'object') return ''
  const s = source as Record<string, unknown>
  const pick = (k: string) => (typeof s[k] === 'string' ? (s[k] as string).trim() : '')
  return pick(lang) || pick(SOURCE_LANG) || Object.values(s).find((v): v is string => typeof v === 'string' && v.trim() !== '')?.trim() || ''
}

/** Tiles are the default: only an explicit false means typing. */
export const usesTiles = (item: Pick<TranslateItItem, 'tiles'>) => item.tiles !== false

export function validateTranslateItItem(data: unknown): data is TranslateItItem {
  if (typeof data !== 'object' || data === null) return false
  const d = data as Record<string, unknown>
  if (!d.source || typeof d.source !== 'object' || Array.isArray(d.source)) return false
  const entries = Object.entries(d.source as Record<string, unknown>)
  if (entries.length === 0 || entries.length > 20) return false
  if (!entries.every(([k, v]) => LANG_RE.test(k) && typeof v === 'string' && v.length <= 300)) return false
  if (!sourceText(d.source)) return false
  return typeof d.text === 'string' && d.text.trim() !== '' && d.text.length <= 300
    && (d.tiles === undefined || typeof d.tiles === 'boolean')
    && (d.extras === undefined || (Array.isArray(d.extras) && d.extras.length <= 12 && d.extras.every(e => typeof e === 'string' && e.length <= 40)))
    && (d.note === undefined || (typeof d.note === 'string' && d.note.length <= 200))
}

/** "Речення | English sentence/alternative | extra: word, word | type | note".
 *  After the two first columns, in any order: "extra: …" (extra tiles),
 *  "type" (typing instead of tiles), anything else = a note for the teacher. */
export function parseTranslateItLine(line: string, sep = '|'): TranslateItItem | null {
  const parts = line.split(sep).map(p => p.trim())
  const [src, text] = parts
  if (!src || !text) return null
  const item: TranslateItItem = { source: { [SOURCE_LANG]: src }, text }
  const notes: string[] = []
  for (const col of parts.slice(2)) {
    if (!col) continue
    const extra = col.match(/^extras?\s*:\s*(.*)$/i)
    if (extra) {
      const words = extra[1].split(',').map(w => w.trim()).filter(Boolean)
      if (words.length) item.extras = words
    } else if (/^type$/i.test(col)) item.tiles = false
    else notes.push(col)
  }
  if (notes.length) item.note = notes.join(` ${sep} `)
  return item
}
