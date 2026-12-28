import Link from 'next/link'
import { BookOpen, LayoutList, Lock } from 'lucide-react'
import { LaunchLessonButton } from './launch-lesson-button'
import type { SharedLesson, SharedProgramCard } from '@/lib/programs/shared'

// School programs shared with this tutor, read-only (114). Staff-facing → English.

/** `school`: the viewer is a coordinator / admin and sees every school program. */
export function SharedProgramsSection({ programs, school = false }: { programs: SharedProgramCard[]; school?: boolean }) {
  if (programs.length === 0) return null
  return (
    <section className="mt-12">
      <h2 className="flex items-center gap-2 text-lg font-bold text-slate-800 mb-1">
        <Lock className="w-4 h-4 text-slate-400" />{school ? 'School programs' : 'Shared by the school'}
      </h2>
      <p className="text-sm text-slate-400 mb-4">
        {school
          ? 'Programs of the other coordinators and admins. Read-only: you can preview and run their lessons; only the author edits them.'
          : 'Read-only: you can run these lessons, but only the school edits them.'}
      </p>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {programs.map(p => (
          <Link
            key={p.id}
            href={`/tutor/programs/${p.id}`}
            className="group flex flex-col bg-white rounded-2xl border-2 border-slate-100 p-5 shadow-sm hover:border-violet-200 hover:shadow-md transition-all"
          >
            <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center mb-3">
              <BookOpen className="w-5 h-5 text-slate-500" />
            </div>
            <h3 className="font-bold text-slate-800 text-base leading-snug mb-1 group-hover:text-violet-700">{p.title}</h3>
            {p.description && <p className="text-slate-400 text-sm line-clamp-2 mb-3">{p.description}</p>}
            <div className="flex-1" />
            <div className="flex items-center gap-1.5 text-xs text-slate-400 pt-3 border-t border-slate-100 mt-3">
              <LayoutList className="w-3.5 h-3.5" />
              {p.lessonCount} {p.lessonCount === 1 ? 'lesson' : 'lessons'} · {school && p.ownerName ? p.ownerName : 'School'} · read-only
            </div>
          </Link>
        ))}
      </div>
    </section>
  )
}

export function SharedLessonsSection({ lessons }: { lessons: SharedLesson[] }) {
  if (lessons.length === 0) return null
  return (
    <section className="mt-12">
      <h2 className="flex items-center gap-2 text-lg font-bold text-slate-800 mb-1">
        <Lock className="w-4 h-4 text-slate-400" />From school programs
      </h2>
      <p className="text-sm text-slate-400 mb-4">Read-only: you can run these lessons, but only the school edits them.</p>
      <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
        {lessons.map(l => (
          <div key={l.id} className="px-4 py-3 flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="font-medium text-slate-800 truncate">{l.title}</p>
              <p className="text-xs text-slate-400 truncate">
                {l.programTitle} · {l.activityCount} {l.activityCount === 1 ? 'activity' : 'activities'}
              </p>
            </div>
            <Link href={`/lessons/${l.id}`} className="text-xs font-semibold text-slate-500 hover:text-violet-700">Preview</Link>
            {l.activityCount > 0 && <LaunchLessonButton lessonId={l.id} />}
          </div>
        ))}
      </div>
    </section>
  )
}

interface SharedProgramLesson { lessonId: string; moduleId: string | null; title: string; activityCount: number }

/** /tutor/programs/<id> for a program shared with this tutor: lessons + Launch, nothing to edit. */
export function SharedProgramView({ program, modules, lessons, school = false }: {
  program: { title: string; description: string | null }
  modules: { id: string; title: string }[]
  lessons: SharedProgramLesson[]
  school?: boolean
}) {
  const groups: { title: string | null; lessons: SharedProgramLesson[] }[] = [
    { title: null, lessons: lessons.filter(l => !l.moduleId || !modules.some(m => m.id === l.moduleId)) },
    ...modules.map(m => ({ title: m.title, lessons: lessons.filter(l => l.moduleId === m.id) })),
  ].filter(g => g.lessons.length > 0)

  return (
    <div className="max-w-3xl mx-auto px-6 py-8 space-y-6">
      <div>
        <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full mb-2">
          <Lock className="w-3 h-3" />{school ? 'School program' : 'Shared by the school'} · read-only
        </p>
        <h1 className="text-2xl font-extrabold text-slate-800">{program.title}</h1>
        {program.description && <p className="text-slate-500 mt-1">{program.description}</p>}
      </div>
      {groups.length === 0 && <p className="text-sm text-slate-400">No lessons in this program yet.</p>}
      {groups.map((g, i) => (
        <div key={g.title ?? `flat-${i}`} className="space-y-2">
          {g.title && <h2 className="text-sm font-bold uppercase tracking-wide text-slate-400">{g.title}</h2>}
          <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
            {g.lessons.map((l, n) => (
              <div key={l.lessonId} className="px-4 py-3 flex items-center gap-3">
                <span className="w-6 text-sm text-slate-400 tabular-nums">{n + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-slate-800 truncate">{l.title}</p>
                  <p className="text-xs text-slate-400">{l.activityCount} {l.activityCount === 1 ? 'activity' : 'activities'}</p>
                </div>
                <Link href={`/lessons/${l.lessonId}`} className="text-xs font-semibold text-slate-500 hover:text-violet-700">Preview</Link>
                {l.activityCount > 0 && <LaunchLessonButton lessonId={l.lessonId} />}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
