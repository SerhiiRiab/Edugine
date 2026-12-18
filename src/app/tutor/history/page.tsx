import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ChevronRight } from 'lucide-react'
import { getCurrentProfile } from '@/lib/auth/current-profile'
import { loadHistory } from '@/lib/live-results/history'
import { correctLabel, formatWhen } from '@/lib/live-results/history-core'

export const dynamic = 'force-dynamic'

export const metadata = { title: 'Lesson history' }

// 2b: the live lessons you hosted and how each student did (106).
export default async function LessonHistoryPage() {
  const me = await getCurrentProfile()
  if (!me) redirect('/login')
  const { sessions, titles } = await loadHistory(me.user.id)

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Lesson history</h1>
        <p className="text-sm text-slate-500 mt-1">
          Your live lessons and each student&apos;s results, saved as soon as they finish an activity.
          Guests (joined with just a name) are kept for 90 days; signed-in students for good.
        </p>
      </div>

      {sessions.length === 0 ? (
        <p className="text-sm text-slate-500 bg-white rounded-2xl border border-slate-200 p-6">
          No results yet. They appear here after a live lesson where students finish an activity with a score.
        </p>
      ) : (
        <ul className="space-y-3">
          {sessions.map(s => (
            <li key={s.sessionId}>
              <Link
                href={`/tutor/history/${s.sessionId}`}
                className="block bg-white rounded-2xl border border-slate-200 p-5 hover:border-violet-300 transition-colors"
              >
                <div className="flex items-start gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-slate-400">{formatWhen(s.at)}</p>
                    <h2 className="font-semibold text-slate-800 truncate">{titles.get(s.sessionId)}</h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {s.participants.length} {s.participants.length === 1 ? 'student' : 'students'}
                      {' · '}
                      {s.activityCount} {s.activityCount === 1 ? 'activity' : 'activities'} with results
                    </p>
                  </div>
                  <ChevronRight className="w-5 h-5 text-slate-300 shrink-0 mt-3" />
                </div>
                <ul className="flex flex-wrap gap-2 mt-3">
                  {s.participants.map(p => (
                    <li
                      key={p.id}
                      className={`text-xs px-2.5 py-1 rounded-full ${p.studentId ? 'bg-violet-50 text-violet-800' : 'bg-slate-100 text-slate-600'}`}
                    >
                      <span className="font-medium">{p.name}</span>
                      {correctLabel(p.correct, p.total) && <span className="ml-1.5 opacity-70">{correctLabel(p.correct, p.total)}</span>}
                      {!p.studentId && <span className="ml-1.5 opacity-60">guest</span>}
                    </li>
                  ))}
                </ul>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
