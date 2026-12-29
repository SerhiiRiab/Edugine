// «▶ Watch again» (owner, 2026-12-29): an activity may carry a YouTube link
// in `lesson_activities.config.videoUrl` — an exercise made from a video
// («listen again and complete»), so students can watch it again above the
// task, live and in homework. Not for Reading / Video itself (its video is
// its content). Pure, tested.
import { extractYouTubeId } from './content-block/youtube'

/** Mechanics that never carry a «Watch again» video. */
export const NO_ACTIVITY_VIDEO = new Set(['content_block', 'lesson_board'])

export function canCarryActivityVideo(mechanicId: string): boolean {
  return !NO_ACTIVITY_VIDEO.has(mechanicId)
}

/** The activity's video link, or undefined when there is none / it isn't YouTube. */
export function readActivityVideo(config: Record<string, unknown> | null | undefined, mechanicId?: string): string | undefined {
  if (mechanicId && !canCarryActivityVideo(mechanicId)) return undefined
  const v = config?.videoUrl
  if (typeof v !== 'string' || !v.trim()) return undefined
  return extractYouTubeId(v.trim()) ? v.trim() : undefined
}

/**
 * Checks a link typed by an author / sent to the API: '' or null = remove.
 * Returns the value to store (null = remove) or an error.
 */
export function checkActivityVideo(input: unknown, mechanicId: string): { videoUrl: string | null } | { error: string } {
  if (input === null || input === undefined || (typeof input === 'string' && !input.trim())) return { videoUrl: null }
  if (typeof input !== 'string') return { error: 'video_url must be a YouTube link or null.' }
  if (!canCarryActivityVideo(mechanicId)) return { error: 'This activity can’t carry a «Watch again» video.' }
  const url = input.trim()
  if (url.length > 300) return { error: 'The video link is too long.' }
  if (!extractYouTubeId(url)) return { error: 'Only YouTube links can be used for «Watch again».' }
  return { videoUrl: url }
}
