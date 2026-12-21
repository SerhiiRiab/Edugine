'use client'

import { useState } from 'react'
import { LessonForm } from './lesson-form'
import type { SessionMapStudent } from '@/lib/tutor/lesson-context'

// Stage 3a: «Update map» for each of your students after one live lesson
// (/tutor/history/<session>). Skipping it is fine — the coded exercises move
// the map on their own; the status only shows what is left.

export function SessionMapUpdates({ sessionId, focus, students, ready }: {
  sessionId: string
  focus: string[]
  students: SessionMapStudent[]
  ready: boolean
}) {
  const [open, setOpen] = useState<string | null>(students.length === 1 && !students[0].updatedAt ? students[0].id : null)
  const [done, setDone] = useState<Record<string, boolean>>({})
  return (
    <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
      <div>
        <h2 className="text-lg font-semibold text-slate-800">Students&apos; maps</h2>
        <p className="text-sm text-slate-500">
          Exercises with map codes already count on their own. Update a map to add what you saw: speaking, writing, your view.
        </p>
      </div>
      <ul className="space-y-2">
        {students.map(s => {
          const updated = done[s.id] || !!s.updatedAt
          return (
            <li key={s.id} className="border border-slate-100 rounded-xl p-3 space-y-3">
              <div className="flex items-center gap-3">
                <span className="font-medium text-slate-800 flex-1">{s.name}</span>
                {ready && (updated
                  ? <span className="text-xs font-semibold text-emerald-600">✓ Updated</span>
                  : <span className="text-xs text-slate-400">Map not updated</span>)}
                <button type="button" onClick={() => setOpen(open === s.id ? null : s.id)}
                  className="px-3 py-1.5 rounded-lg border border-violet-200 text-violet-700 text-sm font-semibold hover:bg-violet-50">
                  {open === s.id ? 'Close' : updated ? 'Update again' : 'Update map'}
                </button>
              </div>
              {open === s.id && (
                <LessonForm
                  key={s.id} studentId={s.id} topics={s.topics} focus={focus} hints={s.hints} sessionId={sessionId}
                  onSaved={() => { setDone(d => ({ ...d, [s.id]: true })); setOpen(null) }}
                />
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
