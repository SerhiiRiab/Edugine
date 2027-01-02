'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { CalendarClock, Check, X } from 'lucide-react'
import { resolveMoveRequest } from '@/lib/actions/move-requests'

// «Requests to move a lesson» in Today (15є): who asked, which lesson,
// why and when would suit; «Mark moved» (the lesson is struck out for
// everyone), «Make-up lesson →» (the card, to add a one-off lesson),
// «Decline» (the lesson stays; the person sees it).

export interface MoveInboxRow {
  id: string; who: string; byRole: 'student' | 'teacher'; lesson: string; when: string; teacher: string | null
  reason: string | null; wish: string | null; asked: string; card: string | null
}

export function MoveRequestsInbox({ rows }: { rows: MoveInboxRow[] }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const act = (id: string, a: 'moved' | 'declined') => {
    if (a === 'moved' && !window.confirm('Mark this lesson as moved? It won’t take place on that date; add a make-up lesson on its card if needed.')) return
    start(async () => { setError(null); const r = await resolveMoveRequest(id, a); if (!r.ok) setError(r.error); router.refresh() })
  }
  if (!rows.length) return null
  return (
    <section id="move-requests" className="scroll-mt-6 rounded-3xl bg-white p-5 ring-1 ring-slate-200/80 shadow-sm">
      <h2 className="mb-3 flex items-center gap-2 font-semibold text-slate-800"><CalendarClock className="w-4 h-4 text-brand-500" />Запити на перенесення уроку <span className="text-sm font-normal text-slate-400">{rows.length}</span></h2>
      {error && <p className="mb-2 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
      <ul className="divide-y divide-slate-100">
        {rows.map(r => (
          <li key={r.id} className="flex flex-wrap items-start gap-3 py-3">
            <div className="min-w-0 flex-1 space-y-0.5">
              <p className="text-sm text-slate-800">
                <b>{r.who}</b> <span className={`ml-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${r.byRole === 'teacher' ? 'bg-lilac-100 text-lilac-700' : 'bg-brand-50 text-brand-700'}`}>{r.byRole === 'teacher' ? 'Викладач' : 'Студент'}</span>
                <span className="text-slate-500"> · запит {r.asked}</span>
              </p>
              <p className="text-sm text-slate-700"><span className="font-semibold tabular-nums">{r.when}</span> · {r.lesson}{r.teacher ? <span className="text-slate-500"> · {r.teacher}</span> : null}</p>
              {r.reason && <p className="text-sm text-slate-600">«{r.reason}»</p>}
              {r.wish && <p className="text-xs text-slate-500">Зручно: <span className="font-medium text-slate-700">{r.wish}</span></p>}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" disabled={pending} onClick={() => act(r.id, 'moved')} className="inline-flex items-center gap-1 rounded-xl bg-brand-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"><Check className="w-4 h-4" />Позначити перенесеним</button>
              {r.card && <Link href={r.card} className="rounded-xl px-3 py-1.5 text-sm font-semibold text-brand-700 ring-1 ring-brand-200 hover:bg-brand-50">Урок на відпрацювання →</Link>}
              <button type="button" disabled={pending} onClick={() => act(r.id, 'declined')} className="inline-flex items-center gap-1 rounded-xl px-2 py-1.5 text-sm text-slate-500 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50"><X className="w-4 h-4" />Відмовити</button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
