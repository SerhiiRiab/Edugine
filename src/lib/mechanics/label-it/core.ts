import { isLessonImageUrl } from '@/lib/lesson-images'
import { primaryAnswer } from '@/lib/self-test/grading'
import type { LabelItItem } from './types'

const isCoord = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 100

/** Validate an item (registry + import). */
export function validateLabelItItem(data: unknown): data is LabelItItem {
  if (typeof data !== 'object' || data === null) return false
  const d = data as Record<string, unknown>
  return typeof d.text === 'string' && d.text.trim() !== '' && d.text.length <= 100
    && isCoord(d.x) && isCoord(d.y)
    && (d.new_picture === undefined || typeof d.new_picture === 'boolean')
    && (d.image_url === undefined || d.image_url === '' || isLessonImageUrl(d.image_url))
    && (d.type === undefined || typeof d.type === 'boolean')
    && (d.extras === undefined || (Array.isArray(d.extras) && d.extras.length <= 12
      && d.extras.every(w => typeof w === 'string' && w.length <= 60)))
}

/**
 * "kettle/electric kettle | 32, 55" — the word and its point (x, y in % of
 * the picture). After the word, any order: "x, y", "new" (starts a new
 * picture), "type" (students type the words of this picture),
 * "extra: spoon, fork" (extra words in the bank).
 */
export function parseLabelItLine(line: string, sep = '|'): LabelItItem | null {
  const [text, ...rest] = line.split(sep).map(p => p.trim())
  if (!text) return null
  const item: Partial<LabelItItem> & { text: string } = { text }
  for (const part of rest) {
    if (!part) continue
    const xy = part.match(/^(\d+(?:\.\d+)?)\s*[,;\s]\s*(\d+(?:\.\d+)?)$/)
    const extra = part.match(/^extras?\s*:\s*(.*)$/i)
    if (xy) { item.x = Number(xy[1]); item.y = Number(xy[2]) }
    else if (extra) item.extras = extra[1].split(',').map(w => w.trim()).filter(Boolean)
    else if (/^(new|new picture|picture)$/i.test(part)) item.new_picture = true
    else if (/^type$/i.test(part)) item.type = true
    else return null
  }
  if (item.x === undefined || item.y === undefined) return null
  return validateLabelItItem(item) ? item : null
}

/** For each item, the index of the item that starts its picture. */
export function pictureStarts(items: Array<{ new_picture?: unknown }>): number[] {
  let start = 0
  return items.map((it, i) => {
    if (i > 0 && it.new_picture === true) start = i
    return start
  })
}

export interface LabelItPicture<T> {
  start: number
  image_url?: string
  type: boolean
  /** Item indexes of its points, in order (point n = position + 1). */
  points: number[]
  /** The bank: every point's word (first answer) + extras, de-duplicated. */
  bank: string[]
  items: T[]
}

type Raw = { text?: unknown; new_picture?: unknown; image_url?: unknown; type?: unknown; extras?: unknown }

/** The pictures of an activity, with their points and word bank. */
export function labelItPictures<T extends Raw>(items: T[]): LabelItPicture<T>[] {
  const starts = pictureStarts(items)
  const out: LabelItPicture<T>[] = []
  items.forEach((it, i) => {
    if (starts[i] === i) {
      const head = items[i]
      out.push({
        start: i,
        image_url: isLessonImageUrl(head.image_url) ? head.image_url : undefined,
        type: head.type === true,
        points: [],
        bank: [],
        items: [],
      })
    }
    const pic = out[out.length - 1]
    pic.points.push(i)
    pic.items.push(it)
  })
  for (const pic of out) {
    const head = items[pic.start]
    const words = [
      ...pic.items.map(it => primaryAnswer(String(it.text ?? ''))),
      ...(Array.isArray(head.extras) ? head.extras.filter((w): w is string => typeof w === 'string') : []),
    ].map(w => w.trim()).filter(Boolean)
    pic.bank = [...new Map(words.map(w => [w.toLowerCase(), w])).values()]
  }
  return out
}

/** The picture item `n` belongs to, and its point number (1-based). */
export function pointOf<T extends Raw>(items: T[], n: number): { picture: LabelItPicture<T>; number: number } | null {
  for (const picture of labelItPictures(items)) {
    const k = picture.points.indexOf(n)
    if (k >= 0) return { picture, number: k + 1 }
  }
  return null
}

export interface LabelPointData { x: number; y: number; new_picture?: boolean; type?: boolean }

/** The point fields of a stored item, for the live pages (undefined when not Label It). */
export function labelPoint(data: Record<string, unknown> | null | undefined): LabelPointData | undefined {
  if (!data || !isCoord(data.x) || !isCoord(data.y)) return undefined
  return {
    x: data.x as number,
    y: data.y as number,
    ...(data.new_picture === true ? { new_picture: true } : {}),
    ...(data.type === true ? { type: true } : {}),
  }
}
