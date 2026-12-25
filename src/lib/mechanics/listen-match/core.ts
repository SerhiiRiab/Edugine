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

/** Fewest options a live recording offers (fewer only with fewer items). */
export const MATCH_MIN_OPTIONS = 3

/** Item indexes offered for recording `current`: every item whose recording
 *  hasn't been played yet (the right one among them), topped up from the
 *  played ones (picked by `seed`) to at least MATCH_MIN_OPTIONS, so the last
 *  recordings never come down to one option. */
export function matchPool(total: number, current: number, seed: string): number[] {
  const ahead = Array.from({ length: Math.max(0, total - current) }, (_, k) => current + k)
  const want = Math.min(MATCH_MIN_OPTIONS, total)
  if (ahead.length >= want) return ahead
  let h = 2166136261
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0
  const played = Array.from({ length: Math.min(current, total) }, (_, k) => k)
    .map(i => ({ i, r: Math.imul(h ^ (i + 1), 2654435761) >>> 0 }))
    .sort((a, b) => a.r - b.r)
    .map(x => x.i)
  return [...ahead, ...played.slice(0, want - ahead.length)].sort((a, b) => a - b)
}
