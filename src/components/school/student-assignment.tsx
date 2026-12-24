'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { setStudentStatus, setStudentTutor } from '@/lib/actions/student-assignment'
import { STUDENT_STATUSES, STUDENT_STATUS_LABELS, type StudentStatus } from '@/lib/school/student-status'

// Stage 1b, on the school's student card: main tutor (change any time) and
// status. Coordinators and admins only; the actions check again.

export interface TutorOption {
  id: string
  name: string
}

const selectClass =
  'rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300 disabled:opacity-50'

export function StudentAssignment({
  studentId,
  tutorId,
  status,
  tutors,
}: {
  studentId: string
  tutorId: string | null
  status: StudentStatus
  tutors: TutorOption[]
}) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [tutor, setTutor] = useState(tutorId ?? '')
  const [st, setSt] = useState<StudentStatus>(status)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  const save = (run: () => Promise<{ ok: true } | { ok: false; error: string }>, undo: () => void) =>
    start(async () => {
      setMsg(null)
      const res = await run()
      if (res.ok) {
        setMsg({ ok: true, text: 'Saved' })
        router.refresh()
      } else {
        undo()
        setMsg({ ok: false, text: res.error })
      }
    })

  return (
    <div className="flex flex-wrap items-end gap-4">
      <label className="space-y-1 text-sm">
        <span className="block text-slate-600">Main tutor</span>
        <select
          value={tutor}
          disabled={pending}
          onChange={e => {
            const prev = tutor
            const next = e.target.value
            setTutor(next)
            save(() => setStudentTutor(studentId, next || null), () => setTutor(prev))
          }}
          className={`${selectClass} min-w-52`}
        >
          <option value="">No tutor</option>
          {tutors.map(t => (
            <option key={t.id} value={t.id}>{t.name}</option>
          ))}
        </select>
      </label>
      <label className="space-y-1 text-sm">
        <span className="block text-slate-600">Status</span>
        <select
          value={st}
          disabled={pending}
          onChange={e => {
            const prev = st
            const next = e.target.value as StudentStatus
            setSt(next)
            save(() => setStudentStatus(studentId, next), () => setSt(prev))
          }}
          className={selectClass}
        >
          {STUDENT_STATUSES.map(s => (
            <option key={s} value={s}>{STUDENT_STATUS_LABELS[s]}</option>
          ))}
        </select>
      </label>
      {pending && <span className="text-xs text-slate-500 pb-2">Saving…</span>}
      {!pending && msg && <span className={`text-xs pb-2 ${msg.ok ? 'text-emerald-700' : 'text-rose-600'}`}>{msg.text}</span>}
    </div>
  )
}
