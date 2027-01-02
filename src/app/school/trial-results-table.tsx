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

const fmt = (iso: string | null) => (iso ? new Date(iso).toLocaleString('uk-UA', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—')

function HandledButton({ id, handled }: { id: string; handled: boolean }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => start(async () => { await setResultHandled(id, !handled); router.refresh() })}
      className="text-xs font-medium text-brand-700 hover:underline disabled:opacity-40"
    >
      {handled ? 'Скасувати' : 'Позначити опрацьованим'}
    </button>
  )
}

export function TrialResultsTable({ rows }: { rows: SchoolResultRow[] }) {
  const [showHandled, setShowHandled] = useState(false)
  const shown = showHandled ? rows : rows.filter(r => r.stage !== 'handled')
  const handledCount = rows.length - rows.filter(r => r.stage !== 'handled').length
  if (rows.length === 0) return <p className="text-sm text-slate-500">Результатів ще не надсилали. Викладач надсилає результат зі сторінки студента після пробного уроку.</p>
  return (
    <div className="space-y-2">
      <div className="overflow-x-auto bg-white rounded-2xl border border-slate-200">
        <table className="w-full text-sm">
          <thead className="text-left text-xs uppercase tracking-wide text-slate-500 border-b border-slate-200">
            <tr>
              <th className="px-4 py-3 font-medium">Студент</th>
              <th className="px-4 py-3 font-medium">Статус</th>
              <th className="px-4 py-3 font-medium">Надіслано</th>
              <th className="px-4 py-3 font-medium">Відкрив(-ла)</th>
              <th className="px-4 py-3 font-medium">Контакт</th>
              <th className="px-4 py-3 font-medium"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {shown.map(r => (
              <tr key={r.id} className="align-top">
                <td className="px-4 py-3">
                  <Link href={`/school/students/${r.studentId}`} className="font-medium text-brand-700 hover:underline">{r.studentName}</Link>
                  {r.email && <div className="text-xs text-slate-500">{r.email}</div>}
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STAGE_STYLE[r.stage]}`}>{RESULT_STAGE_LABELS[r.stage]}</span>
                  {r.respondedAt && <div className="text-xs text-slate-400 mt-1">{fmt(r.respondedAt)}</div>}
                </td>
                <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                  {fmt(r.sentAt)}
                  {r.by && <div className="text-xs text-slate-400">від {r.by}{r.level ? ` · ${r.level}` : ''}</div>}
                </td>
                <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                  {r.firstViewedAt ? <>{fmt(r.firstViewedAt)}{r.views > 1 && <div className="text-xs text-slate-400">{r.views} разів</div>}</> : '—'}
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
          {showHandled ? 'Сховати опрацьовані' : `Показати опрацьовані (${handledCount})`}
        </button>
      )}
    </div>
  )
}
