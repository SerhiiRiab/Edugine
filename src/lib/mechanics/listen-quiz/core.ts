import { isLessonAudioUrl } from '@/lib/lesson-audio'
import { isLessonImageUrl } from '@/lib/lesson-images'
import type { ListenQuizItem } from './types'

export const LISTEN_QUIZ_SCRIPT_MAX = 3000

/** Validate an item (registry + import). */
export function isListenQuizItem(data: unknown): data is ListenQuizItem {
  if (typeof data !== 'object' || data === null) return false
  const d = data as Record<string, unknown>
  const opts = d.options
  return typeof d.question === 'string' && d.question.trim() !== '' && d.question.length <= 300
    && Array.isArray(opts) && opts.length >= 2 && opts.length <= 6
    && opts.every(o => typeof o === 'string' && o.trim() !== '' && o.length <= 200)
    && Number.isInteger(d.correctIndex) && (d.correctIndex as number) >= 0 && (d.correctIndex as number) < opts.length
    && (d.audio_url === undefined || d.audio_url === '' || isLessonAudioUrl(d.audio_url))
    && (d.image_url === undefined || d.image_url === '' || isLessonImageUrl(d.image_url))
    && (d.script === undefined || (typeof d.script === 'string' && d.script.length <= LISTEN_QUIZ_SCRIPT_MAX))
}

/**
 * "Question? | *right | wrong | wrong" — the right option marked with *.
 * A line that starts a clip begins with its script:
 * "script: A: Have you got the receipt? / B: No, sorry. | Question? | *right | wrong".
 * In a script " / " starts a new line.
 */
export function parseListenQuizLine(line: string, sep = '|'): ListenQuizItem | null {
  let parts = line.split(sep).map(p => p.trim())
  let script: string | undefined
  const head = parts[0]?.match(/^script\s*:\s*(.*)$/i)
  if (head) {
    script = head[1].split(/\s+\/\s+/).map(l => l.trim()).filter(Boolean).join('\n')
    parts = parts.slice(1)
    if (!script) return null
  }
  const [question, ...rest] = parts
  const options = rest.filter(Boolean)
  if (!question || options.length < 2) return null
  const marked = options.map((o, i) => (o.startsWith('*') ? i : -1)).filter(i => i >= 0)
  if (marked.length !== 1) return null
  const item: ListenQuizItem = {
    question,
    options: options.map(o => o.replace(/^\*\s*/, '')),
    correctIndex: marked[0],
  }
  if (script) item.script = script
  return item
}

/** For each item, the index of the item that starts its clip (the last one with a script at or before it; 0 if none). */
export function clipStarts(items: Array<{ script?: string }>): number[] {
  let start = 0
  return items.map((it, i) => {
    if (typeof it.script === 'string' && it.script.trim()) start = i
    return start
  })
}

/** Item numbers (0-based) of the clip that item `n` belongs to. */
export function clipItemIndexes(items: Array<{ script?: string }>, n: number): number[] {
  const starts = clipStarts(items)
  const s = starts[n]
  return starts.map((v, i) => (v === s ? i : -1)).filter(i => i >= 0)
}
