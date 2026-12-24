'use client'

import Link from 'next/link'
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { setResultHandled } from '@/lib/actions/trial-results'
import { RESULT_STAGE_LABELS, type ResultStage } from '@/lib/trial/result-core'
import type { SchoolResultRow } from '@/lib/trial/result-server'

const STAGE_STYLE: Record<ResultStage, string> = {
  call: 'bg-rose-100 text-rose-700',
  enroll: 'bg-emerald-100 text-emerald-700',
  opened: 'bg-sky-100 text-sky-700',
  sent: 'bg-slate-100 text-slate-600',
  handled: 'bg-slate-50 text-slate-400',
}

const fmt = (iso: string | null) => (iso ? new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—')

function HandledButton({ id, handled }: { id: string; handled: boolean }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => start(async () => { await setResultHandled(id, !handled); router.refresh() })}
      className="text-xs font-medium text-violet-700 hover:underline disabled:opacity-40"
    >
      {handled ? 'Undo' : 'Mark handled'}
    </button>
  )
}

export function TrialResultsTable({ rows }: { rows: SchoolResultRow[] }) {
  const [showHandled, setShowHandled] = useState(false)
  const shown = showHandled ? rows : rows.filter(r => r.stage !== 'handled')
  const handledCount = rows.length - rows.filter(r => r.stage !== 'handled').length
  if (rows.length === 0) return <p className="text-sm text-slate-500">No results sent yet. A tutor sends one from the student’s page after the trial lesson.</p>
  return (
    <div className="space-y-2">
      <div className="overflow-x-auto bg-white rounded-2xl border border-slate-200">
        <table className="w-full text-sm">
          <thead className="text-left text-xs uppercase tracking-wide text-slate-500 border-b border-slate-200">
            <tr>
              <th className="px-4 py-3 font-medium">Student</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Sent</th>
              <th className="px-4 py-3 font-medium">Opened</th>
              <th className="px-4 py-3 font-medium">Contact</th>
              <th className="px-4 py-3 font-medium"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {shown.map(r => (
              <tr key={r.id} className="align-top">
                <td className="px-4 py-3">
                  <Link href={`/school/students/${r.studentId}`} className="font-medium text-violet-700 hover:underline">{r.studentName}</Link>
                  {r.email && <div className="text-xs text-slate-500">{r.email}</div>}
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STAGE_STYLE[r.stage]}`}>{RESULT_STAGE_LABELS[r.stage]}</span>
                  {r.respondedAt && <div className="text-xs text-slate-400 mt-1">{fmt(r.respondedAt)}</div>}
                </td>
                <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                  {fmt(r.sentAt)}
                  {r.by && <div className="text-xs text-slate-400">by {r.by}{r.level ? ` · ${r.level}` : ''}</div>}
                </td>
                <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                  {r.firstViewedAt ? <>{fmt(r.firstViewedAt)}{r.views > 1 && <div className="text-xs text-slate-400">{r.views} times</div>}</> : '—'}
                </td>
                <td className="px-4 py-3 text-slate-600 select-all">{r.contact ?? '—'}</td>
                <td className="px-4 py-3">
                  {(r.stage === 'call' || r.stage === 'enroll' || r.stage === 'handled') && <HandledButton id={r.id} handled={r.stage === 'handled'} />}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {handledCount > 0 && (
        <button type="button" onClick={() => setShowHandled(v => !v)} className="text-xs text-slate-500 hover:underline">
          {showHandled ? 'Hide handled' : `Show handled (${handledCount})`}
        </button>
      )}
    </div>
  )
}
