'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { assignHomework } from '@/lib/actions/homework'
import type { LessonOption } from '@/lib/homework/server'

// «Assign homework» (staff, English). With a fixed target (a student's page)
// only the lesson, due date and note are asked.

export interface TargetOption { kind: 'student' | 'group'; id: string; name: string }

const field = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300'

export function AssignHomework({ lessons, targets, fixed }: { lessons: LessonOption[]; targets?: TargetOption[]; fixed?: TargetOption }) {
  const router = useRouter()
  const [lessonId, setLessonId] = useState('')
  const [target, setTarget] = useState(fixed ? `${fixed.kind}:${fixed.id}` : '')
  const [due, setDue] = useState('')
  const [note, setNote] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [pending, start] = useTransition()
  const groups = [...new Set(lessons.map(l => l.group))]

  if (lessons.length === 0) return <p className="text-sm text-slate-500">You have no lessons to assign yet.</p>

  return (
    <form
      className="space-y-3"
      onSubmit={e => {
        e.preventDefault()
        const [kind, id] = target.split(':')
        start(async () => {
          setMsg(null)
          const r = await assignHomework({ lessonId, target: kind as 'student' | 'group', targetId: id, due, note })
          if (!r.ok) { setMsg({ ok: false, text: r.error }); return }
          setMsg({ ok: true, text: 'Assigned. The student sees it in their cabinet.' })
          setLessonId(''); setDue(''); setNote('')
          router.refresh()
        })
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-sm"><span className="text-slate-600">Lesson</span>
          <select value={lessonId} onChange={e => setLessonId(e.target.value)} required className={field}>
            <option value="">Choose a lesson…</option>
            {groups.map(g => (
              <optgroup key={g} label={g}>
                {lessons.filter(l => l.group === g).map(l => <option key={l.id} value={l.id}>{l.title}</option>)}
              </optgroup>
            ))}
          </select>
        </label>
        {!fixed && (
          <label className="space-y-1 text-sm"><span className="text-slate-600">For</span>
            <select value={target} onChange={e => setTarget(e.target.value)} required className={field}>
              <option value="">Choose a group or student…</option>
              {(targets ?? []).some(t => t.kind === 'group') && (
                <optgroup label="Groups">{(targets ?? []).filter(t => t.kind === 'group').map(t => <option key={t.id} value={`group:${t.id}`}>{t.name}</option>)}</optgroup>
              )}
              {(targets ?? []).some(t => t.kind === 'student') && (
                <optgroup label="Students">{(targets ?? []).filter(t => t.kind === 'student').map(t => <option key={t.id} value={`student:${t.id}`}>{t.name}</option>)}</optgroup>
              )}
            </select>
          </label>
        )}
        <label className="space-y-1 text-sm"><span className="text-slate-600">Due (optional)</span>
          <input type="date" value={due} onChange={e => setDue(e.target.value)} className={field} /></label>
        <label className="space-y-1 text-sm sm:col-span-2"><span className="text-slate-600">Note for the student (optional, they see it)</span>
          <input value={note} onChange={e => setNote(e.target.value)} maxLength={500} className={field} placeholder="Зверніть увагу на Past Simple" /></label>
      </div>
      <p className="text-xs text-slate-500">The student does the lesson alone, at their own pace: Fill the Gap, Word Choice, Correct the Mistake, Sentence Builder, Find the Mistake, True/False, Speed Match and texts. Other activities are skipped. Afterwards they see their score and the correct answers.</p>
      <div className="flex items-center gap-3">
        <button type="submit" disabled={pending} className="rounded-lg bg-violet-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-violet-700 disabled:opacity-50">
          {pending ? 'Assigning…' : 'Assign homework'}
        </button>
        {msg && <span className={`text-sm ${msg.ok ? 'text-emerald-700' : 'text-rose-600'}`}>{msg.text}</span>}
      </div>
    </form>
  )
}
