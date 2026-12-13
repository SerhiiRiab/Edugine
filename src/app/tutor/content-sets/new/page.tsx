import { createClient } from '@/lib/supabase/server'
import { getCurrentProfile } from '@/lib/auth/current-profile'
import { canUseSchoolCabinet } from '@/lib/auth/roles'
import { TEST_ONLY_MECHANICS } from '@/lib/mechanics/test-only-ids'
import { NewContentSetForm } from '@/components/tutor/new-content-set-form'
import { expandCatalog, contentBlockCatalogId, CONTENT_BLOCK_ID } from '@/lib/mechanics/content-block/display-type'

export default async function NewContentSetPage({
  searchParams,
}: {
  searchParams: Promise<{ mechanic?: string; lessonId?: string }>
}) {
  const { mechanic, lessonId } = await searchParams

  const supabase = await createClient()
  const [{ data }, hasLessonBoard] = await Promise.all([
    supabase
      .from('mechanics')
      .select('id, name, description, skill_category, skill_categories')
      .order('name'),
    // A lesson can have at most one lesson_board activity (see
    // assertNoDuplicateLessonBoard in src/lib/actions/lessons.ts, which is
    // the actual enforcement — this is just so the tile can be disabled
    // instead of only failing after submit).
    lessonId
      ? supabase
          .from('lesson_activities')
          .select('id')
          .eq('lesson_id', lessonId)
          .eq('mechanic_id', 'lesson_board')
          .limit(1)
          .then(({ data }) => (data?.length ?? 0) > 0)
      : Promise.resolve(false),
  ])

  // Content Block appears as two picker cards, Reading and Video.
  // Student-test-only exercise types: coordinators and admins only.
  const showTestOnly = canUseSchoolCabinet((await getCurrentProfile())?.role ?? 'tutor')
  const mechanics = expandCatalog((data ?? []).filter(m => showTestOnly || !TEST_ONLY_MECHANICS.has(m.id as string)).map(m => ({
    id: m.id as string,
    name: m.name as string,
    description: (m.description as string | null) ?? '',
    skill_category: (m.skill_category as string | null) ?? 'vocabulary',
    skill_categories: (m.skill_categories as string[] | null) ?? [],
  })))

  return (
    <div className="p-8 max-w-2xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-extrabold text-slate-800">Create new activity</h1>
        <p className="text-slate-400 mt-1">
          {lessonId
            ? 'Create an activity — it will be added to your lesson automatically.'
            : 'Set up the basics, then add content'}
        </p>
      </div>
      <NewContentSetForm
        defaultMechanic={
          hasLessonBoard && mechanic === 'lesson_board' ? undefined
            // Old links name the plain mechanic — preselect the Reading card.
            : mechanic === CONTENT_BLOCK_ID ? contentBlockCatalogId('reading')
            : mechanic
        }
        lessonId={lessonId}
        mechanics={mechanics}
        hasLessonBoard={hasLessonBoard}
      />
    </div>
  )
}
