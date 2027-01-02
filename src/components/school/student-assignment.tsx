'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { setStudentStatus, setStudentTutor } from '@/lib/actions/student-assignment'
import { STUDENT_STATUSES, STUDENT_STATUS_LABELS_UK, type StudentStatus } from '@/lib/school/student-status'

// Stage 1b, on the school's student card: main tutor (change any time) and
// status. Coordinators and admins only; the actions check again.

export interface TutorOption {
  id: string
  name: string
}

const selectClass =
  'rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-300 disabled:opacity-50'

export function StudentAssignment({
  studentId,
  tutorId,
  status,
  tutors,
  show = 'both',
}: {
  studentId: string
  tutorId: string | null
  status: StudentStatus
  tutors: TutorOption[]
  /** The student card shows the status, the individual card the teacher (owner, 2027-01-02). */
  show?: 'both' | 'tutor' | 'status'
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
        setMsg({ ok: true, text: 'Збережено' })
        router.refresh()
      } else {
        undo()
        setMsg({ ok: false, text: res.error })
      }
    })

  return (
    <div className="flex flex-wrap items-end gap-4">
      {show !== 'status' && <label className="space-y-1 text-sm">
        <span className="block text-slate-600">Викладач індивідуальних уроків</span>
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
          <option value="">Без викладача</option>
          {tutors.map(t => (
            <option key={t.id} value={t.id}>{t.name}</option>
          ))}
        </select>
      </label>}
      {show !== 'tutor' && <label className="space-y-1 text-sm">
        <span className="block text-slate-600">Статус</span>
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
            <option key={s} value={s}>{STUDENT_STATUS_LABELS_UK[s]}</option>
          ))}
        </select>
      </label>}
      {pending && <span className="text-xs text-slate-500 pb-2">Зберігаю…</span>}
      {!pending && msg && <span className={`text-xs pb-2 ${msg.ok ? 'text-emerald-700' : 'text-rose-600'}`}>{msg.text}</span>}
    </div>
  )
}
