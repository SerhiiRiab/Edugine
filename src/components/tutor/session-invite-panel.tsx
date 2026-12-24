'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState, useTransition } from 'react'
import { Check, ExternalLink, Loader2, Search, UserPlus, Users, Video } from 'lucide-react'
import { inviteGroupToSession, setSessionInvite } from '@/lib/actions/session-invites'
import { sessionJoinedStudents, setSessionCallLink } from '@/lib/actions/call-links'
import { callLinkLabel } from '@/lib/call-links'
import type { InviteGroup, InviteOption } from '@/lib/session-invites/server'

// Waiting room: invite your groups / students to this live session (107,
// 110). Groups come first, one row each with «Invite group»; below them only
// the students who are in none of your groups. Only the host's own students
// are listed, never others.
export function SessionInvitePanel({
  sessionId,
  groups,
  students,
  initialInvited,
  sessionLink,
}: {
  sessionId: string
  groups: InviteGroup[]
  students: InviteOption[]
  initialInvited: string[]
  /** One-off call link for this lesson (134); undefined before the migration. */
  sessionLink?: string | null
}) {
  const [invited, setInvited] = useState(() => new Set(initialInvited))
  const [joined, setJoined] = useState<Set<string>>(() => new Set())

  // Who of the invited has joined (by account); re-read every 8 s.
  useEffect(() => {
    if (invited.size === 0) return
    let alive = true
    const read = () => sessionJoinedStudents(sessionId).then(ids => { if (alive) setJoined(new Set(ids)) }).catch(() => undefined)
    read()
    const t = window.setInterval(read, 8000)
    return () => { alive = false; window.clearInterval(t) }
  }, [sessionId, invited.size])
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [, startTransition] = useTransition()

  const ungrouped = useMemo(() => {
    const inGroup = new Set(groups.flatMap(g => g.memberIds))
    return students.filter(s => !inGroup.has(s.id))
  }, [groups, students])

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = q
      ? ungrouped.filter(s => s.name.toLowerCase().includes(q) || (s.email ?? '').toLowerCase().includes(q))
      : ungrouped
    return [...list].sort((a, b) => Number(invited.has(b.id)) - Number(invited.has(a.id)) || a.name.localeCompare(b.name))
  }, [ungrouped, query, invited])

  function toggle(id: string) {
    const next = !invited.has(id)
    setBusy(id)
    setError('')
    startTransition(async () => {
      const res = await setSessionInvite(sessionId, id, next)
      setBusy(null)
      if (!res.ok) { setError(res.error); return }
      setInvited(prev => {
        const s = new Set(prev)
        if (next) s.add(id)
        else s.delete(id)
        return s
      })
    })
  }

  function inviteGroup(groupId: string) {
    setBusy(`g:${groupId}`)
    setError('')
    startTransition(async () => {
      const res = await inviteGroupToSession(sessionId, groupId)
      setBusy(null)
      if (!res.ok) { setError(res.error); return }
      setInvited(prev => new Set([...prev, ...(res.invited ?? [])]))
    })
  }

  const row = (s: InviteOption) => (
    <StudentRow key={s.id} student={s} on={invited.has(s.id)} joined={joined.has(s.id)} busy={busy === s.id} onToggle={() => toggle(s.id)} />
  )

  const hasPeople = groups.length > 0 || students.length > 0
  const nobodyYet = hasPeople && invited.size === 0
  const joinedCount = [...invited].filter(id => joined.has(id)).length

  return (
    <div className={`bg-white rounded-2xl border shadow-sm p-6 transition-shadow ${nobodyYet
      ? 'border-violet-400 ring-4 ring-violet-200 shadow-violet-200'
      : 'border-slate-200'}`}
    >
      <div className="flex flex-wrap items-center gap-2 mb-1">
        <UserPlus className={`w-4 h-4 ${nobodyYet ? 'text-violet-600' : 'text-slate-400'}`} />
        <span className="font-semibold text-slate-700">Invite students</span>
        {nobodyYet && (
          <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-violet-600 text-white animate-pulse">Invite first</span>
        )}
        {invited.size > 0 && (
          <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
            {invited.size} invited · {joinedCount} joined
          </span>
        )}
      </div>
      <p className="text-xs text-slate-500 mb-4">
        {nobodyYet
          ? 'Nobody is invited yet. Invite the group or the students: the lesson appears in their cabinet with the call link, and they join with one tap under their own name.'
          : 'They see this lesson in their student cabinet with the call link and join with one tap, under their own name — no code.'}
      </p>

      {sessionLink !== undefined && hasPeople && <SessionCallLink sessionId={sessionId} initial={sessionLink} />}

      {groups.length === 0 && students.length === 0 ? (
        <p className="text-sm text-slate-500">
          No students yet. Groups and students are assigned to you by the school
          (see your <Link href="/tutor/students" className="text-violet-600 hover:underline">Students</Link> page).
        </p>
      ) : (
        <div className="space-y-4">
          {groups.length > 0 && (
            <ul className="space-y-1.5">
              {groups.map(g => {
                const all = g.memberIds.length > 0 && g.memberIds.every(id => invited.has(id))
                return (
                  <li key={g.id} className="flex items-center gap-3 px-3 py-2 rounded-xl bg-violet-50 border border-violet-100">
                    <Users className="w-4 h-4 text-violet-500 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-700 truncate">{g.name}</p>
                      <p className="text-xs text-slate-400">
                        {g.memberIds.length} {g.memberIds.length === 1 ? 'student' : 'students'}
                      </p>
                    </div>
                    <button
                      onClick={() => inviteGroup(g.id)}
                      disabled={all || g.memberIds.length === 0 || busy === `g:${g.id}`}
                      className={`shrink-0 flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors
                        disabled:cursor-default ${all
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-violet-600 text-white hover:bg-violet-700 disabled:opacity-50'}`}
                    >
                      {busy === `g:${g.id}`
                        ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        : all ? <><Check className="w-3.5 h-3.5" />Invited</> : 'Invite group'}
                    </button>
                  </li>
                )
              })}
            </ul>
          )}

          {ungrouped.length > 0 && (
            <div>
              {ungrouped.length > 6 && (
                <div className="relative mb-2">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={query}
                    onChange={e => setQuery(e.target.value)}
                    placeholder="Filter your students"
                    className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:border-violet-400"
                  />
                </div>
              )}
              <ul className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                {shown.map(row)}
                {shown.length === 0 && <li className="text-sm text-slate-400 px-1">No one matches.</li>}
              </ul>
            </div>
          )}
        </div>
      )}
      {error && <p className="text-sm text-red-600 mt-3">{error}</p>}
    </div>
  )
}

function StudentRow({ student, on, joined, busy, onToggle }: { student: InviteOption; on: boolean; joined: boolean; busy: boolean; onToggle: () => void }) {
  return (
    <li className="flex items-center gap-3 px-3 py-2 rounded-xl bg-white border border-slate-100">
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-slate-700 truncate">{student.name}</p>
        {student.email && <p className="text-xs text-slate-400 truncate">{student.email}</p>}
      </div>
      {on && (
        <span className={`shrink-0 text-xs font-medium ${joined ? 'text-emerald-600' : 'text-slate-400'}`}>
          {joined ? 'Joined' : 'Not joined yet'}
        </span>
      )}
      <button
        onClick={onToggle}
        disabled={busy}
        className={`shrink-0 flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors
          disabled:opacity-50 ${on
            ? 'bg-emerald-100 text-emerald-700 hover:bg-red-50 hover:text-red-600'
            : 'bg-violet-600 text-white hover:bg-violet-700'}`}
        title={on ? 'Cancel the invite' : undefined}
      >
        {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : on ? <><Check className="w-3.5 h-3.5" />Invited</> : 'Invite'}
      </button>
    </li>
  )
}

/** «Call: …» for this lesson: the students' / groups' own links by default,
 *  or a one-off link for this lesson only (a new room, another platform, a
 *  substitute teacher). */
function SessionCallLink({ sessionId, initial }: { sessionId: string; initial: string | null }) {
  const [saved, setSaved] = useState(initial)
  const [value, setValue] = useState(initial ?? '')
  const [editing, setEditing] = useState(false)
  const [error, setError] = useState('')
  const [pending, start] = useTransition()

  const save = (raw: string) => start(async () => {
    setError('')
    const res = await setSessionCallLink(sessionId, raw)
    if (!res.ok) { setError(res.error); return }
    setSaved(res.url)
    setValue(res.url ?? '')
    setEditing(false)
  })

  return (
    <div className="mb-4 rounded-xl bg-slate-50 border border-slate-100 px-3 py-2 text-xs text-slate-600 space-y-1.5">
      {!editing ? (
        <div className="flex flex-wrap items-center gap-2">
          <Video className="w-4 h-4 text-slate-400 shrink-0" />
          {saved ? (
            <span>
              Call for this lesson:{' '}
              <a href={saved} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-violet-700 hover:underline">
                {callLinkLabel(saved)} <ExternalLink className="w-3 h-3" />
              </a>
            </span>
          ) : (
            <span>Call: each student&apos;s or group&apos;s own link</span>
          )}
          <button type="button" onClick={() => setEditing(true)} className="font-medium text-violet-700 hover:underline">
            Change for this lesson
          </button>
          {saved && (
            <button type="button" disabled={pending} onClick={() => save('')} className="text-slate-500 hover:underline">
              Use their own links
            </button>
          )}
        </div>
      ) : (
        <form className="flex flex-wrap items-center gap-2" onSubmit={e => { e.preventDefault(); save(value) }}>
          <input
            autoFocus
            value={value}
            onChange={e => setValue(e.target.value)}
            placeholder="https://zoom.us/j/… for this lesson only"
            maxLength={500}
            className="min-w-56 flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm focus:outline-none focus:border-violet-400"
          />
          <button type="submit" disabled={pending} className="rounded-lg bg-violet-600 px-3 py-1.5 font-semibold text-white hover:bg-violet-700 disabled:opacity-50">
            {pending ? 'Saving…' : 'Save'}
          </button>
          <button type="button" onClick={() => { setEditing(false); setValue(saved ?? ''); setError('') }} className="text-slate-500 hover:underline">Cancel</button>
        </form>
      )}
      {error && <p className="text-rose-600">{error}</p>}
    </div>
  )
}
