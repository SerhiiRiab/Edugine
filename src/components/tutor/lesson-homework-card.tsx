'use client'

import Link from 'next/link'
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { ClipboardList } from 'lucide-react'
import { createHomeworkLesson } from '@/lib/actions/homework'
import type { HomeworkLink } from '@/lib/homework/lesson-link'

// Per-lesson homework (144) in the lesson editor: the lesson's own homework
// (create / edit), or — in a homework — the lesson it belongs to.

export function LessonHomeworkCard({ lessonId, link }: { lessonId: string; link: HomeworkLink }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [error, setError] = useState<string | null>(null)

  if (link.parent) {
    return (
      <div className="max-w-4xl mx-auto px-4 mt-4">
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 flex flex-wrap items-center gap-2">
          <ClipboardList className="w-4 h-4" />
          <span>This is the homework for <Link href={`/tutor/lessons/${link.parent.id}/edit`} className="font-semibold underline">{link.parent.title}</Link>.</span>
          <span className="text-amber-800/80">Students who were in that live lesson get it by themselves. Only exercises a student can do alone count (Fill the Gap, Word Choice, Correct the Mistake, Sentence Builder, Find the Mistake, True/False, Speed Match, the listening ones).</span>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto px-4 mt-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2">
        <div className="flex items-center gap-2">
          <ClipboardList className="w-4 h-4 text-violet-600" />
          <h2 className="font-semibold text-slate-800">Homework</h2>
        </div>
        {link.homework ? (
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span className="text-slate-700">{link.homework.title} · {link.homework.activities} {link.homework.activities === 1 ? 'activity' : 'activities'}</span>
            <Link href={`/tutor/lessons/${link.homework.id}/edit`} className="font-medium text-violet-700 hover:underline">Edit homework →</Link>
          </div>
        ) : (
          <>
            <p className="text-sm text-slate-500">A short set of exercises students do alone after this lesson. Everyone signed in who was in the live lesson gets it by themselves.</p>
            <button
              type="button"
              disabled={pending}
              onClick={() => start(async () => {
                setError(null)
                const r = await createHomeworkLesson(lessonId)
                if (r.ok) router.push(`/tutor/lessons/${r.id}/edit`)
                else setError(r.error)
              })}
              className="rounded-lg bg-violet-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-violet-700 disabled:opacity-60"
            >
              {pending ? 'Creating…' : 'Create homework'}
            </button>
            {error && <p className="text-sm text-rose-600">{error}</p>}
          </>
        )}
      </section>
    </div>
  )
}
