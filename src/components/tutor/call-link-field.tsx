'use client'

import { useState, useTransition } from 'react'
import { ExternalLink, Video } from 'lucide-react'
import { setGroupCallLink, setStudentCallLink } from '@/lib/actions/call-links'
import { callLinkLabel } from '@/lib/call-links'

// «Call link» for a student or a group (134): Zoom / Meet / Teams. It goes
// with every live-lesson invitation; the host can change it for one lesson.

export function CallLinkField({
  kind,
  id,
  initial,
  compact = false,
}: {
  kind: 'student' | 'group'
  id: string
  initial: string | null
  compact?: boolean
}) {
  const [saved, setSaved] = useState(initial)
  const [value, setValue] = useState(initial ?? '')
  const [editing, setEditing] = useState(false)
  const [error, setError] = useState('')
  const [pending, start] = useTransition()

  const save = (raw: string) =>
    start(async () => {
      setError('')
      const res = kind === 'student' ? await setStudentCallLink(id, raw) : await setGroupCallLink(id, raw)
      if (!res.ok) {
        setError(res.error)
        return
      }
      setSaved(res.url)
      setValue(res.url ?? '')
      setEditing(false)
    })

  if (!editing) {
    return (
      <div className={`flex flex-wrap items-center gap-2 ${compact ? 'text-xs' : 'text-sm'}`}>
        <Video className="w-4 h-4 text-slate-400 shrink-0" />
        {saved ? (
          <a href={saved} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-violet-700 hover:underline">
            {callLinkLabel(saved)} <ExternalLink className="w-3 h-3" />
          </a>
        ) : (
          <span className="text-slate-400">No call link</span>
        )}
        <button type="button" onClick={() => setEditing(true)} className="text-xs font-medium text-violet-700 hover:underline">
          {saved ? 'Change' : 'Add call link'}
        </button>
      </div>
    )
  }

  return (
    <form
      className="space-y-1"
      onSubmit={e => {
        e.preventDefault()
        save(value)
      }}
    >
      <div className="flex flex-wrap items-center gap-2">
        <input
          autoFocus
          value={value}
          onChange={e => setValue(e.target.value)}
          placeholder="https://zoom.us/j/… or meet.google.com/…"
          maxLength={500}
          className="min-w-64 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300"
        />
        <button type="submit" disabled={pending} className="rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-violet-700 disabled:opacity-50">
          {pending ? 'Saving…' : 'Save'}
        </button>
        {saved && (
          <button type="button" disabled={pending} onClick={() => save('')} className="text-xs text-rose-600 hover:underline">
            Remove
          </button>
        )}
        <button type="button" onClick={() => { setEditing(false); setValue(saved ?? ''); setError('') }} className="text-xs text-slate-500 hover:underline">
          Cancel
        </button>
      </div>
      {error && <p className="text-xs text-rose-600">{error}</p>}
    </form>
  )
}
