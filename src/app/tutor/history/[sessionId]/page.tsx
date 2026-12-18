import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { getCurrentProfile } from '@/lib/auth/current-profile'
import { loadSessionDetail, studentLinks } from '@/lib/live-results/history'
import { correctLabel, formatWhen } from '@/lib/live-results/history-core'

export const dynamic = 'force-dynamic'

export const metadata = { title: 'Lesson results' }

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// 2b: one live lesson — students × activities (106).
export default async function LessonResultsPage({ params }: { params: Promise<{ sessionId: string }> }) {
  const me = await getCurrentProfile()
  if (!me) redirect('/login')
  const { sessionId } = await params
  if (!UUID_RE.test(sessionId)) notFound()
  const data = await loadSessionDetail(me.user.id, sessionId)
  if (!data) notFound()
  const { summary, detail, title } = data
  const links = await studentLinks(me, detail.participants.map(p => p.studentId).filter((x): x is string => !!x))

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">
      <Link href="/tutor/history" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-violet-600">
        <ArrowLeft className="w-4 h-4" /> Lesson history
      </Link>
      <div>
        <p className="text-sm text-slate-400">{formatWhen(summary.at)}</p>
        <h1 className="text-2xl font-bold text-slate-800">{title}</h1>
        <p className="text-sm text-slate-500 mt-1">
          {detail.participants.length} {detail.participants.length === 1 ? 'student' : 'students'}.
          Each cell: correct / total (where the activity counts them) and points.
          Activities without a score (discussions, simulations) aren&apos;t listed.
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-left">
              <th className="px-4 py-3 font-semibold text-slate-600 sticky left-0 bg-white">Student</th>
              {detail.activities.map(a => (
                <th key={a.index} className="px-4 py-3 font-semibold text-slate-600 min-w-32">
                  <span className="text-xs font-normal text-slate-400 block">#{a.index + 1}</span>
                  {a.title || 'Activity'}
                </th>
              ))}
              <th className="px-4 py-3 font-semibold text-slate-600">Total</th>
            </tr>
          </thead>
          <tbody>
            {detail.participants.map(p => {
              const href = p.studentId ? links.get(p.studentId) : undefined
              return (
                <tr key={p.id} className="border-b border-slate-50 last:border-0">
                  <td className="px-4 py-3 sticky left-0 bg-white">
                    {href
                      ? <Link href={href} className="font-medium text-violet-700 hover:underline">{p.name}</Link>
                      : <span className="font-medium text-slate-800">{p.name}</span>}
                    <span className={`ml-2 text-xs ${p.studentId ? 'text-violet-500' : 'text-slate-400'}`}>
                      {p.studentId ? 'student' : 'guest'}
                    </span>
                  </td>
                  {detail.activities.map(a => {
                    const c = p.cells[a.index]
                    return (
                      <td key={a.index} className="px-4 py-3 text-slate-700">
                        {c ? (
                          <>
                            {correctLabel(c.correct, c.total) && <span className="font-semibold">{correctLabel(c.correct, c.total)}</span>}
                            <span className="block text-xs text-slate-400">{c.score} pts</span>
                          </>
                        ) : <span className="text-slate-300">—</span>}
                      </td>
                    )
                  })}
                  <td className="px-4 py-3 text-slate-800">
                    {correctLabel(p.correct, p.total) && <span className="font-semibold">{correctLabel(p.correct, p.total)}</span>}
                    <span className="block text-xs text-slate-400">{p.score} pts</span>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
