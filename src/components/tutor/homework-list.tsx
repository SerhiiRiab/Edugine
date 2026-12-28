'use client'

import Link from 'next/link'
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { cancelHomework } from '@/lib/actions/homework'
import { HOMEWORK_STATE_LABELS, isOverdue } from '@/lib/homework/core'
import type { StaffHomework } from '@/lib/homework/server'

// Staff list of homework: «Done 3 of 5», each student's state and score,
// a link to their answers.

const fmt = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Europe/Kyiv' })
const STATE_STYLE = { new: 'text-slate-500', started: 'text-amber-700', done: 'text-emerald-700' } as const

function Row({ h, canCancel, showBy }: { h: StaffHomework; canCancel: boolean; showBy: boolean }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [pending, start] = useTransition()
  const done = h.students.filter(s => s.state === 'done')
  const scores = done.map(s => s.score).filter((x): x is number => x !== null)
  const avg = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null
  return (
    <li className="p-4 space-y-2">
      <div className="flex flex-wrap items-start gap-3">
        <div className="flex-1 min-w-0">
          <p className="font-medium text-slate-800">{h.lessonTitle}</p>
          <p className="text-xs text-slate-500">
            {h.target} · set {fmt(h.createdAt)}{showBy && ` by ${h.by}`}
            {h.dueAt && <> · due <span className={h.students.some(s => isOverdue(h.dueAt, s.state)) ? 'text-rose-600 font-medium' : ''}>{fmt(h.dueAt)}</span></>}
          </p>
          {h.note && <p className="text-xs text-slate-500 mt-0.5">“{h.note}”</p>}
        </div>
        <button type="button" onClick={() => setOpen(v => !v)} className="text-sm font-medium text-violet-700 hover:underline whitespace-nowrap">
          Done {done.length} of {h.students.length}{avg !== null && ` · avg ${avg}%`}
        </button>
        {canCancel && (
          <button
            type="button"
            disabled={pending}
            onClick={() => { if (window.confirm('Remove this homework? Students who did it keep their results.')) start(async () => { await cancelHomework(h.id); router.refresh() }) }}
            className="text-xs text-rose-600 hover:underline"
          >
            Remove
          </button>
        )}
      </div>
      {open && (
        <table className="w-full text-sm">
          <tbody className="divide-y divide-slate-100">
            {h.students.map(s => (
              <tr key={s.studentId}>
                <td className="py-1.5 pr-3 text-slate-700">{s.name}</td>
                <td className={`py-1.5 pr-3 ${STATE_STYLE[s.state]}`}>{HOMEWORK_STATE_LABELS[s.state]}{s.finishedAt && ` · ${fmt(s.finishedAt)}`}</td>
                <td className="py-1.5 pr-3 tabular-nums text-slate-700">
                  {s.score !== null ? `${s.score}% (${s.correct}/${s.total})` : ''}
                  {s.attempts.length > 1 && (
                    <span className="block text-xs text-slate-400">
                      then {s.attempts.slice(1).map(a => a.state === 'done' ? `${a.score ?? 0}%` : '…').join(' → ')}
                    </span>
                  )}
                </td>
                <td className="py-1.5 text-right">{s.state === 'done' && <Link href={`/tutor/homework/${h.id}?student=${s.studentId}`} className="text-xs text-violet-700 hover:underline">Answers</Link>}</td>
              </tr>
            ))}
            {h.students.length === 0 && <tr><td className="py-1.5 text-slate-500">No students in this group now.</td></tr>}
          </tbody>
        </table>
      )}
    </li>
  )
}

export function HomeworkList({ items, meId, canCancelAll, showBy = false }: { items: StaffHomework[]; meId: string; canCancelAll: boolean; showBy?: boolean }) {
  if (items.length === 0) return <p className="text-sm text-slate-500">No homework yet.</p>
  return (
    <ul className="rounded-2xl border border-slate-200 bg-white divide-y divide-slate-100">
      {items.map(h => <Row key={h.id} h={h} canCancel={canCancelAll || h.createdBy === meId} showBy={showBy} />)}
    </ul>
  )
}
