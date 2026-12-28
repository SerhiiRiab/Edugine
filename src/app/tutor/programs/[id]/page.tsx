import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { ProgramDetail } from '@/components/tutor/program-detail'
import { DeleteProgramButton } from './delete-program-button'
import { ProgramShareButton } from '@/components/tutor/program-share-button'
import { SharedProgramView } from '@/components/tutor/shared-programs'
import { isProgramSharedWith, loadEnglobalTutors, loadProgramShares } from '@/lib/programs/shared'
import { getCurrentProfile } from '@/lib/auth/current-profile'
import { canShareSchoolPrograms } from '@/lib/auth/roles'
import { ProgramTeachers } from '@/components/tutor/program-teachers'
import { createAdminClient } from '@/lib/supabase/admin'

export default async function ProgramDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  // Fetch program
  const { data: program } = await supabase
    .from('programs')
    .select('id, title, description, visibility')
    .eq('id', id)
    .eq('tutor_id', user!.id)
    .maybeSingle()

  // A school program shared with this tutor (114): read-only view.
  if (!program) {
    if (await isProgramSharedWith(user!.id, id)) return <SharedProgramPage programId={id} />
    // Deleted, or never belonged to this tutor — send them back to the list
    // instead of a bare 404, since they're still logged in.
    redirect('/tutor/programs')
  }

  // Fetch modules + lessons in this program (ordered)
  const [{ data: rawModules }, { data: rawProgramLessons }] = await Promise.all([
    supabase
      .from('program_modules')
      .select('id, title')
      .eq('program_id', id)
      .order('position'),
    supabase
      .from('program_lessons')
      .select('lesson_id, module_id, order_index, lessons(id, title, cover_image_url, lesson_activities(id))')
      .eq('program_id', id)
      .order('order_index'),
  ])

  const modules = (rawModules ?? []) as { id: string; title: string }[]

  const programLessons = (rawProgramLessons ?? []).map(pl => {
    const lesson = pl.lessons as unknown as { id: string; title: string; cover_image_url: string | null; lesson_activities: { id: string }[] } | null
    return {
      lesson_id: pl.lesson_id,
      module_id: pl.module_id as string | null,
      title: lesson?.title ?? '',
      cover_image_url: lesson?.cover_image_url ?? null,
      activity_count: (lesson?.lesson_activities ?? []).length,
    }
  })

  // Fetch all tutor's lessons (for "Add Lesson" modal)
  const { data: rawAllLessons } = await supabase
    .from('lessons')
    .select('id, title, cover_image_url, lesson_activities(id)')
    .eq('owner_id', user!.id)
    .is('homework_for', null)
    .order('updated_at', { ascending: false })

  const allLessons = (rawAllLessons ?? []).map(l => ({
    id: l.id,
    title: l.title,
    cover_image_url: l.cover_image_url as string | null,
    activity_count: ((l.lesson_activities ?? []) as { id: string }[]).length,
  }))

  // Coordinators / admins share their programs with Englobal teachers here.
  const me = await getCurrentProfile()
  const sharing = me && canShareSchoolPrograms(me.role)
    ? await Promise.all([loadProgramShares([id]), loadEnglobalTutors()])
    : null
  const sharedWith = sharing?.[0]?.get(id) ?? null

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top bar */}
      <div className="bg-white border-b border-slate-200 px-6 py-3 sticky top-14 md:top-0 z-10">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-4">
          <Link
            href="/tutor/programs"
            className="flex items-center gap-1.5 text-sm text-slate-400 hover:text-slate-700 font-medium transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />My Programs
          </Link>
          <div className="flex items-center gap-2">
            <ProgramShareButton programId={id} />
            <DeleteProgramButton programId={id} programTitle={program.title} />
          </div>
        </div>
      </div>

      {sharing && sharedWith && (
        <div className="max-w-3xl mx-auto px-6 pt-6">
          <ProgramTeachers programId={id} initial={sharedWith} tutors={sharing[1]} />
        </div>
      )}

      <ProgramDetail
        program={program}
        modules={modules}
        programLessons={programLessons}
        allLessons={allLessons}
      />
    </div>
  )
}

/** Service role after isProgramSharedWith: the school's program, its modules and lessons. */
async function SharedProgramPage({ programId }: { programId: string }) {
  const admin = createAdminClient()
  const me = await getCurrentProfile()
  const [{ data: program }, { data: rawModules }, { data: rawLessons }] = await Promise.all([
    admin.from('programs').select('title, description').eq('id', programId).maybeSingle(),
    admin.from('program_modules').select('id, title').eq('program_id', programId).order('position'),
    admin
      .from('program_lessons')
      .select('lesson_id, module_id, order_index, lessons(title, lesson_activities(id))')
      .eq('program_id', programId)
      .order('order_index'),
  ])
  if (!program) redirect('/tutor/programs')
  const lessons = (rawLessons ?? []).map(pl => {
    const lesson = pl.lessons as unknown as { title: string; lesson_activities: { id: string }[] } | null
    return {
      lessonId: pl.lesson_id as string,
      moduleId: (pl.module_id as string | null) ?? null,
      title: lesson?.title ?? '',
      activityCount: (lesson?.lesson_activities ?? []).length,
    }
  })
  return (
    <div className="min-h-screen bg-slate-50">
      <div className="bg-white border-b border-slate-200 px-6 py-3 sticky top-14 md:top-0 z-10">
        <div className="max-w-3xl mx-auto">
          <Link
            href="/tutor/programs"
            className="inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-slate-700 font-medium transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />My Programs
          </Link>
        </div>
      </div>
      <SharedProgramView
        program={{ title: program.title as string, description: (program.description as string | null) ?? null }}
        modules={(rawModules ?? []) as { id: string; title: string }[]}
        lessons={lessons}
        school={!!me && canShareSchoolPrograms(me.role)}
      />
    </div>
  )
}
