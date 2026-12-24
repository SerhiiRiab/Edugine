'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { addStudentNote, deleteStudentNote, updateStudentNote } from '@/lib/actions/student-notes'

// В9: staff notes on the student's card (English). The student never sees them;
// they stay when the tutor changes.

export interface NoteView {
  id: string
  body: string
  author: string
  createdAt: string
  updatedAt: string | null
  mine: boolean
}

const area = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300'
const fmt = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

function Note({ n }: { n: NoteView }) {
  const router = useRouter()
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState(n.body)
  const [error, setError] = useState('')
  const [pending, start] = useTransition()
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, done?: () => void) => start(async () => {
    setError('')
    const r = await fn()
    if (!r.ok) { setError(r.error ?? 'Could not save.'); return }
    done?.()
    router.refresh()
  })
  return (
    <li className="py-3 space-y-1">
      <p className="text-xs text-slate-400">
        {n.author} · {fmt(n.createdAt)}{n.updatedAt && ' · edited'}
        {n.mine && !editing && (
          <>
            {' · '}<button type="button" onClick={() => setEditing(true)} className="text-violet-700 hover:underline">Edit</button>
            {' · '}<button type="button" disabled={pending} onClick={() => { if (window.confirm('Delete this note?')) run(() => deleteStudentNote(n.id)) }} className="text-rose-600 hover:underline">Delete</button>
          </>
        )}
      </p>
      {editing ? (
        <form className="space-y-2" onSubmit={e => { e.preventDefault(); run(() => updateStudentNote(n.id, text), () => setEditing(false)) }}>
          <textarea value={text} onChange={e => setText(e.target.value)} rows={3} maxLength={2000} className={area} />
          <div className="flex gap-3">
            <button type="submit" disabled={pending} className="rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-violet-700 disabled:opacity-50">Save</button>
            <button type="button" onClick={() => { setEditing(false); setText(n.body) }} className="text-xs text-slate-500 hover:underline">Cancel</button>
          </div>
        </form>
      ) : (
        <p className="text-sm text-slate-700 whitespace-pre-line">{n.body}</p>
      )}
      {error && <p className="text-xs text-rose-600">{error}</p>}
    </li>
  )
}

export function StudentNotes({ studentId, notes }: { studentId: string; notes: NoteView[] }) {
  const router = useRouter()
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [showAll, setShowAll] = useState(false)
  const [pending, start] = useTransition()
  const shown = showAll ? notes : notes.slice(0, 5)
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
      <div>
        <h2 className="font-semibold text-slate-800">Notes</h2>
        <p className="text-xs text-slate-500 mt-0.5">For the student’s tutors and the school only; the student never sees them. They stay when the tutor changes.</p>
      </div>
      <form
        className="space-y-2"
        onSubmit={e => {
          e.preventDefault()
          start(async () => {
            setError('')
            const r = await addStudentNote(studentId, text)
            if (!r.ok) { setError(r.error); return }
            setText('')
            router.refresh()
          })
        }}
      >
        <textarea value={text} onChange={e => setText(e.target.value)} rows={2} maxLength={2000} placeholder="What you covered, what to watch, how they like to learn…" className={area} />
        <div className="flex items-center gap-3">
          <button type="submit" disabled={pending || !text.trim()} className="rounded-lg bg-violet-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-violet-700 disabled:opacity-40">
            {pending ? 'Saving…' : 'Add note'}
          </button>
          {error && <span className="text-sm text-rose-600">{error}</span>}
        </div>
      </form>
      {notes.length > 0 && (
        <ul className="divide-y divide-slate-100">
          {shown.map(n => <Note key={n.id} n={n} />)}
        </ul>
      )}
      {notes.length > 5 && (
        <button type="button" onClick={() => setShowAll(v => !v)} className="text-xs text-slate-500 hover:underline">
          {showAll ? 'Show fewer' : `Show all ${notes.length} notes`}
        </button>
      )}
    </section>
  )
}
