import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { LessonEditor } from '@/components/tutor/lesson-editor'
import { getCurrentProfile } from '@/lib/auth/current-profile'
import { canManageMapCodes, canManageStudentTests } from '@/lib/auth/roles'
import { LessonProgramsPanel } from '@/components/tutor/lesson-programs-panel'
import { LessonHomeworkCard } from '@/components/tutor/lesson-homework-card'
import { loadHomeworkLink } from '@/lib/homework/lesson-link'
import { loadSetMapCodes } from '@/lib/map/activity-codes-server'
import { loadMapCodeOptions } from '@/lib/map/lesson-codes-server'
import { readVocabulary, readVocabularyAfter } from '@/lib/lesson-vocabulary'
import { CONTENT_BLOCK_ID, contentDisplayTypeFromItems } from '@/lib/mechanics/content-block/display-type'

type RawActivity = {
  id: string
  content_set_id: string
  mechanic_id: string
  mode: string
  position: number
  config: Record<string, unknown>
  content_sets: { id: string; title: string; content_items: { id: string; ctype: string | null }[] } | null
}

export default async function LessonEditPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  const profile = await getCurrentProfile()
  const mapAdmin = !!profile && canManageMapCodes(profile.role)

  const [lessonResult, rawSetsResult, linkedProgramsResult, allProgramsResult, mapCodesResult, mapCodeOptions, vocabResult] = await Promise.all([
    supabase
      .from('lessons')
      .select(`
        id, title, description, visibility, share_token, slug, level, tags, cover_image_url, self_serve,
        lesson_activities(
          id, content_set_id, mechanic_id, mode, position, config,
          content_sets(id, title, content_items(id, ctype:data->>type))
        )
      `)
      .eq('id', id)
      .eq('owner_id', user!.id)
      .single(),

    supabase
      .from('content_sets')
      .select('id, title, mechanic_id, content_items(id, ctype:data->>type)')
      .eq('owner_id', user!.id)
      .order('created_at', { ascending: false })
      .limit(20),

    supabase
      .from('program_lessons')
      .select('program_id, programs(id, title)')
      .eq('lesson_id', id),

    supabase
      .from('programs')
      .select('id, title')
      .eq('tutor_id', user!.id)
      .order('title'),

    // Read on its own: before migration 094 the column is missing and the
    // editor must still open (the Map codes field is then hidden). Admins
    // only, with the service role: since 103 the browser roles can't read
    // map_codes at all (owner still checked here).
    mapAdmin
      ? createAdminClient().from('lessons').select('map_codes').eq('id', id).eq('owner_id', user!.id).maybeSingle()
      : Promise.resolve({ data: null, error: null }),

    loadMapCodeOptions(supabase),

    // Vocabulary (111), on its own too: before 111 the column is missing and
    // the section is hidden.
    supabase.from('lessons').select('vocabulary').eq('id', id).eq('owner_id', user!.id).maybeSingle(),
  ])
  // Where the words appear in the live lesson (115); null before it → the
  // setting is hidden.
  const afterResult = await supabase.from('lessons').select('vocabulary_after').eq('id', id).eq('owner_id', user!.id).maybeSingle()

  // Deleted, or never belonged to this tutor — send them back to the list
  // instead of a bare 404, since they're still logged in.
  if (lessonResult.error || !lessonResult.data) redirect('/tutor/lessons')
  const lesson = lessonResult.data

  const activities = ((lesson.lesson_activities ?? []) as unknown as RawActivity[])
    .sort((a, b) => a.position - b.position)
    .map((a) => ({
      id: a.id,
      content_set_id: a.content_set_id,
      mechanic_id: a.mechanic_id,
      mode: a.mode as 'individual' | 'shared',
      position: a.position,
      config: a.config ?? {},
      content_set_title: a.content_sets?.title ?? '(deleted)',
      content_set_item_count: a.content_sets?.content_items?.length ?? 0,
      display_type: a.mechanic_id === CONTENT_BLOCK_ID
        ? contentDisplayTypeFromItems(a.content_sets?.content_items)
        : null,
    }))

  const contentSets = (rawSetsResult.data ?? []).map((cs) => ({
    id: cs.id,
    title: cs.title,
    mechanic_id: cs.mechanic_id,
    item_count: (cs.content_items as { id: string }[] | null)?.length ?? 0,
    display_type: cs.mechanic_id === CONTENT_BLOCK_ID
      ? contentDisplayTypeFromItems(cs.content_items as { ctype: string | null }[] | null)
      : null,
  }))


  const linkedPrograms = (linkedProgramsResult.data ?? []).map(pl => ({
    programId: pl.program_id,
    programTitle: (pl.programs as unknown as { id: string; title: string } | null)?.title ?? '',
  }))

  const allPrograms = (allProgramsResult.data ?? []) as { id: string; title: string }[]

  // Activity map codes (127, plan stage 8): admins only, like the lesson's;
  // null before the migration → the field is hidden. Not for student tests
  // (their items carry test codes; they have no live results).
  const activityCodes = mapAdmin && mapCodeOptions.length > 0 && !lesson.self_serve
    ? await loadSetMapCodes(createAdminClient(), activities.map((a) => a.content_set_id))
    : null

  // Per-lesson homework (144); not for student tests; hidden before 144.
  const homeworkLink = lesson.self_serve ? null : await loadHomeworkLink(id)

  return (
    <>
      {homeworkLink?.parent && <LessonHomeworkCard lessonId={id} link={homeworkLink} />}
      <LessonEditor
        lesson={{
          id: lesson.id,
          title: lesson.title,
          description: lesson.description,
          visibility: (lesson.visibility ?? 'private') as 'private' | 'unlisted' | 'public',
          share_token: lesson.share_token ?? null,
          slug: lesson.slug ?? null,
          level: lesson.level ?? null,
          tags: lesson.tags ?? [],
          cover_image_url: lesson.cover_image_url ?? null,
          self_serve: Boolean(lesson.self_serve),
        }}
        mapCodes={
          // Admin only (owner's decision); hidden for everyone else.
          !mapAdmin || mapCodesResult.error || mapCodeOptions.length === 0
            ? null
            : ((mapCodesResult.data?.map_codes ?? []) as string[])
        }
        mapCodeOptions={mapCodeOptions}
        activityCodes={activityCodes}
        vocabulary={vocabResult.error || !vocabResult.data ? null : readVocabulary(vocabResult.data.vocabulary)}
        vocabularyAfter={afterResult.error || !afterResult.data ? null : readVocabularyAfter((afterResult.data as { vocabulary_after?: unknown }).vocabulary_after)}
        canManageStudentTest={profile ? canManageStudentTests(profile.role) : false}
        initialActivities={activities}
        contentSets={contentSets}
      />
      {homeworkLink && !homeworkLink.parent && <LessonHomeworkCard lessonId={id} link={homeworkLink} />}
      {!homeworkLink?.parent && (
        <LessonProgramsPanel
          lessonId={id}
          initialLinked={linkedPrograms}
          allPrograms={allPrograms}
        />
      )}
    </>
  )
}
