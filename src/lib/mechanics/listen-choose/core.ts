import { isLessonAudioUrl } from '@/lib/lesson-audio'
import { isLessonImageUrl } from '@/lib/lesson-images'
import type { ListenChooseItem } from './types'

export function isListenChooseItem(data: unknown): data is ListenChooseItem {
  if (typeof data !== 'object' || data === null) return false
  const d = data as Record<string, unknown>
  const opts = d.options
  return typeof d.text === 'string' && d.text.trim() !== '' && d.text.length <= 300
    && Array.isArray(opts) && opts.length >= 2 && opts.length <= 6
    && opts.every(o => typeof o === 'string' && o.trim() !== '' && o.length <= 200)
    && Number.isInteger(d.correctIndex) && (d.correctIndex as number) >= 0 && (d.correctIndex as number) < opts.length
    && (d.question === undefined || (typeof d.question === 'string' && d.question.length <= 200))
    && (d.image_url === undefined || d.image_url === '' || isLessonImageUrl(d.image_url))
    && (d.audio_url === undefined || d.audio_url === '' || isLessonAudioUrl(d.audio_url))
}

/**
 * "phrase | wrong | wrong" — students hear the phrase and pick it among
 * look-alikes (the phrase is the right option).
 * "phrase | *right | wrong" — a marked option: the phrase is only what they
 * hear, the options are meanings or replies.
 */
export function parseListenChooseLine(line: string, sep = '|'): ListenChooseItem | null {
  const [text, ...rest] = line.split(sep).map(p => p.trim())
  const others = rest.filter(Boolean)
  if (!text || others.length < 1) return null
  const marked = others.map((o, i) => (o.startsWith('*') ? i : -1)).filter(i => i >= 0)
  if (marked.length > 1) return null
  if (marked.length === 1) {
    if (others.length < 2) return null
    return { text, options: others.map(o => o.replace(/^\*\s*/, '')), correctIndex: marked[0] }
  }
  return { text, options: [text, ...others], correctIndex: 0 }
}
