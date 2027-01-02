'use client'

import { useState, useTransition } from 'react'
import { updateTrialRequest } from '@/lib/actions/trial'
import { GOAL_LABELS, cleanGoals } from '@/lib/auth/roles'
import type { TrialRequestRow } from '@/lib/trial/server'
import { DatePicker, TimePicker } from '@/components/ui/date-time-picker'
import { kyivIso, kyivParts } from '@/lib/ui/date-time-core'
import { kyivDate } from '@/lib/schedule/core'
import {
  CONTACT_LABELS, STATUS_LABELS_UK, TIME_LABELS, TRIAL_STATUSES,
  type TrialStatus,
} from '@/lib/trial/types'

const STATUS_STYLE: Record<TrialStatus, string> = {
  new: 'bg-brand-100 text-brand-700',
  contacted: 'bg-sky-100 text-sky-700',
  scheduled: 'bg-amber-100 text-amber-700',
  done: 'bg-emerald-100 text-emerald-700',
  cancelled: 'bg-slate-100 text-slate-500',
}


function Row({ r, clusterNames, staff }: { r: TrialRequestRow; clusterNames: Record<string, string>; staff: { id: string; name: string }[] }) {
  const [status, setStatus] = useState<TrialStatus>(r.status)
  const [tutor, setTutor] = useState(r.tutorId ?? '')
  const [note, setNote] = useState(r.staffNote ?? '')
  const [when, setWhen] = useState(kyivParts(r.scheduledAt))
  const [msg, setMsg] = useState('')
  const [pending, start] = useTransition()
  const dirty = tutor !== (r.tutorId ?? '') || status !== r.status || note !== (r.staffNote ?? '') || kyivIso(when.date, when.time) !== (r.scheduledAt ? new Date(r.scheduledAt).toISOString() : '')

  function save() {
    setMsg('')
    start(async () => {
      const res = await updateTrialRequest(r.id, {
        status,
        tutorId: tutor,
        staffNote: note,
        scheduledAt: kyivIso(when.date, when.time),
      })
      setMsg(res.error ?? 'Збережено')
    })
  }

  return (
    <li className="p-4 grid gap-4 md:grid-cols-[1fr_1fr_260px]">
      <div className="space-y-1 text-sm min-w-0">
        <div className="flex items-center gap-2">
          <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${STATUS_STYLE[r.status]}`}>{STATUS_LABELS_UK[r.status]}</span>
          <span className="text-xs text-slate-400">{new Date(r.createdAt).toLocaleString('uk-UA', { dateStyle: 'medium', timeStyle: 'short' })}</span>
        </div>
        <a href={`/school/students/${r.studentId}`} className="block font-semibold text-brand-700 hover:underline">{r.studentName ?? 'Студент'}</a>
        {r.studentEmail && <p className="text-slate-500 break-all">{r.studentEmail}</p>}
        <p className="text-slate-700">
          <span className="text-slate-400">{CONTACT_LABELS[r.contactMethod]}:</span> <span className="font-medium select-all">{r.contact}</span>
        </p>
        {r.times.length > 0 && <p className="text-slate-500">Коли: {r.times.map(t => TIME_LABELS[t]).join(', ')}</p>}
        {r.goals.length > 0 && <p className="text-slate-500">Цілі: {cleanGoals(r.goals).map(g => GOAL_LABELS[g]).join(', ')}</p>}
      </div>

      <div className="space-y-2 text-sm min-w-0">
        {r.nextSteps.length > 0 && (
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Показані наступні кроки</p>
            <ol className="list-decimal list-inside text-slate-700">
              {r.nextSteps.map(c => <li key={c}><span className="text-slate-400">{c}</span> {clusterNames[c] ?? ''}</li>)}
            </ol>
          </div>
        )}
        {r.wishes.length > 0 && (
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Хоче розібрати (з карти)</p>
            <ul className="text-slate-700">
              {r.wishes.map((w, i) => (
                <li key={i}><span className="text-slate-400">{w.code}</span> {clusterNames[w.code] ?? ''}{w.lesson && <> — урок «{w.lesson}»</>}</li>
              ))}
            </ul>
          </div>
        )}
        {r.note && (
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Примітка студента</p>
            <p className="text-slate-700 whitespace-pre-line">{r.note}</p>
          </div>
        )}
        {r.handledBy && <p className="text-xs text-slate-400">Останнім опрацював {r.handledBy}</p>}
      </div>

      <div className="space-y-2">
        <select
          value={status}
          onChange={e => setStatus(e.target.value as TrialStatus)}
          className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white"
        >
          {TRIAL_STATUSES.map(s => <option key={s} value={s}>{STATUS_LABELS_UK[s]}</option>)}
        </select>
        <select
          value={tutor}
          onChange={e => setTutor(e.target.value)}
          className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white"
          title="Хто проводить пробний: викладач бачить студента в «Уроки → Студенти»"
        >
          <option value="">— Викладач —</option>
          {staff.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
        <div className="flex flex-wrap gap-2" title="Час пробного уроку, Київ (студент бачить, коли статус «Призначено»)">
          <DatePicker label="Дата пробного уроку" value={when.date} onChange={d => setWhen(w => ({ ...w, date: d, time: w.time || '15:00' }))} min={kyivDate(new Date())} placeholder="Дата пробного" clearable />
          <TimePicker label="Час пробного уроку" value={when.time} onChange={t => setWhen(w => ({ ...w, time: t }))} />
        </div>
        <textarea
          value={note}
          onChange={e => setNote(e.target.value)}
          placeholder="Нотатка школи (студент не бачить)"
          rows={2}
          maxLength={2000}
          className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
        />
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={save}
            disabled={!dirty || pending}
            className="px-4 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 disabled:opacity-40 text-white text-sm font-semibold"
          >
            {pending ? 'Зберігаю…' : 'Зберегти'}
          </button>
          {msg && <span className={`text-xs ${msg === 'Збережено' ? 'text-emerald-600' : 'text-red-600'}`}>{msg}</span>}
        </div>
      </div>
    </li>
  )
}

export function TrialRequestsTable({ rows, clusterNames, staff }: { rows: TrialRequestRow[]; clusterNames: Record<string, string>; staff: { id: string; name: string }[] }) {
  const [showClosed, setShowClosed] = useState(false)
  const open = rows.filter(r => r.status === 'new' || r.status === 'contacted' || r.status === 'scheduled')
  const list = showClosed ? rows : open
  return (
    <div className="space-y-2">
      <label className="inline-flex items-center gap-2 text-sm text-slate-500">
        <input type="checkbox" checked={showClosed} onChange={e => setShowClosed(e.target.checked)} />
        Показати завершені й скасовані ({rows.length - open.length})
      </label>
      {list.length === 0 ? (
        <p className="text-sm text-slate-500">Відкритих заявок немає.</p>
      ) : (
        <ul className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
          {list.map(r => <Row key={r.id} r={r} clusterNames={clusterNames} staff={staff} />)}
        </ul>
      )}
    </div>
  )
}
