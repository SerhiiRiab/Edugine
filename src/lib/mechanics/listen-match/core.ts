import { isLessonAudioUrl } from '@/lib/lesson-audio'
import type { ListenMatchItem } from './types'

export function isListenMatchItem(data: unknown): data is ListenMatchItem {
  if (typeof data !== 'object' || data === null) return false
  const d = data as Record<string, unknown>
  return typeof d.text === 'string' && d.text.trim() !== '' && d.text.length <= 300
    && (d.match === undefined || (typeof d.match === 'string' && d.match.length <= 200))
    && (d.audio_url === undefined || d.audio_url === '' || isLessonAudioUrl(d.audio_url))
}

/** "what the recording says" or "what it says | what students match it with". */
export function parseListenMatchLine(line: string, sep = '|'): ListenMatchItem | null {
  const [text, match] = line.split(sep).map(p => p.trim())
  if (!text) return null
  return match ? { text, match } : { text }
}

/** What students see for an item. */
export const matchTarget = (d: { text?: unknown; match?: unknown }): string =>
  (typeof d.match === 'string' && d.match.trim() ? d.match : String(d.text ?? '')).trim()
