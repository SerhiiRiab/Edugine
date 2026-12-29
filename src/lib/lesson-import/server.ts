import { readPitch, type Pitch } from '@/lib/lesson-pitch'
import { pictureStarts } from '@/lib/mechanics/label-it/core'
import 'server-only'
import { RECORDED_MECHANICS } from '@/lib/self-test/grading'
import { homeworkTargetProblem } from '@/lib/homework/lesson-link'
import { after } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { MECHANICS } from '@/lib/mechanics/registry'
import { loadMapCodeOptions } from '@/lib/map/lesson-codes-server'
import { loadSetMapCodes, saveSetMapCodes } from '@/lib/map/activity-codes-server'
import { canCarryMapCode, checkActivityMapCode } from '@/lib/map/practice'
import { checkActivityVideo, readActivityVideo } from '@/lib/mechanics/activity-video'
import { mergeActivityConfig } from '@/lib/activity-config'
import { NO_MAP_CODES_WARNING } from '@/lib/map/coverage'
import { canManageApiKeys, canManageMapCodes, canUseTutorCabinet, toRole, type Role } from '@/lib/auth/roles'
import { trackEvent } from '@/lib/analytics/track'
import { validateLessonImport, validateSetEdit, summarizePlan, allowedModes, type ImportError } from './core'
import { CONTENT_BLOCK_ID, primaryContentBlockItem } from '@/lib/mechanics/content-block/display-type'
import { hashApiKey } from './keys'
import { ITEM_IMAGE_MECHANICS, LESSON_IMAGE_BUCKET, SCENE_IMAGE_MECHANICS } from '@/lib/lesson-images'

/** The bucket the board editor uploads inserted pictures to (public). */
const BOARD_IMAGE_BUCKET = 'lesson-board-images'
import { readImageRequest, type ImageKind } from './image'
import { boardWithPicture, imageSize, readBoardMode, type BoardMode } from './board'
import { isUsableLessonBoardSnapshot, type LessonBoardSnapshot } from '@/lib/mechanics/lesson-board/types'
import { clipStarts } from '@/lib/mechanics/listen-quiz/core'
import { keepWordAudio, readVocabulary, readVocabularyAfter } from '@/lib/lesson-vocabulary'
import { validateTestAppend, type TestActivity } from './test-append'

export type ImportOutcome =
  | { status: 200; body: { ok: true; dry_run: true; lesson: ReturnType<typeof summarizePlan>; warnings: string[] } }
  | { status: 201; body: { ok: true; lesson_id: string; edit_path: string; warnings: string[] } }
  | { status: 400 | 403 | 500; body: { ok: false; errors: ImportError[]; warnings?: string[] } }

/** The owner of a live API key — only while they are an admin — or null. */
export async function ownerFromApiKey(key: string): Promise<{ id: string; role: Role } | null> {
  const admin = createAdminClient()
  const { data: row } = await admin
    .from('tutor_api_keys')
    .select('id, owner_id')
    .eq('key_hash', hashApiKey(key))
    .is('revoked_at', null)
    .maybeSingle()
  if (!row) return null
  const { data: profile } = await admin.from('profiles').select('role').eq('id', row.owner_id).maybeSingle()
  const role = toRole(profile?.role)
  if (!profile || !canManageApiKeys(role)) return null
  after(async () => {
    await admin.from('tutor_api_keys').update({ last_used_at: new Date().toISOString() }).eq('id', row.id)
  })
  return { id: row.owner_id as string, role }
}

/**
 * Validate and (unless dryRun) write a whole lesson for `owner`. The owner
 * always comes from the key or the session, never from the body. Writes go
 * through import_lesson() (095): one transaction, all or nothing.
 */
export async function importLesson(
  owner: { id: string; role: Role },
  body: unknown,
  dryRun: boolean,
): Promise<ImportOutcome> {
  if (!canUseTutorCabinet(owner.role)) {
    return { status: 403, body: { ok: false, errors: [{ message: 'Only tutors, coordinators and admins can import lessons.' }] } }
  }
  const admin = createAdminClient()
  const canSetMapCodes = canManageMapCodes(owner.role)
  const knownMapCodes = canSetMapCodes ? (await loadMapCodeOptions(admin)).map(o => o.code) : []

  const result = validateLessonImport(body, { mechanics: MECHANICS, canSetMapCodes, knownMapCodes })
  if (!result.ok) return { status: 400, body: { ok: false, errors: result.errors, warnings: result.warnings } }
  // Plan К5: an admin's lesson should carry map codes; say so, don't refuse.
  // Per-lesson homework (144): "homework_for" = the lesson it belongs to.
  const homeworkFor = (body as { homework_for?: unknown } | null)?.homework_for
  if (homeworkFor !== undefined && homeworkFor !== null) {
    const problem = await homeworkTargetProblem(owner.id, homeworkFor)
    if (problem) return { status: 400, body: { ok: false, errors: [{ message: problem }], warnings: result.warnings } }
    if (!result.plan.activities.some(a => RECORDED_MECHANICS.has(a.mechanic_id))) {
      result.warnings.push('Homework: no activity a student can do alone (Fill the Gap, Word Choice, …), so there is nothing to score.')
    }
  } else if (canSetMapCodes && !result.plan.map_codes?.length) result.warnings.push(NO_MAP_CODES_WARNING)

  if (dryRun) {
    return { status: 200, body: { ok: true, dry_run: true, lesson: summarizePlan(result.plan), warnings: result.warnings } }
  }

  const { data, error } = await admin.rpc('import_lesson', { p_owner: owner.id, p: result.plan })
  if (error || !data) {
    console.error('[lesson-import] import_lesson failed:', error?.code, error?.message)
    return {
      status: 500,
      body: { ok: false, errors: [{ message: 'The lesson could not be saved; nothing was written. Try again.' }], warnings: result.warnings },
    }
  }
  const lessonId = data as string
  await saveVocabularyAfter(lessonId, result.plan.vocabulary_after)
  if (!(await saveStudentPitch(lessonId, result.plan.student_pitch))) result.warnings.push(PITCH_NOT_SAVED)
  if (homeworkFor) {
    const { error: linkErr } = await admin.from('lessons').update({ homework_for: homeworkFor }).eq('id', lessonId)
    if (linkErr) result.warnings.push('"homework_for" was not saved (has migration 144 run?); the lesson was saved as an ordinary lesson.')
  }
  after(() => trackEvent(owner.id, 'lesson_created', { lesson_id: lessonId, source: 'import' }))
  return {
    status: 201,
    body: { ok: true, lesson_id: lessonId, edit_path: `/tutor/lessons/${lessonId}/edit`, warnings: result.warnings },
  }
}

// ── Edit existing lessons (096) ──────────────────────────────────────────────

type Owner = { id: string; role: Role }
const notFound = { status: 404 as const, body: { ok: false as const, errors: [{ message: 'Lesson not found in this account.' }] } }

/** The key owner's lessons, newest first. */
export async function listLessons(owner: Owner) {
  const { data, error } = await createAdminClient()
    .from('lessons')
    .select('id, title, level, visibility, self_serve, cover_image_url, updated_at, homework_for')
    .eq('owner_id', owner.id)
    .order('updated_at', { ascending: false })
    .limit(500)
  if (error) return { status: 500 as const, body: { ok: false as const, errors: [{ message: 'Could not read lessons.' }] } }
  return {
    status: 200 as const,
    body: {
      ok: true as const,
      lessons: (data ?? []).map(l => ({
        id: l.id, title: l.title, level: l.level, visibility: l.visibility,
        student_test: !!l.self_serve, cover_image_url: l.cover_image_url ?? null, updated_at: l.updated_at,
        homework_for: (l as { homework_for?: string | null }).homework_for ?? null,
      })),
    },
  }
}

type StoredItem = { data: Record<string, unknown>; position: number; item_code: string | null; cluster_code: string | null }

/** Items in position order; a Reading / Video block exports its one item. */
function exportItemsOf(mechanicId: string, raw: StoredItem[]): StoredItem[] {
  if (mechanicId === CONTENT_BLOCK_ID) {
    const one = primaryContentBlockItem(raw)
    return one ? [one] : []
  }
  return [...raw].sort((x, y) => x.position - y.position)
}

function catalogIdOf(mechanicId: string, items: StoredItem[]): string {
  if (mechanicId !== CONTENT_BLOCK_ID) return mechanicId
  return `content_block:${(items[0]?.data as { type?: string } | undefined)?.type === 'video' ? 'video' : 'reading'}`
}

const exportItem = (it: StoredItem) => ({
  ...it.data,
  ...(it.item_code ? { item_code: it.item_code } : {}),
  ...(it.cluster_code ? { cluster_code: it.cluster_code } : {}),
})

interface ActivityRow {
  content_set_id: string
  mechanic_id: string
  mode: string
  position: number
  config?: Record<string, unknown> | null
  content_sets: { title: string; scene_image_url: string | null; content_items: StoredItem[] } | null
}

/** A lesson in the import format, with activity ids, ready to edit and PUT back. */
export async function exportLesson(owner: Owner, lessonId: string) {
  const { data: lesson } = await createAdminClient()
    .from('lessons')
    .select('id, owner_id, title, description, language, level, map_codes, self_serve, cover_image_url, lesson_activities(content_set_id, mechanic_id, mode, position, config, content_sets(title, scene_image_url, content_items(data, position, item_code, cluster_code)))')
    .eq('id', lessonId)
    .maybeSingle()
  if (!lesson || lesson.owner_id !== owner.id) return notFound
  // Read on its own so the export still works before migration 111.
  const { data: vocabRow, error: vocabErr } = await createAdminClient()
    .from('lessons').select('vocabulary').eq('id', lessonId).maybeSingle()
  // Where the words appear (115); left out of the export before that migration.
  const { data: afterRow, error: afterErr } = await createAdminClient()
    .from('lessons').select('vocabulary_after').eq('id', lessonId).maybeSingle()
  // The student pitch (123); left out of the export before that migration.
  const { data: pitchRow, error: pitchErr } = await createAdminClient()
    .from('lessons').select('student_pitch').eq('id', lessonId).maybeSingle()
  // Per-lesson homework (144), read-only here; left out before the migration.
  const { data: hwRow, error: hwErr } = await createAdminClient()
    .from('lessons').select('homework_for').eq('id', lessonId).maybeSingle()
  const { data: hwChild } = hwErr ? { data: null } : await createAdminClient()
    .from('lessons').select('id').eq('homework_for', lessonId).maybeSingle()

  const acts = ((lesson.lesson_activities ?? []) as unknown as ActivityRow[]).sort((a, b) => a.position - b.position)
  // Activity map codes (127): admins only, read-only here (set them with
  // PUT /api/lessons/<id>/activity-codes); left out before the migration.
  const setCodes = canManageMapCodes(owner.role) && !lesson.self_serve
    ? await loadSetMapCodes(createAdminClient(), acts.map(a => a.content_set_id))
    : null
  const activities = acts.map(a => {
    const items = exportItemsOf(a.mechanic_id, a.content_sets?.content_items ?? [])
    const mechanic = catalogIdOf(a.mechanic_id, items)
    return {
      id: a.content_set_id,
      mechanic,
      title: a.content_sets?.title ?? '',
      // The mode the editor shows: old rows can hold one the mechanic can't
      // run in (e.g. roleplay_quest stored as individual, always played shared).
      mode: (allowedModes(a.mechanic_id) as string[]).includes(a.mode) ? a.mode : allowedModes(a.mechanic_id)[0],
      // Read-only (PUT ignores it): set in the editor, simulations only.
      ...(SCENE_IMAGE_MECHANICS.has(a.mechanic_id) ? { scene_image_url: a.content_sets?.scene_image_url ?? null } : {}),
      ...(setCodes && canCarryMapCode(a.mechanic_id) ? { map_code: setCodes[a.content_set_id] ?? null } : {}),
      // «Watch again» (read-only here; PUT /api/lessons/<id>/activity-video sets it).
      ...(readActivityVideo(a.config, a.mechanic_id) ? { video_url: readActivityVideo(a.config, a.mechanic_id) } : {}),
      ...(a.mechanic_id === 'lesson_board' ? {} : { items: items.map(exportItem) }),
    }
  })
  return {
    status: 200 as const,
    body: {
      ok: true as const,
      lesson_id: lesson.id,
      student_test: !!lesson.self_serve,
      ...(hwErr ? {} : { homework_for: (hwRow?.homework_for as string | null) ?? null, homework_lesson_id: (hwChild?.id as string | undefined) ?? null }),
      lesson: {
        title: lesson.title,
        description: lesson.description ?? '',
        language: lesson.language ?? 'en',
        level: lesson.level,
        // Read-only (PUT ignores it): uploaded in the lesson editor.
        cover_image_url: lesson.cover_image_url ?? null,
        ...(canManageMapCodes(owner.role) ? { map_codes: lesson.map_codes ?? [] } : {}),
        ...(vocabErr ? {} : { vocabulary: readVocabulary(vocabRow?.vocabulary) }),
        ...(afterErr || !afterRow ? {} : { vocabulary_after: readVocabularyAfter((afterRow as { vocabulary_after?: unknown }).vocabulary_after) }),
        ...(pitchErr || !pitchRow ? {} : { student_pitch: readPitch((pitchRow as { student_pitch?: unknown }).student_pitch) }),
        activities,
      },
    },
  }
}

/**
 * Replace a lesson from JSON (the export format). Activities with "id" are
 * updated in place, new ones created, left-out ones unlinked (sets stay in
 * My Activities). Student-test lessons are refused. One transaction (096).
 */
export async function updateLessonFromJson(owner: Owner, lessonId: string, body: unknown, dryRun: boolean) {
  if (!canManageApiKeys(owner.role)) {
    return { status: 403 as const, body: { ok: false as const, errors: [{ message: 'Admins only.' }] } }
  }
  const admin = createAdminClient()
  const { data: lesson } = await admin
    .from('lessons')
    .select('id, owner_id, self_serve, map_codes, lesson_activities(content_set_id)')
    .eq('id', lessonId)
    .maybeSingle()
  if (!lesson || lesson.owner_id !== owner.id) return notFound
  if (lesson.self_serve) {
    return {
      status: 409 as const,
      body: { ok: false as const, errors: [{ message: 'This lesson is a student test (/test/…); it is edited only in the lesson editor, so students\' answers and maps stay intact.' }] },
    }
  }

  const knownMapCodes = canManageMapCodes(owner.role) ? (await loadMapCodeOptions(admin)).map(o => o.code) : []
  const result = validateLessonImport(body, {
    mechanics: MECHANICS, canSetMapCodes: canManageMapCodes(owner.role), knownMapCodes, allowIds: true,
  })
  if (!result.ok) return { status: 400 as const, body: { ok: false as const, errors: result.errors, warnings: result.warnings } }

  // Ids must be this lesson's own activities, not shared with another lesson.
  const inLesson = new Set(((lesson.lesson_activities ?? []) as { content_set_id: string }[]).map(a => a.content_set_id))
  const ids = result.plan.activities.map(a => a.set_id).filter((x): x is string => !!x)
  const errors: ImportError[] = []
  const warnings = [...result.warnings]
  // Plan К5: "map_codes" left out keeps the lesson's codes; warn when it ends up with none.
  const finalCodes = result.plan.map_codes ?? ((lesson.map_codes as string[] | null) ?? [])
  if (canManageMapCodes(owner.role) && !finalCodes.length) warnings.push(NO_MAP_CODES_WARNING)
  const { data: elsewhere } = ids.length
    ? await admin.from('lesson_activities').select('content_set_id').in('content_set_id', ids).neq('lesson_id', lessonId)
    : { data: [] as { content_set_id: string }[] }
  const shared = new Set((elsewhere ?? []).map(r => r.content_set_id))
  result.plan.activities.forEach((a, i) => {
    if (!a.set_id) return
    if (!inLesson.has(a.set_id)) errors.push({ activity: i + 1, message: `"id" ${a.set_id} is not an activity of this lesson. Leave "id" out to add a new one.` })
    else if (shared.has(a.set_id)) {
      // Copy on write: the other lesson keeps its version untouched.
      warnings.push(`Activity ${i + 1}: also used in another lesson — saved as a new copy for this lesson (the other lesson is unchanged; this activity's settings such as instructions and its map code start empty).`)
      delete a.set_id
      delete a.keep_items
    }
  })
  if (errors.length) return { status: 400 as const, body: { ok: false as const, errors, warnings } }

  const kept = new Set(result.plan.activities.map(a => a.set_id).filter(Boolean))
  const removed = [...inLesson].filter(id => !kept.has(id)).length
  const summary = { ...summarizePlan(result.plan), unlinked: removed }

  if (dryRun) return { status: 200 as const, body: { ok: true as const, dry_run: true as const, lesson: summary, warnings } }

  if (result.plan.vocabulary) {
    // Keep recordings of words the PUT sends without audio_url.
    const { data: had } = await admin.from('lessons').select('vocabulary').eq('id', lessonId).maybeSingle()
    result.plan.vocabulary = keepWordAudio(result.plan.vocabulary, readVocabulary(had?.vocabulary))
  }
  const { error } = await admin.rpc('update_lesson', { p_owner: owner.id, p_lesson: lessonId, p: result.plan })
  if (error) {
    console.error('[lesson-import] update_lesson failed:', error.code, error.message)
    return {
      status: 500 as const,
      body: { ok: false as const, errors: [{ message: 'The lesson could not be saved; nothing was changed. Try again.' }], warnings },
    }
  }
  await saveVocabularyAfter(lessonId, result.plan.vocabulary_after)
  if (!(await saveStudentPitch(lessonId, result.plan.student_pitch))) warnings.push(PITCH_NOT_SAVED)
  return {
    status: 200 as const,
    body: { ok: true as const, lesson_id: lessonId, edit_path: `/tutor/lessons/${lessonId}/edit`, lesson: summary, warnings },
  }
}

// ── Activity map codes (127, plan stage 8) ──────────────────────────────────

/**
 * Set the map codes of a lesson's activities: `{ "codes": { "<activity id>":
 * "G11.3" | null } }` (null / "" clears). All or nothing: any bad entry →
 * 400, nothing saved. Admins only, own lessons, not student tests. A set
 * used in several lessons has one code: `used_elsewhere` names those.
 */
export async function updateActivityCodes(owner: Owner, lessonId: string, body: unknown, dryRun: boolean) {
  if (!canManageMapCodes(owner.role)) {
    return { status: 403 as const, body: { ok: false as const, errors: [{ message: 'Admins only.' }] } }
  }
  const admin = createAdminClient()
  const { data: lesson } = await admin
    .from('lessons')
    .select('id, owner_id, self_serve, lesson_activities(content_set_id, mechanic_id, position, content_sets(title))')
    .eq('id', lessonId)
    .maybeSingle()
  if (!lesson || lesson.owner_id !== owner.id) return notFound
  if (lesson.self_serve) {
    return { status: 409 as const, body: { ok: false as const, errors: [{ message: 'A student test has no live results; its items carry test codes instead.' }] } }
  }
  const raw = (body as { codes?: unknown } | null)?.codes
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { status: 400 as const, body: { ok: false as const, errors: [{ message: '"codes" must be an object: { "<activity id>": "G11.3" or null }.' }] } }
  }
  const acts = ((lesson.lesson_activities ?? []) as unknown as { content_set_id: string; mechanic_id: string; position: number; content_sets: { title: string } | null }[])
    .sort((a, b) => a.position - b.position)
  const byId = new Map(acts.map(a => [a.content_set_id, a]))
  const known = new Set((await loadMapCodeOptions(admin)).map(o => o.code))
  if (known.size === 0) return { status: 500 as const, body: { ok: false as const, errors: [{ message: 'The map is not available.' }] } }

  const errors: ImportError[] = []
  const codes: Record<string, string | null> = {}
  for (const [id, value] of Object.entries(raw as Record<string, unknown>)) {
    const act = byId.get(id)
    if (!act) { errors.push({ message: `${id} is not an activity of this lesson.` }); continue }
    if (value !== null && typeof value !== 'string') { errors.push({ activity: acts.indexOf(act) + 1, message: 'A code must be a string or null.' }); continue }
    const checked = checkActivityMapCode(value, act.mechanic_id, known)
    if ('error' in checked) errors.push({ activity: acts.indexOf(act) + 1, message: checked.error })
    else codes[id] = checked.code
  }
  if (errors.length) return { status: 400 as const, body: { ok: false as const, errors } }

  const ids = Object.keys(codes)
  const { data: elsewhere } = ids.length
    ? await admin.from('lesson_activities').select('content_set_id, lessons(title)').in('content_set_id', ids).neq('lesson_id', lessonId)
    : { data: [] as { content_set_id: string; lessons: unknown }[] }
  const warnings = (elsewhere ?? []).map(r => {
    const i = acts.findIndex(a => a.content_set_id === r.content_set_id) + 1
    return `Activity ${i}: also in «${(r.lessons as { title?: string } | null)?.title ?? 'another lesson'}» — the code applies there too.`
  })

  if (!dryRun) {
    const err = await saveSetMapCodes(admin, codes, owner.id)
    if (err) {
      console.error('[activity-codes] save failed:', err)
      return { status: 500 as const, body: { ok: false as const, errors: [{ message: 'Could not save; nothing was changed. Is migration 127 applied?' }] } }
    }
  }
  const current = (await loadSetMapCodes(admin, acts.map(a => a.content_set_id))) ?? {}
  const after = dryRun ? { ...current, ...codes } : current
  return {
    status: 200 as const,
    body: {
      ok: true as const,
      ...(dryRun ? { dry_run: true as const } : {}),
      activities: acts.map((a, i) => ({
        n: i + 1,
        id: a.content_set_id,
        mechanic: a.mechanic_id,
        title: a.content_sets?.title ?? '',
        ...(canCarryMapCode(a.mechanic_id) ? { map_code: after[a.content_set_id] ?? null } : { map_code: 'n/a' }),
      })),
      warnings,
    },
  }
}

// ── Edit one activity in place (101) ─────────────────────────────────────────

const setNotFound = { status: 404 as const, body: { ok: false as const, errors: [{ message: 'Activity not found in this account.' }] } }

type SetRow = {
  id: string
  owner_id: string
  title: string
  description: string | null
  mechanic_id: string
  scene_image_url: string | null
  swipe_left_label: string | null
  swipe_right_label: string | null
  content_items: StoredItem[]
  lesson_activities: { lesson_id: string; lessons: { title: string; visibility: string | null; self_serve: boolean | null } | null }[]
}

async function loadSet(setId: string) {
  const { data } = await createAdminClient()
    .from('content_sets')
    .select('id, owner_id, title, description, mechanic_id, scene_image_url, swipe_left_label, swipe_right_label, content_items(data, position, item_code, cluster_code), lesson_activities(lesson_id, lessons(title, visibility, self_serve))')
    .eq('id', setId)
    .maybeSingle()
  return data as unknown as SetRow | null
}

/** Every lesson the set is in (once each) — an edit shows in all of them. */
function usedIn(set: SetRow) {
  const seen = new Map<string, { lesson_id: string; title: string; visibility: string | null; student_test: boolean }>()
  for (const a of set.lesson_activities ?? []) {
    if (!seen.has(a.lesson_id)) {
      seen.set(a.lesson_id, {
        lesson_id: a.lesson_id, title: a.lessons?.title ?? '', visibility: a.lessons?.visibility ?? null,
        student_test: !!a.lessons?.self_serve,
      })
    }
  }
  return [...seen.values()]
}

/** One activity in the lesson-import format, plus the lessons that use it. */
export async function exportSet(owner: Owner, setId: string) {
  const set = await loadSet(setId)
  if (!set || set.owner_id !== owner.id) return setNotFound
  const items = exportItemsOf(set.mechanic_id, set.content_items ?? [])
  return {
    status: 200 as const,
    body: {
      ok: true as const,
      set_id: set.id,
      used_in: usedIn(set),
      activity: {
        mechanic: catalogIdOf(set.mechanic_id, items),
        title: set.title,
        // Read-only (PUT ignores it): set in the editor, simulations only.
        ...(SCENE_IMAGE_MECHANICS.has(set.mechanic_id) ? { scene_image_url: set.scene_image_url ?? null } : {}),
        // "" = the default label (Wrong / Correct).
        ...(set.mechanic_id === 'swipe_battle' ? { swipe_labels: { left: set.swipe_left_label ?? '', right: set.swipe_right_label ?? '' } } : {}),
        ...(set.mechanic_id === 'lesson_board' ? {} : { description: set.description ?? '', items: items.map(exportItem) }),
      },
    },
  }
}

/**
 * Delete one activity (content set) of the key owner — only when no lesson
 * uses it any more (an unlinked set left in My Activities). Admin key only;
 * `dryRun` checks and deletes nothing. Items go with it (ON DELETE CASCADE).
 */
export async function deleteSetFromApi(owner: Owner, setId: string, dryRun: boolean) {
  if (!canManageApiKeys(owner.role)) {
    return { status: 403 as const, body: { ok: false as const, errors: [{ message: 'Admins only.' }] } }
  }
  const set = await loadSet(setId)
  if (!set || set.owner_id !== owner.id) return setNotFound
  const lessons = usedIn(set)
  if (lessons.length > 0) {
    return { status: 409 as const, body: { ok: false as const, used_in: lessons, errors: [{ message: `Used in ${lessons.length} lesson(s): remove it from them first.` }] } }
  }
  const db = createAdminClient()
  const { count } = await db.from('sessions').select('id', { count: 'exact', head: true }).eq('set_id', setId)
  if (count && count > 0) {
    return { status: 409 as const, body: { ok: false as const, errors: [{ message: `Still referenced by ${count} session(s); try again later.` }] } }
  }
  const summary = { set_id: set.id, title: set.title, mechanic: set.mechanic_id }
  if (dryRun) return { status: 200 as const, body: { ok: true as const, dry_run: true, ...summary } }
  const { error } = await db.from('content_sets').delete().eq('id', setId).eq('owner_id', owner.id)
  if (error) return { status: 500 as const, body: { ok: false as const, errors: [{ message: error.message }] } }
  return { status: 200 as const, body: { ok: true as const, deleted: true, ...summary } }
}

/**
 * Replace one activity's title, items and/or description in place (update_set,
 * 101 + 102; items or description left out = kept). The set
 * is NOT copied: every lesson that uses it gets the change (listed in
 * "used_in"). Refused when one of those lessons is a student test.
 */
export async function updateSetFromJson(owner: Owner, setId: string, body: unknown, dryRun: boolean) {
  if (!canManageApiKeys(owner.role)) {
    return { status: 403 as const, body: { ok: false as const, errors: [{ message: 'Admins only.' }] } }
  }
  const set = await loadSet(setId)
  if (!set || set.owner_id !== owner.id) return setNotFound
  const lessons = usedIn(set)
  if (lessons.some(l => l.student_test)) {
    return {
      status: 409 as const,
      body: { ok: false as const, errors: [{ message: 'This activity is in a student test (/test/…); it is edited only in the editor, so students\' answers and maps stay intact.' }] },
    }
  }

  const items = exportItemsOf(set.mechanic_id, set.content_items ?? [])
  const result = validateSetEdit(body, { mechanics: MECHANICS, mechanic: catalogIdOf(set.mechanic_id, items), currentTitle: set.title })
  if (!result.ok) return { status: 400 as const, body: { ok: false as const, errors: result.errors, warnings: result.warnings } }

  const summary = {
    title: result.title,
    items: result.items ? result.items.length : 'kept',
    description: result.description === undefined ? 'kept' : result.description === '' ? 'cleared' : `${result.description.length} characters`,
    ...(result.swipe_labels ? { swipe_labels: result.swipe_labels } : {}),
    used_in: lessons,
  }
  // "keep_ids": true — the same number of items, each row updated where it
  // is (by position), so item ids stay: homework answers (item_responses.item_id)
  // and resumes keep pointing at them. For wording fixes in sets students used.
  const keepIds = typeof body === 'object' && body !== null && (body as Record<string, unknown>).keep_ids === true
  let keptRows: Array<{ id: string }> = []
  if (keepIds) {
    if (!result.items) return { status: 400 as const, body: { ok: false as const, errors: [{ message: '"keep_ids" needs "items" (or "lines").' }], warnings: result.warnings } }
    const { data: rows } = await createAdminClient().from('content_items').select('id').eq('set_id', setId).order('position')
    keptRows = (rows ?? []) as Array<{ id: string }>
    if (keptRows.length !== result.items.length) {
      return { status: 400 as const, body: { ok: false as const, errors: [{ message: `"keep_ids": send exactly ${keptRows.length} items, the same number the activity has (got ${result.items.length}).` }], warnings: result.warnings } }
    }
    Object.assign(summary, { items: `${keptRows.length} (ids kept)` })
  }
  if (dryRun) return { status: 200 as const, body: { ok: true as const, dry_run: true as const, activity: summary, warnings: result.warnings } }

  if (keepIds && result.items) {
    const admin = createAdminClient()
    const setFields: Record<string, unknown> = { title: result.title }
    if (result.description !== undefined) setFields.description = result.description || null
    const { error: setErr } = await admin.from('content_sets').update(setFields).eq('id', setId).eq('owner_id', owner.id)
    let failed = !!setErr
    for (let i = 0; i < keptRows.length && !failed; i++) {
      const it = result.items[i]
      const { error: itemErr } = await admin.from('content_items')
        .update({ data: it.data, item_code: it.item_code ?? null, cluster_code: it.cluster_code ?? null })
        .eq('id', keptRows[i].id).eq('set_id', setId)
      if (itemErr) { failed = true; console.error('[lesson-import] keep_ids item failed:', itemErr.code, itemErr.message) }
    }
    if (failed) {
      return { status: 500 as const, body: { ok: false as const, errors: [{ message: 'The activity was not fully saved (items are updated one by one). Send it again.' }], warnings: result.warnings } }
    }
    return { status: 200 as const, body: { ok: true as const, set_id: setId, activity: summary, warnings: result.warnings } }
  }

  const { error } = await createAdminClient().rpc('update_set', {
    p_owner: owner.id, p_set: setId,
    p: { title: result.title, ...(result.items ? { items: result.items } : {}) },
    // Always sent: before migration 102 the call then fails (no such function)
    // instead of the 101 version ignoring it — or emptying a set whose items
    // were left out. null = keep the description.
    p_description: result.description ?? null,
  })
  if (error) {
    console.error('[lesson-import] update_set failed:', error.code, error.message)
    return {
      status: 500 as const,
      body: { ok: false as const, errors: [{ message: 'The activity could not be saved; nothing was changed. Try again.' }], warnings: result.warnings },
    }
  }
  if (result.swipe_labels) {
    const { error: labelErr } = await createAdminClient().from('content_sets')
      .update({ swipe_left_label: result.swipe_labels.left, swipe_right_label: result.swipe_labels.right })
      .eq('id', setId).eq('owner_id', owner.id)
    if (labelErr) {
      console.error('[lesson-import] swipe labels failed:', labelErr.code, labelErr.message)
      result.warnings.push('The swipe labels were not saved; the rest was. Try again with only "swipe_labels".')
    }
  }
  return { status: 200 as const, body: { ok: true as const, set_id: setId, activity: summary, warnings: result.warnings } }
}

/**
 * `vocabulary_after` (115) isn't part of import_lesson / update_lesson: it is
 * written right after them, the lesson already checked as the owner's. Not
 * given = nothing written. A failure (e.g. before 115) is logged, not fatal.
 */
async function saveVocabularyAfter(lessonId: string, value: number | undefined) {
  if (value === undefined) return
  const { error } = await createAdminClient().from('lessons').update({ vocabulary_after: value }).eq('id', lessonId)
  if (error) console.error('[lesson-import] vocabulary_after not saved:', error.code, error.message)
}

const PITCH_NOT_SAVED = '"student_pitch" was not saved (has migration 123 run?); the rest of the lesson was.'

/**
 * `student_pitch` (123), like `vocabulary_after`: written right after the RPC.
 * Not given = nothing written. Returns false when the write failed.
 */
async function saveStudentPitch(lessonId: string, value: Pitch | undefined): Promise<boolean> {
  if (value === undefined) return true
  const { error } = await createAdminClient().from('lessons').update({ student_pitch: value }).eq('id', lessonId)
  if (error) console.error('[lesson-import] student_pitch not saved:', error.code, error.message)
  return !error
}

// ── Append to a student test (120) ───────────────────────────────────────────

/**
 * Add lines to existing activities and / or new activities at the end of a
 * student test (self_serve), e.g. My English Map. Append only — nothing in
 * the test changes, so students in the middle of it and their maps are
 * safe. Validation: validateTestAppend (test-append.ts); write:
 * append_student_test() in one transaction.
 */
export async function appendToStudentTest(owner: Owner, lessonId: string, body: unknown, dryRun: boolean) {
  if (!canManageApiKeys(owner.role)) {
    return { status: 403 as const, body: { ok: false as const, errors: [{ message: 'Admins only.' }] } }
  }
  const admin = createAdminClient()
  const { data: lesson } = await admin
    .from('lessons')
    .select('id, owner_id, self_serve, lesson_activities(content_set_id, mechanic_id, position, content_sets(title, content_items(data, position, item_code, cluster_code)))')
    .eq('id', lessonId)
    .maybeSingle()
  if (!lesson || lesson.owner_id !== owner.id) return notFound
  if (!lesson.self_serve) {
    return {
      status: 409 as const,
      body: { ok: false as const, errors: [{ message: 'This lesson is not a student test; edit it with PUT /api/lessons/<id>.' }] },
    }
  }
  const acts = ((lesson.lesson_activities ?? []) as unknown as ActivityRow[]).sort((a, b) => a.position - b.position)
  const setIds = acts.map(a => a.content_set_id)
  const [{ data: elsewhere }, { data: mapItems }] = await Promise.all([
    setIds.length
      ? admin.from('lesson_activities').select('content_set_id').in('content_set_id', setIds).neq('lesson_id', lessonId)
      : Promise.resolve({ data: [] as { content_set_id: string }[] }),
    admin.from('map_items').select('item_code'),
  ])
  const shared = new Set((elsewhere ?? []).map(r => r.content_set_id))
  const activities: TestActivity[] = acts.map(a => {
    const stored = a.content_sets?.content_items ?? []
    return {
      id: a.content_set_id,
      mechanic: catalogIdOf(a.mechanic_id, exportItemsOf(a.mechanic_id, stored)),
      title: a.content_sets?.title ?? '',
      itemCodes: [...new Set(stored.map(i => i.item_code).filter((c): c is string => !!c))],
      shared: shared.has(a.content_set_id),
    }
  })

  const result = validateTestAppend(body, {
    mechanics: MECHANICS, canSetMapCodes: false, knownMapCodes: [], activities,
    knownItemCodes: (mapItems ?? []).map(r => r.item_code as string),
  })
  if (!result.ok) return { status: 400 as const, body: { ok: false as const, errors: result.errors, warnings: result.warnings } }

  const summary = {
    appended: result.plan.append.map(a => ({ id: a.set_id, title: a.title, items: a.items.length, item_codes: a.items.map(i => i.item_code).filter(Boolean) })),
    new_activities: result.plan.activities.map(a => ({ title: a.title, mechanic: a.mechanic_id, mode: a.mode, items: a.items.length, item_codes: a.items.map(i => i.item_code).filter(Boolean) })),
  }
  if (dryRun) return { status: 200 as const, body: { ok: true as const, dry_run: true as const, test: summary, warnings: result.warnings } }

  const { error } = await admin.rpc('append_student_test', {
    p_owner: owner.id, p_lesson: lessonId,
    p: {
      append: result.plan.append.map(a => ({ set_id: a.set_id, items: a.items })),
      activities: result.plan.activities.map(a => ({ title: a.title, mechanic_id: a.mechanic_id, mode: a.mode, items: a.items })),
    },
  })
  if (error) {
    console.error('[lesson-import] append_student_test failed:', error.code, error.message)
    return {
      status: 500 as const,
      body: { ok: false as const, errors: [{ message: 'Nothing was added (the test is unchanged). Has migration 120 been run? Try again.' }], warnings: result.warnings },
    }
  }
  return { status: 200 as const, body: { ok: true as const, lesson_id: lessonId, test: summary, warnings: result.warnings } }
}

/**
 * PUT /api/lessons/<id>/image — a lesson cover or a simulation's scene image,
 * sent as base64 WebP / JPEG (admin key, own lessons; the editor's upload
 * does the same in the browser). A new file every time, like the editor, so
 * nothing cached goes stale. A scene image belongs to the activity's set:
 * every lesson using that set shows it (listed in `used_in`).
 */
export async function setLessonImage(owner: Owner, lessonId: string, body: unknown, dryRun: boolean) {
  if (!canManageApiKeys(owner.role)) {
    return { status: 403 as const, body: { ok: false as const, errors: [{ message: 'Admins only.' }] } }
  }
  const req = readImageRequest(body)
  if (!req.ok) return { status: 400 as const, body: { ok: false as const, errors: [{ message: req.error }] } }
  const admin = createAdminClient()
  const { data: lesson } = await admin
    .from('lessons')
    .select('id, owner_id, slug, title, lesson_activities(content_set_id, mechanic_id)')
    .eq('id', lessonId)
    .maybeSingle()
  if (!lesson || lesson.owner_id !== owner.id) return notFound
  const acts = (lesson.lesson_activities ?? []) as { content_set_id: string; mechanic_id: string }[]

  let setId: string | null = null
  let usedIn: string[] = []
  if (req.target !== 'cover') {
    const activity = req.target.activity
    const act = acts.find(a => a.content_set_id === activity)
    if (!act) return { status: 400 as const, body: { ok: false as const, errors: [{ message: `${activity} is not an activity of this lesson.` }] } }
    if (req.target.item !== undefined) return setItemImage(owner, act, req.target.item, req.bytes, req.kind, dryRun)
    if (act.mechanic_id === 'lesson_board') {
      const b = (body ?? {}) as { board?: unknown; locked?: unknown }
      const mode = readBoardMode(b.board)
      if (typeof mode !== 'string') return { status: 400 as const, body: { ok: false as const, errors: [{ message: mode.error }] } }
      if (b.locked !== undefined && typeof b.locked !== 'boolean') {
        return { status: 400 as const, body: { ok: false as const, errors: [{ message: '"locked" must be true or false.' }] } }
      }
      return setBoardPicture(act.content_set_id, req.bytes, req.kind, mode, b.locked !== false, dryRun)
    }
    if (!SCENE_IMAGE_MECHANICS.has(act.mechanic_id)) {
      return { status: 400 as const, body: { ok: false as const, errors: [{ message: `A scene image is only for ${[...SCENE_IMAGE_MECHANICS].join(', ')}.` }] } }
    }
    setId = act.content_set_id
    const { data: rows } = await admin.from('lesson_activities').select('lessons(title)').eq('content_set_id', setId)
    usedIn = (rows ?? []).map(r => (r.lessons as unknown as { title: string } | null)?.title ?? '').filter(Boolean)
  }
  const summary = { target: setId ? 'scene' : 'cover', kb: Math.round(req.bytes.length / 1024), type: req.kind.contentType, ...(setId ? { used_in: usedIn } : {}) }
  if (dryRun) return { status: 200 as const, body: { ok: true as const, dry_run: true, ...summary } }

  const bucket = admin.storage.from(LESSON_IMAGE_BUCKET)
  const path = `${owner.id}/${crypto.randomUUID()}.${req.kind.ext}`
  const { error: upErr } = await bucket.upload(path, req.bytes, { contentType: req.kind.contentType, cacheControl: '31536000' })
  if (upErr) return { status: 500 as const, body: { ok: false as const, errors: [{ message: `Upload failed: ${upErr.message}` }] } }
  const url = bucket.getPublicUrl(path).data.publicUrl
  const { error } = setId
    ? await admin.from('content_sets').update({ scene_image_url: url }).eq('id', setId).eq('owner_id', owner.id)
    : await admin.from('lessons').update({ cover_image_url: url }).eq('id', lessonId).eq('owner_id', owner.id)
  if (error) return { status: 500 as const, body: { ok: false as const, errors: [{ message: 'The image was uploaded but could not be saved.' }] } }
  return { status: 200 as const, body: { ok: true as const, url, ...summary } }
}

/** A picture on the lesson's prepared Lesson Board (the scene every live
 *  session starts from). Stored in the board bucket like the editor's own
 *  uploads; the set's single item keeps the Excalidraw snapshot. */
async function setBoardPicture(
  setId: string, bytes: Uint8Array, kind: ImageKind, mode: BoardMode, locked: boolean, dryRun: boolean,
) {
  const bad = (status: 400 | 500, message: string) => ({ status, body: { ok: false as const, errors: [{ message }] } })
  const size = imageSize(bytes, kind)
  if (!size) return bad(400, 'Could not read the picture\'s size; send a normal WebP or JPEG.')
  const admin = createAdminClient()
  const { data: items } = await admin.from('content_items').select('id, data').eq('set_id', setId).order('position').limit(1)
  const item = (items ?? [])[0] as { id: string; data: Record<string, unknown> } | undefined
  const raw = item?.data?.snapshot
  const current: LessonBoardSnapshot | null = isUsableLessonBoardSnapshot(raw) ? raw : null
  const { data: rows } = await admin.from('lesson_activities').select('lessons(title)').eq('content_set_id', setId)
  const usedIn = (rows ?? []).map(r => (r.lessons as unknown as { title: string } | null)?.title ?? '').filter(Boolean)
  const summary = { target: 'board', board: mode, locked, width: size.width, height: size.height, kb: Math.round(bytes.length / 1024), type: kind.contentType, used_in: usedIn }
  if (dryRun) return { status: 200 as const, body: { ok: true as const, dry_run: true, ...summary } }

  const fileId = crypto.randomUUID().replace(/-/g, '')
  const path = `${fileId}.${kind.ext}`
  const bucket = admin.storage.from(BOARD_IMAGE_BUCKET)
  const { error: upErr } = await bucket.upload(path, bytes, { contentType: kind.contentType, cacheControl: '31536000' })
  if (upErr) return bad(500, `Upload failed: ${upErr.message}`)
  const url = bucket.getPublicUrl(path).data.publicUrl
  const snapshot = boardWithPicture(current, mode, {
    fileId, elementId: crypto.randomUUID().replace(/-/g, '').slice(0, 20), url, mimeType: kind.contentType,
    size, locked, now: Date.now(), seed: Math.floor(Math.random() * 2 ** 31),
  })
  const { error } = item
    ? await admin.from('content_items').update({ data: { ...item.data, snapshot } }).eq('id', item.id)
    : await admin.from('content_items').insert({ set_id: setId, position: 0, data: { snapshot } })
  if (error) return bad(500, 'The picture was uploaded but the board could not be saved.')
  return { status: 200 as const, body: { ok: true as const, url, ...summary } }
}

/** A picture for one item of a listening activity (Listening Quiz: on the
 *  first question of its recording, shown with all its questions). */
async function setItemImage(
  owner: Owner, act: { content_set_id: string; mechanic_id: string }, itemNo: number,
  bytes: Uint8Array, kind: ImageKind, dryRun: boolean,
) {
  const bad = (message: string) => ({ status: 400 as const, body: { ok: false as const, errors: [{ message }] } })
  if (!ITEM_IMAGE_MECHANICS.has(act.mechanic_id)) return bad(`Item pictures are only for ${[...ITEM_IMAGE_MECHANICS].join(', ')}.`)
  const admin = createAdminClient()
  const { data: items } = await admin.from('content_items').select('id, data').eq('set_id', act.content_set_id).order('position')
  const all = (items ?? []) as { id: string; data: Record<string, unknown> }[]
  if (!all[itemNo - 1]) return bad(`The activity has ${all.length} items; there is no item ${itemNo}.`)
  const target = act.mechanic_id === 'listen_quiz'
    ? all[clipStarts(all.map(i => ({ script: typeof i.data.script === 'string' ? i.data.script : undefined })))[itemNo - 1]]
    : act.mechanic_id === 'label_it'
      ? all[pictureStarts(all.map(i => i.data))[itemNo - 1]]
      : all[itemNo - 1]
  const { data: rows } = await admin.from('lesson_activities').select('lessons(title)').eq('content_set_id', act.content_set_id)
  const usedIn = (rows ?? []).map(r => (r.lessons as unknown as { title: string } | null)?.title ?? '').filter(Boolean)
  const summary = { target: 'item', item: all.indexOf(target) + 1, kb: Math.round(bytes.length / 1024), type: kind.contentType, used_in: usedIn }
  if (dryRun) return { status: 200 as const, body: { ok: true as const, dry_run: true, ...summary } }
  const bucket = admin.storage.from(LESSON_IMAGE_BUCKET)
  const path = `${owner.id}/${crypto.randomUUID()}.${kind.ext}`
  const { error: upErr } = await bucket.upload(path, bytes, { contentType: kind.contentType, cacheControl: '31536000' })
  if (upErr) return { status: 500 as const, body: { ok: false as const, errors: [{ message: `Upload failed: ${upErr.message}` }] } }
  const url = bucket.getPublicUrl(path).data.publicUrl
  const { error } = await admin.from('content_items').update({ data: { ...target.data, image_url: url } }).eq('id', target.id)
  if (error) return { status: 500 as const, body: { ok: false as const, errors: [{ message: 'The image was uploaded but could not be saved.' }] } }
  return { status: 200 as const, body: { ok: true as const, url, ...summary } }
}

/**
 * PUT /api/lessons/<id>/activity-video — «Watch again» videos of a lesson's
 * activities (`lesson_activities.config.videoUrl`, owner 2026-12-29). Body
 * `{ "videos": { "<activity id>": "https://youtu.be/…" | null } }`; own
 * lessons, not student tests; all or nothing; "dry_run" writes nothing.
 */
export async function updateActivityVideos(owner: Owner, lessonId: string, body: unknown, dryRun: boolean) {
  const admin = createAdminClient()
  const { data: lesson } = await admin
    .from('lessons')
    .select('id, owner_id, self_serve, lesson_activities(id, content_set_id, mechanic_id, position, config)')
    .eq('id', lessonId)
    .maybeSingle()
  if (!lesson || lesson.owner_id !== owner.id) return notFound
  if (lesson.self_serve) {
    return { status: 409 as const, body: { ok: false as const, errors: [{ message: 'Student tests can’t be edited here.' }] } }
  }
  const raw = (body as { videos?: unknown } | null)?.videos
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { status: 400 as const, body: { ok: false as const, errors: [{ message: '"videos" must be an object: { "<activity id>": "https://youtu.be/…" or null }.' }] } }
  }
  type Act = { id: string; content_set_id: string; mechanic_id: string; position: number; config: Record<string, unknown> | null }
  const acts = ((lesson.lesson_activities ?? []) as unknown as Act[]).sort((a, b) => a.position - b.position)
  const errors: ImportError[] = []
  const changes: { act: Act; videoUrl: string | null }[] = []
  for (const [id, value] of Object.entries(raw as Record<string, unknown>)) {
    const act = acts.find(a => a.content_set_id === id)
    if (!act) { errors.push({ message: `${id} is not an activity of this lesson.` }); continue }
    const checked = checkActivityVideo(value, act.mechanic_id)
    if ('error' in checked) errors.push({ activity: acts.indexOf(act) + 1, message: checked.error })
    else changes.push({ act, videoUrl: checked.videoUrl })
  }
  if (errors.length) return { status: 400 as const, body: { ok: false as const, errors } }
  if (!dryRun) {
    for (const { act, videoUrl } of changes) {
      const { error } = await admin.from('lesson_activities')
        .update({ config: mergeActivityConfig(act.config, { videoUrl }) })
        .eq('id', act.id)
      if (error) return { status: 500 as const, body: { ok: false as const, errors: [{ message: error.message }] } }
    }
  }
  return {
    status: 200 as const,
    body: {
      ok: true as const,
      dry_run: dryRun,
      videos: Object.fromEntries(changes.map(c => [c.act.content_set_id, c.videoUrl])),
    },
  }
}
