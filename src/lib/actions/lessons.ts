'use server'

import { readPitch } from '@/lib/lesson-pitch'
import { randomUUID } from 'crypto'
import { createClient, getAuthedUser } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { revalidatePath } from 'next/cache'
import { after } from 'next/server'
import { trackEvent } from '@/lib/analytics/track'
import { redirect } from 'next/navigation'
import type { SupabaseClient } from '@supabase/supabase-js'
import { DUPLICATE_LESSON_BOARD_MESSAGE } from '@/lib/mechanics/lesson-board/constants'
import { LESSON_TITLE_MAX, LESSON_DESCRIPTION_MAX } from '@/lib/lesson-limits'
import { normalizeMapCodes } from '@/lib/map/lesson-codes'
import { loadMapCodeOptions } from '@/lib/map/lesson-codes-server'
import { saveSetMapCodes } from '@/lib/map/activity-codes-server'
import { checkActivityMapCode } from '@/lib/map/practice'
import { mergeActivityConfig, type ConfigPatch } from '@/lib/activity-config'
import { getCurrentProfile } from '@/lib/auth/current-profile'
import { canManageMapCodes, canManageStudentTests } from '@/lib/auth/roles'
import { normalizeTags } from '@/lib/lesson-tags'
import { keepWordAudio, readVocabulary, readVocabularyAfter, validateVocabulary, VOCAB_AFTER_MAX, type VocabEntry } from '@/lib/lesson-vocabulary'

// A lesson can have at most one lesson_board activity — the floating board
// feature (session-host-view.tsx) always loads whichever single lesson_board
// activity exists in the lesson, with no way to disambiguate between several.
// The lesson editor UI already disables picking a second one, but that's
// only a UX nicety on top of this: it's the only guard for the other
// insert paths below (linking/adding an existing content set to a lesson),
// and the only thing that can't be bypassed by a stale client or a direct
// call.
//
// Returns a message instead of throwing: Next.js redacts thrown Error
// messages from Server Actions in production builds (replacing them with
// "An error occurred in the Server Components render..."), so this
// user-facing validation has to travel back as a normal return value for
// the client to be able to show it.
async function duplicateLessonBoardError(supabase: SupabaseClient, lessonId: string, mechanicId: string): Promise<string | null> {
  if (mechanicId !== 'lesson_board') return null
  const { data: existing } = await supabase
    .from('lesson_activities')
    .select('id')
    .eq('lesson_id', lessonId)
    .eq('mechanic_id', 'lesson_board')
    .limit(1)
  if (existing && existing.length > 0) {
    return DUPLICATE_LESSON_BOARD_MESSAGE
  }
  return null
}

export async function createLesson(
  _prev: { error: string },
  formData: FormData,
): Promise<{ error: string }> {
  const title = (formData.get('title') as string | null)?.trim() ?? ''
  const description = (formData.get('description') as string | null)?.trim() ?? ''
  const language = (formData.get('language') as string | null) ?? 'en'

  if (!title) return { error: 'Title is required' }
  if (title.length > LESSON_TITLE_MAX) return { error: `Title must be ${LESSON_TITLE_MAX} characters or less` }
  if (description.length > LESSON_DESCRIPTION_MAX) return { error: `Description must be ${LESSON_DESCRIPTION_MAX} characters or less` }

  const supabase = await createClient()
  const user = await getAuthedUser(supabase)
  if (!user) return { error: 'Your session could not be verified — please try again.' }

  const { data: lesson, error } = await supabase
    .from('lessons')
    .insert({ title, description: description || null, language: language || null, owner_id: user.id })
    .select('id')
    .single()

  if (error || !lesson) return { error: error?.message ?? 'Failed to create' }

  after(() => trackEvent(user.id, 'lesson_created', { lesson_id: lesson.id }))
  revalidatePath('/tutor/lessons')
  redirect(`/tutor/lessons/${lesson.id}/edit`)
}

export async function updateLessonVisibility(
  id: string,
  visibility: 'private' | 'unlisted' | 'public',
  meta?: { slug?: string; level?: string; description?: string },
): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorized')

  if (visibility === 'public') {
    const { slug = '', level = '', description = '' } = meta ?? {}

    if (!slug || !level) return { error: 'Slug and level are required for public lessons' }
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      return { error: 'Slug may only contain lowercase letters, numbers, and hyphens' }
    }
    if (slug === 'share') return { error: '"share" is a reserved word — choose another slug' }

    const { data: existing } = await supabase
      .from('lessons')
      .select('id')
      .eq('slug', slug)
      .neq('id', id)
      .maybeSingle()

    if (existing) return { error: 'This slug is already taken — please choose another' }

    const { data: updated, error } = await supabase
      .from('lessons')
      .update({ visibility, slug, level, description: description.trim() || null })
      .eq('id', id)
      .eq('owner_id', user.id)
      .select('id')
      .single()

    if (error) throw new Error(error.message)
    if (!updated) return { error: 'Lesson not found or you do not have permission to edit it' }
  } else {
    const { data: updated, error } = await supabase
      .from('lessons')
      .update({ visibility })
      .eq('id', id)
      .eq('owner_id', user.id)
      .select('id')
      .single()

    if (error) throw new Error(error.message)
    if (!updated) return { error: 'Lesson not found or you do not have permission to edit it' }
  }

  revalidatePath('/tutor/lessons')
  revalidatePath(`/tutor/lessons/${id}/edit`)
  if (visibility === 'public' && meta?.slug) {
    revalidatePath(`/lessons/${meta.slug}`)
  }
  return {}
}

export async function updateLesson(
  id: string,
  data: { title?: string; description?: string; language?: string; tags?: string[] },
) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorized')

  const { error } = await supabase
    .from('lessons')
    .update(data.tags ? { ...data, tags: normalizeTags(data.tags) } : data)
    .eq('id', id)
    .eq('owner_id', user.id)

  if (error) throw new Error(error.message)
  revalidatePath('/tutor/lessons')
}

/**
 * Competency-map codes of a lesson (094, `lessons.map_codes`). Not tags: tags
 * are public, these are only for the editor and the map. Unknown codes are
 * refused and returned so the editor can say which.
 */
export async function updateLessonMapCodes(
  id: string,
  input: string[],
): Promise<{ codes: string[]; unknown: string[] }> {
  const profile = await getCurrentProfile()
  if (!profile || !canManageMapCodes(profile.role)) throw new Error('Only admins can edit map codes')
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorized')

  const known = (await loadMapCodeOptions(supabase)).map((o) => o.code)
  if (known.length === 0) throw new Error('Map codes are not available')
  const { codes, unknown } = normalizeMapCodes(input, known)

  // Service role: since 103 the browser roles can't write map_codes. The
  // owner check stays in the query.
  const { error } = await createAdminClient()
    .from('lessons')
    .update({ map_codes: codes })
    .eq('id', id)
    .eq('owner_id', user.id)
  if (error) throw new Error(error.message)
  return { codes, unknown }
}

export async function deleteLesson(id: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorized')

  const { error } = await supabase
    .from('lessons')
    .delete()
    .eq('id', id)
    .eq('owner_id', user.id)

  if (error) throw new Error(error.message)
  revalidatePath('/tutor/lessons')
}

export async function duplicateLesson(id: string, shareToken?: string): Promise<{ lessonId: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorized')

  const selectCols = 'title, description, language, level, tags, cover_image_url, lesson_activities(content_set_id, mechanic_id, position, mode, config)'

  let original: {
    title: string
    description: string | null
    language: string | null
    level: string | null
    tags: string[] | null
    cover_image_url: string | null
    lesson_activities: unknown
  } | null = null

  if (shareToken) {
    // A share_token match is itself the authorization here — verified via the
    // admin client, since RLS has no safe way to check "does the caller's
    // claimed token match this row" (same reasoning as
    // /lessons/share/[share_token]/page.tsx).
    const admin = createAdminClient()
    const { data } = await admin.from('lessons').select(selectCols).eq('id', id).eq('share_token', shareToken).maybeSingle()
    original = data
  }

  if (!original) {
    // Accept lessons the user owns OR that are publicly/unlisted-ly visible
    const { data } = await supabase
      .from('lessons')
      .select(selectCols)
      .eq('id', id)
      .or(`owner_id.eq.${user.id},visibility.eq.public,visibility.eq.unlisted`)
      .maybeSingle()
    original = data
  }

  if (!original) throw new Error('Not found')

  const { data: newLesson, error: insertErr } = await supabase
    .from('lessons')
    .insert({
      owner_id: user.id,
      title: `${original.title} (copy)`,
      description: original.description,
      language: original.language,
      level: original.level,
      tags: original.tags ?? [],
      cover_image_url: original.cover_image_url,
      visibility: 'private',
      // Origin for admin analytics (080) — a copy isn't the tutor's own work.
      is_copy: true,
      copied_from_lesson_id: id,
    })
    .select('id')
    .single()

  if (insertErr || !newLesson) throw new Error('Failed to duplicate')

  // Map codes (094) travel with the copy only when an admin copies: tutors
  // never see them, and since 103 only the service role reads and writes
  // them. Read separately so duplication still works before 094.
  const copier = await getCurrentProfile()
  if (copier && canManageMapCodes(copier.role)) {
    const admin = createAdminClient()
    const { data: codesRow } = await admin.from('lessons').select('map_codes').eq('id', id).maybeSingle()
    const codes = (codesRow?.map_codes ?? []) as string[]
    if (codes.length > 0) {
      await admin.from('lessons').update({ map_codes: codes }).eq('id', newLesson.id)
    }
  }

  // Vocabulary (111) travels with the copy. Read separately (service role,
  // same lesson the checks above allowed) so duplication works before 111.
  {
    const admin = createAdminClient()
    const { data: vocabRow, error: vocabErr } = await admin.from('lessons').select('vocabulary').eq('id', id).maybeSingle()
    const words = vocabErr ? [] : readVocabulary(vocabRow?.vocabulary)
    if (words.length > 0) await admin.from('lessons').update({ vocabulary: words }).eq('id', newLesson.id)
    // Where the words appear (115); skipped before that migration.
    const { data: afterRow, error: afterErr } = await admin.from('lessons').select('vocabulary_after').eq('id', id).maybeSingle()
    if (!afterErr && afterRow) {
      await admin.from('lessons').update({ vocabulary_after: readVocabularyAfter(afterRow.vocabulary_after) }).eq('id', newLesson.id)
    }
    // The student pitch (123); skipped before that migration.
    const { data: pitchRow, error: pitchErr } = await admin.from('lessons').select('student_pitch').eq('id', id).maybeSingle()
    const pitch = pitchErr ? {} : readPitch(pitchRow?.student_pitch)
    if (Object.keys(pitch).length) await admin.from('lessons').update({ student_pitch: pitch }).eq('id', newLesson.id)
  }

  const acts = (original.lesson_activities ?? []) as Array<{
    content_set_id: string
    mechanic_id: string
    position: number
    mode: string
    config: Record<string, unknown>
  }>

  if (acts.length > 0) {
    // Each activity's content_set/content_items get their own fresh copy,
    // owned by the new tutor — reusing the source content_set_id would mean
    // the "duplicate" is just a second lesson pointing at the original
    // owner's content, so editing content in one lesson silently edits the
    // other. Read via the admin client: we've already authorized access to
    // `original` above (owner check, public/unlisted visibility, or a
    // validated share_token), but that authorization doesn't help the
    // regular RLS-scoped client read a private original owner's
    // content_sets/content_items directly by id.
    const admin = createAdminClient()
    const contentSetIds = [...new Set(acts.map((a) => a.content_set_id))]
    const { data: srcSets, error: srcErr } = await admin
      .from('content_sets')
      .select('id, mechanic_id, title, description, language, scene_image_url, swipe_left_label, swipe_right_label, content_items(position, data, item_code, cluster_code)')
      .in('id', contentSetIds)

    if (srcErr) throw new Error('Failed to read source activities')

    const srcById = new Map((srcSets ?? []).map((s) => [s.id, s]))

    const newActivities: Array<{
      lesson_id: string
      content_set_id: string
      mechanic_id: string
      position: number
      mode: string
      config: Record<string, unknown>
    }> = []

    for (const a of acts) {
      const src = srcById.get(a.content_set_id)
      if (!src) continue // source content set vanished — skip rather than fail the whole copy

      const { data: newSet, error: setErr } = await supabase
        .from('content_sets')
        .insert({
          owner_id: user.id,
          mechanic_id: src.mechanic_id,
          title: src.title,
          description: src.description,
          language: (src as { language?: string }).language ?? 'en',
          scene_image_url: src.scene_image_url,
          swipe_left_label: src.swipe_left_label ?? '',
          swipe_right_label: src.swipe_right_label ?? '',
          is_copy: true,
          copied_from_set_id: src.id,
        })
        .select('id')
        .single()

      if (setErr || !newSet) throw new Error('Failed to duplicate activity')

      const items = (src.content_items ?? []) as Array<{ position: number; data: unknown; item_code: string | null; cluster_code: string | null }>
      if (items.length > 0) {
        // Item codes travel with the copy (087) — they identify the task, not the row.
        await supabase.from('content_items').insert(
          items.map((item) => ({
            set_id: newSet.id, position: item.position, data: item.data,
            item_code: item.item_code ?? null, cluster_code: item.cluster_code ?? null,
          })),
        )
      }

      newActivities.push({
        lesson_id: newLesson.id,
        content_set_id: newSet.id,
        mechanic_id: a.mechanic_id,
        position: a.position,
        mode: a.mode,
        config: a.config,
      })
    }

    if (newActivities.length > 0) {
      await supabase.from('lesson_activities').insert(newActivities)
    }
  }

  after(() => trackEvent(user.id, 'lesson_copied', {
    source_lesson_id: id,
    lesson_id: newLesson.id,
    via: shareToken ? 'share_link' : 'library',
  }))
  revalidatePath('/tutor/lessons')
  revalidatePath('/tutor/content-sets')
  return { lessonId: newLesson.id }
}

// Owner-only. Returns the lesson's existing share_token, generating and
// persisting one first if it's somehow missing (every lesson gets one by
// default at creation — see 027_lesson_visibility.sql — so this is a defensive
// fallback, not the common path). Never changes visibility: a share link
// works for a private lesson without publishing it.
export async function getOrCreateShareToken(lessonId: string): Promise<{ token: string } | { error: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Unauthorized' }

  const { data: lesson, error } = await supabase
    .from('lessons')
    .select('share_token')
    .eq('id', lessonId)
    .eq('owner_id', user.id)
    .single()

  if (error || !lesson) return { error: 'Lesson not found or you do not have permission to share it' }
  if (lesson.share_token) return { token: lesson.share_token }

  const token = randomUUID()
  const { error: updateErr } = await supabase
    .from('lessons')
    .update({ share_token: token })
    .eq('id', lessonId)
    .eq('owner_id', user.id)

  if (updateErr) return { error: 'Failed to generate share link' }
  return { token }
}

export async function addActivity(
  lessonId: string,
  data: {
    content_set_id: string
    mechanic_id: string
    mode: 'individual' | 'shared' | 'vote'
    config: Record<string, unknown>
  },
): Promise<{ id?: string; error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Unauthorized' }

  const dupError = await duplicateLessonBoardError(supabase, lessonId, data.mechanic_id)
  if (dupError) return { error: dupError }

  const { data: lastPos } = await supabase
    .from('lesson_activities')
    .select('position')
    .eq('lesson_id', lessonId)
    .order('position', { ascending: false })
    .limit(1)

  const position = lastPos && lastPos.length > 0 ? lastPos[0].position + 1 : 0

  const { data: activity, error } = await supabase
    .from('lesson_activities')
    .insert({
      lesson_id: lessonId,
      content_set_id: data.content_set_id,
      mechanic_id: data.mechanic_id,
      mode: data.mode,
      position,
      config: data.config,
    })
    .select('id')
    .single()

  if (error || !activity) return { error: error?.message ?? 'Failed to add activity' }
  after(() => trackEvent(user.id, 'activity_added', { mechanic_id: data.mechanic_id, lesson_id: lessonId }))
  return { id: activity.id }
}

// Creates a content set + lesson_activities row for a Lesson Board in one
// step, so callers (the lesson editor's "+ Lesson Board" button, the
// dashboard's minimal board-creation form) don't have to chain the
// content-set-creation and attach-to-lesson flows used for regular activities.
export async function createLessonBoard(
  lessonId: string | null,
  title = 'Lesson Board',
): Promise<{ contentSetId?: string; error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Unauthorized' }

  if (lessonId) {
    const dupError = await duplicateLessonBoardError(supabase, lessonId, 'lesson_board')
    if (dupError) return { error: dupError }
  }

  const { data: set, error: setError } = await supabase
    .from('content_sets')
    .insert({ title: title.trim() || 'Lesson Board', language: 'en', mechanic_id: 'lesson_board', owner_id: user.id })
    .select('id')
    .single()

  if (setError || !set) return { error: setError?.message ?? 'Failed to create board' }

  if (!lessonId) return { contentSetId: set.id }

  const { data: lastPos } = await supabase
    .from('lesson_activities')
    .select('position')
    .eq('lesson_id', lessonId)
    .order('position', { ascending: false })
    .limit(1)

  const position = lastPos && lastPos.length > 0 ? lastPos[0].position + 1 : 0

  const { error: activityError } = await supabase
    .from('lesson_activities')
    .insert({
      lesson_id: lessonId,
      content_set_id: set.id,
      mechanic_id: 'lesson_board',
      mode: 'shared',
      position,
      config: {},
    })

  if (activityError) return { error: activityError.message }

  after(() => trackEvent(user.id, 'activity_added', { mechanic_id: 'lesson_board', lesson_id: lessonId }))
  revalidatePath(`/tutor/lessons/${lessonId}/edit`)
  return { contentSetId: set.id }
}

export async function updateActivity(
  id: string,
  // `config` is a patch merged into the stored config (null/undefined removes a
  // key) — never a replacement, so editors that own different keys can't clobber
  // each other, and the column is never written as null.
  data: { mode?: 'individual' | 'shared' | 'vote'; config?: ConfigPatch },
) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorized')

  const update: { mode?: 'individual' | 'shared' | 'vote'; config?: Record<string, unknown> } = {}
  if (data.mode) update.mode = data.mode
  if (data.config) {
    const { data: row, error: readError } = await supabase
      .from('lesson_activities')
      .select('config')
      .eq('id', id)
      .single()
    if (readError || !row) throw new Error(readError?.message ?? 'Activity not found')
    update.config = mergeActivityConfig(row.config as Record<string, unknown> | null, data.config)
  }
  if (Object.keys(update).length === 0) return

  const { error } = await supabase.from('lesson_activities').update(update).eq('id', id)
  if (error) throw new Error(error.message)
}

export async function deleteActivity(id: string, lessonId: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorized')

  const { error } = await supabase.from('lesson_activities').delete().eq('id', id)
  if (error) throw new Error(error.message)
  revalidatePath(`/tutor/lessons/${lessonId}/edit`)
}

// Shared-only mechanics always use shared mode; everything else defaults to individual.
const SHARED_ONLY_MECHANICS = new Set(['story_builder', 'talk_time', 'speed_debate'])

export async function addContentSetToLesson(contentSetId: string, lessonId: string): Promise<{ error?: string } | void> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Unauthorized' }

  const [setResult, lastPosResult] = await Promise.all([
    // Only your own activity: RLS also lets a tutor read the sets of public /
    // unlisted lessons, and linking one would make its author's edits change
    // this lesson too. Copy someone else's lesson instead (duplicateLesson).
    supabase.from('content_sets').select('mechanic_id').eq('id', contentSetId).eq('owner_id', user.id).maybeSingle(),
    supabase.from('lesson_activities').select('position').eq('lesson_id', lessonId).order('position', { ascending: false }).limit(1),
  ])

  if (!setResult.data) return { error: 'Content set not found' }
  const mechanic_id = setResult.data.mechanic_id
  const dupError = await duplicateLessonBoardError(supabase, lessonId, mechanic_id)
  if (dupError) return { error: dupError }
  const position = lastPosResult.data && lastPosResult.data.length > 0 ? lastPosResult.data[0].position + 1 : 0
  const mode = SHARED_ONLY_MECHANICS.has(mechanic_id) ? 'shared' : 'individual'

  const { error } = await supabase.from('lesson_activities').insert({
    lesson_id: lessonId,
    content_set_id: contentSetId,
    mechanic_id,
    mode,
    position,
    config: {},
  })

  if (error) return { error: error.message }
  after(() => trackEvent(user.id, 'activity_added', { mechanic_id, lesson_id: lessonId }))
  revalidatePath(`/tutor/lessons/${lessonId}/edit`)
  redirect(`/tutor/lessons/${lessonId}/edit`)
}

// Link content set to lesson without redirecting (stays on edit page).
export async function linkContentSetToLesson(contentSetId: string, lessonId: string): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Unauthorized' }

  const [setResult, lastPosResult] = await Promise.all([
    // Only your own activity: RLS also lets a tutor read the sets of public /
    // unlisted lessons, and linking one would make its author's edits change
    // this lesson too. Copy someone else's lesson instead (duplicateLesson).
    supabase.from('content_sets').select('mechanic_id').eq('id', contentSetId).eq('owner_id', user.id).maybeSingle(),
    supabase.from('lesson_activities').select('position').eq('lesson_id', lessonId).order('position', { ascending: false }).limit(1),
  ])

  if (!setResult.data) return { error: 'Content set not found' }
  const mechanic_id = setResult.data.mechanic_id
  const dupError = await duplicateLessonBoardError(supabase, lessonId, mechanic_id)
  if (dupError) return { error: dupError }
  const position = lastPosResult.data && lastPosResult.data.length > 0 ? lastPosResult.data[0].position + 1 : 0
  const mode = SHARED_ONLY_MECHANICS.has(mechanic_id) ? 'shared' : 'individual'

  const { error } = await supabase.from('lesson_activities').insert({
    lesson_id: lessonId,
    content_set_id: contentSetId,
    mechanic_id,
    mode,
    position,
    config: {},
  })

  if (error) return { error: error.message }
  after(() => trackEvent(user.id, 'activity_added', { mechanic_id, lesson_id: lessonId }))
  revalidatePath(`/tutor/content-sets/${contentSetId}/edit`)
  revalidatePath(`/tutor/lessons/${lessonId}/edit`)
  return {}
}

// Remove a lesson_activity row without deleting the content set.
export async function unlinkContentSetFromLesson(lessonActivityId: string, contentSetId: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorized')

  // Verify ownership via lesson
  const { data: row } = await supabase
    .from('lesson_activities')
    .select('lesson_id, lessons(owner_id)')
    .eq('id', lessonActivityId)
    .single()

  const owner = (row?.lessons as unknown as { owner_id: string } | null)?.owner_id
  if (!row || owner !== user.id) throw new Error('Not found')

  const { error } = await supabase.from('lesson_activities').delete().eq('id', lessonActivityId)
  if (error) throw new Error(error.message)
  revalidatePath(`/tutor/content-sets/${contentSetId}/edit`)
  revalidatePath(`/tutor/lessons/${row.lesson_id}/edit`)
}

// ── Paginated list ───────────────────────────────────────────────────────────

export type LessonListItem = {
  id: string
  title: string
  description: string | null
  language: string | null
  activity_count: number
  updated_at: string
  visibility: string | null
  level: string | null
  slug: string | null
  tags: string[]
  cover_image_url: string | null
}

export async function fetchLessons({
  search = '',
  level = '',
  visibility = '',
  offset = 0,
  limit = 20,
}: {
  search?: string
  level?: string
  visibility?: string
  offset?: number
  limit?: number
} = {}): Promise<{ items: LessonListItem[]; hasMore: boolean }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorized')

  let query = supabase
    .from('lessons')
    .select('id, title, description, language, updated_at, visibility, level, slug, tags, cover_image_url, lesson_activities(id)')
    .eq('owner_id', user.id)
    .is('homework_for', null) // homework lessons (144) live inside their lesson
    .order('updated_at', { ascending: false })
    .range(offset, offset + limit)

  // A search term also matches an exact tag — lets clicking a tag chip (which
  // fills the search box with that tag) and typing a tag name both work through
  // this one path, instead of needing a separate tag-filter parameter.
  const term = search.trim().replace(/,/g, '')
  if (term) query = query.or(`title.ilike.%${term}%,tags.cs.{"${term.toLowerCase()}"}`)
  if (level) query = query.eq('level', level)
  if (visibility) query = query.eq('visibility', visibility)

  const { data } = await query
  const rows = data ?? []
  const hasMore = rows.length > limit
  const items = rows.slice(0, limit).map(l => ({
    id: l.id,
    title: l.title,
    description: l.description,
    language: l.language,
    updated_at: l.updated_at,
    visibility: l.visibility,
    level: l.level,
    slug: l.slug,
    tags: (l.tags ?? []) as string[],
    cover_image_url: l.cover_image_url as string | null,
    activity_count: ((l.lesson_activities ?? []) as { id: string }[]).length,
  }))
  return { items, hasMore }
}

export async function reorderActivities(lessonId: string, orderedIds: string[]) {
  const supabase = await createClient()
  // Two-pass to avoid UNIQUE(lesson_id, position) violations during reorder
  const offset = 10_000
  for (const [i, id] of orderedIds.entries()) {
    await supabase
      .from('lesson_activities')
      .update({ position: i + offset })
      .eq('id', id)
      .eq('lesson_id', lessonId)
  }
  for (const [i, id] of orderedIds.entries()) {
    await supabase
      .from('lesson_activities')
      .update({ position: i })
      .eq('id', id)
      .eq('lesson_id', lessonId)
  }
}


/**
 * Coordinator/admin: turn a lesson the user owns into a student test
 * (087: lessons.self_serve) at /test/<slug>, or back. The lesson's
 * visibility is untouched: a private lesson stays private (not listed, not
 * copyable). The address shares lessons.slug with the public library page,
 * so a public lesson keeps its public slug.
 */
export async function setLessonStudentTest(
  id: string,
  enabled: boolean,
  slugInput?: string,
): Promise<{ error?: string; slug?: string }> {
  const profile = await getCurrentProfile()
  if (!profile || !canManageStudentTests(profile.role)) return { error: 'Only admins can do this' }

  const supabase = await createClient()
  const { data: lesson } = await supabase
    .from('lessons')
    .select('id, visibility, slug')
    .eq('id', id)
    .eq('owner_id', profile.user.id)
    .maybeSingle()
  if (!lesson) return { error: 'Lesson not found or you do not have permission to edit it' }

  if (!enabled) {
    const { error } = await supabase.from('lessons').update({ self_serve: false }).eq('id', id).eq('owner_id', profile.user.id)
    if (error) return { error: error.message }
  } else {
    const slug = lesson.visibility === 'public' && lesson.slug ? lesson.slug : (slugInput ?? '').trim()
    if (!slug) return { error: 'Enter an address for the test' }
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 60) {
      return { error: 'Address may only contain lowercase letters, numbers, and hyphens' }
    }
    if (slug === 'share') return { error: '"share" is a reserved word — choose another address' }
    const { error } = await supabase
      .from('lessons')
      .update({ self_serve: true, slug })
      .eq('id', id)
      .eq('owner_id', profile.user.id)
    if (error) {
      if (error.code === '23505') return { error: 'This address is already taken — choose another' }
      return { error: error.message }
    }
    revalidatePath(`/test/${slug}`)
    revalidatePath(`/tutor/lessons/${id}/edit`)
    revalidatePath('/student')
    revalidatePath('/school')
    return { slug }
  }
  revalidatePath(`/tutor/lessons/${id}/edit`)
  revalidatePath('/student')
  revalidatePath('/school')
  return {}
}

/**
 * The lesson's vocabulary (111), from the lesson editor. Any author, own
 * lessons only (the owner check is in the query; RLS too).
 */
export async function updateLessonVocabulary(
  id: string,
  input: unknown,
): Promise<{ ok: true; entries: VocabEntry[]; warnings: string[] } | { ok: false; errors: string[] }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { ok: false, errors: ['Not signed in.'] }
  const v = validateVocabulary(input)
  if (v.errors.length) return { ok: false, errors: v.errors }
  const { data: before } = await supabase.from('lessons').select('vocabulary').eq('id', id).eq('owner_id', user.id).maybeSingle()
  const entries = keepWordAudio(v.entries, readVocabulary(before?.vocabulary))
  const { data, error } = await supabase
    .from('lessons')
    .update({ vocabulary: entries })
    .eq('id', id)
    .eq('owner_id', user.id)
    .select('id')
  if (error || !data?.length) return { ok: false, errors: ['Could not save the vocabulary.'] }
  return { ok: true, entries, warnings: v.warnings }
}

/**
 * Where the live lesson shows the words (115): after activity `after`
 * (1-based), 0 = not automatically. Own lessons only.
 */
export async function updateLessonVocabularyAfter(id: string, after: number): Promise<{ ok: boolean }> {
  if (!Number.isInteger(after) || after < 0 || after > VOCAB_AFTER_MAX) return { ok: false }
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { ok: false }
  const { data, error } = await supabase
    .from('lessons')
    .update({ vocabulary_after: after })
    .eq('id', id)
    .eq('owner_id', user.id)
    .select('id')
  return { ok: !error && !!data?.length }
}

/**
 * One activity's map code (127, `set_map_codes`; plan stage 8): the skill its
 * live results count for on a signed-in student's map. Admins only, the
 * owner's own lesson; '' clears it.
 */
export async function updateActivityMapCode(
  lessonId: string,
  setId: string,
  input: string,
): Promise<{ code: string | null }> {
  const profile = await getCurrentProfile()
  if (!profile || !canManageMapCodes(profile.role)) throw new Error('Only admins can edit map codes')
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorized')

  const admin = createAdminClient()
  const { data: act } = await admin
    .from('lesson_activities')
    .select('mechanic_id, lessons!inner(owner_id)')
    .eq('lesson_id', lessonId)
    .eq('content_set_id', setId)
    .limit(1)
    .maybeSingle()
  const owner = (act?.lessons as unknown as { owner_id: string } | null)?.owner_id
  if (!act || owner !== user.id) throw new Error('Activity not found')

  const known = new Set((await loadMapCodeOptions(supabase)).map((o) => o.code))
  const checked = checkActivityMapCode(input, act.mechanic_id as string, known)
  if ('error' in checked) throw new Error(checked.error)
  const err = await saveSetMapCodes(admin, { [setId]: checked.code }, user.id)
  if (err) throw new Error(err)
  return { code: checked.code }
}
