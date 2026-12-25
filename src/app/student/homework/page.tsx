import type { Metadata } from 'next'
import Link from 'next/link'
import { requireRole } from '@/lib/auth/current-profile'
import { loadMyHomework } from '@/lib/homework/server'
import { dueLabel, STUDENT_STATE } from '@/lib/homework/labels'

export const metadata: Metadata = { title: 'Домашнє — EnGlobal' }
export const dynamic = 'force-dynamic'

// Stage 5 (137): the student's homework, open first.
export default async function StudentHomeworkListPage() {
  const profile = await requireRole(r => r === 'student', '/start/login')
  const list = (await loadMyHomework(profile.user.id)) ?? []
  const open = list.filter(h => h.state !== 'done').sort((a, b) => (a.dueAt ?? '9').localeCompare(b.dueAt ?? '9'))
  const done = list.filter(h => h.state === 'done')
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Домашнє</h1>
        <p className="text-slate-500 text-sm mt-1">Після уроку з викладачем тут з’являється домашнє до нього. Робіть у своєму темпі, можна з телефона; після завершення побачите результат і правильні відповіді.</p>
      </div>
      {list.length === 0 && <p className="text-slate-600 bg-white rounded-3xl border border-slate-200 p-6">Домашнього поки немає. Воно з’явиться тут після уроку з викладачем.</p>}
      {[...open, ...done].map(h => (
        <Link key={h.id} href={`/student/homework/${h.id}`} className="block bg-white rounded-3xl border border-slate-200 p-5 hover:border-violet-300">
          <div className="flex items-start gap-3">
            <div className="flex-1">
              <p className="font-semibold text-slate-800">{h.lessonTitle}</p>
              <p className="text-sm text-slate-500 mt-0.5">{[dueLabel(h.dueAt, h.state), h.note].filter(Boolean).join(' · ')}</p>
            </div>
            <span className={`text-sm font-medium ${h.state === 'done' ? 'text-emerald-700' : 'text-violet-700'}`}>
              {h.state === 'done' && h.score !== null ? `${h.score}%` : STUDENT_STATE[h.state]}
            </span>
          </div>
        </Link>
      ))}
      <Link href="/student" className="text-violet-600 hover:underline text-sm">← До кабінету</Link>
    </div>
  )
}
