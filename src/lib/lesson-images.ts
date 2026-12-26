// Optional lesson covers (lessons.cover_image_url) and simulation scene images
// (content_sets.scene_image_url). Both live in the public `lesson-images`
// bucket — see 081_lesson_and_scene_images.sql.

export const LESSON_IMAGE_BUCKET = 'lesson-images'
export const LESSON_IMAGE_MAX_BYTES = 5 * 1024 * 1024
export const LESSON_IMAGE_MAX_WIDTH = 1920
export const LESSON_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']

const BUCKET_PREFIX =
  `${(process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').replace(/\/+$/, '')}/storage/v1/object/public/${LESSON_IMAGE_BUCKET}/`

// Exactly {owner uuid}/{file uuid}.{ext}: no query string, no path traversal.
const OBJECT_PATH_RE = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(webp|jpg)$/i

// A tutor can write any string into their own row through the REST API, and
// next/image throws on a host it isn't configured for — so nothing is rendered
// (or saved) unless it points into our own bucket. Anything else counts as
// "no image".
export function isLessonImageUrl(url: unknown): url is string {
  return typeof url === 'string'
    && url.startsWith(BUCKET_PREFIX)
    && OBJECT_PATH_RE.test(url.slice(BUCKET_PREFIX.length))
}

export function lessonImageOwner(url: string): string {
  return url.slice(BUCKET_PREFIX.length).split('/')[0]
}

/** Listening activities can show a picture with a recording / phrase
 *  (content_items.data.image_url; Listening Quiz: on the clip's first question). */
export const ITEM_IMAGE_MECHANICS = new Set(['listen_quiz', 'listen_choose', 'label_it'])

// ── Scene image visibility ───────────────────────────────────────────────────

export const SCENE_IMAGE_MECHANICS = new Set([
  'hidden_role', 'mission_briefing', 'drama_event', 'roleplay_quest',
])

// Mirrors where each mechanic's own panel shows the scenario text, so the image
// never appears before (or lingers after) the scenario it illustrates:
//  - hidden_role / mission_briefing: students see the scenario while reading
//    and discussing (phases 1-2); the host also sees it during role selection.
//  - drama_event: students see nothing until the tutor starts ('active').
//  - roleplay_quest: both see it from role claiming until the end.
// No state yet (still loading) means not visible.
export function isSceneImageVisible(
  mechanicId: string | null | undefined,
  viewer: 'host' | 'student',
  state: { status?: string; phase?: number } | null | undefined,
): boolean {
  if (!mechanicId || !state || !state.status || state.status === 'finished') return false
  switch (mechanicId) {
    case 'hidden_role':
    case 'mission_briefing': {
      const phase = state.phase ?? -1
      return phase === 1 || phase === 2 || (phase === 0 && viewer === 'host')
    }
    case 'drama_event':
      return state.status === 'active' || (state.status === 'waiting' && viewer === 'host')
    case 'roleplay_quest':
      return state.status === 'claiming' || state.status === 'active'
    default:
      return false
  }
}
