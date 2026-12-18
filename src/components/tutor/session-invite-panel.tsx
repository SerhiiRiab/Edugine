'use client'

import Link from 'next/link'
import { useMemo, useState, useTransition } from 'react'
import { Check, ChevronDown, Loader2, Search, UserPlus, Users } from 'lucide-react'
import { inviteGroupToSession, setSessionInvite } from '@/lib/actions/session-invites'
import type { InviteGroup, InviteOption } from '@/lib/session-invites/server'

// Waiting room: invite your groups / students to this live session (107,
// 110). Groups come first (one click for the whole group; open one to invite
// a single member); below, only the students who are in none of your groups.
// Only the host's own students are listed, never others.
export function SessionInvitePanel({
  sessionId,
  groups,
  students,
  initialInvited,
}: {
  sessionId: string
  groups: InviteGroup[]
  students: InviteOption[]
  initialInvited: string[]
}) {
  const [invited, setInvited] = useState(() => new Set(initialInvited))
  const [open, setOpen] = useState<Set<string>>(() => new Set())
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [, startTransition] = useTransition()

  const byId = useMemo(() => new Map(students.map(s => [s.id, s])), [students])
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

  function flip(groupId: string) {
    setOpen(prev => {
      const s = new Set(prev)
      if (s.has(groupId)) s.delete(groupId)
      else s.add(groupId)
      return s
    })
  }

  const row = (s: InviteOption) => (
    <StudentRow key={s.id} student={s} on={invited.has(s.id)} busy={busy === s.id} onToggle={() => toggle(s.id)} />
  )

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
      <div className="flex items-center gap-2 mb-1">
        <UserPlus className="w-4 h-4 text-slate-400" />
        <span className="font-semibold text-slate-700">Invite students</span>
        {invited.size > 0 && (
          <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
            {invited.size} invited
          </span>
        )}
      </div>
      <p className="text-xs text-slate-500 mb-4">
        They see this lesson in their student cabinet and join with one tap, under their own name — no code.
      </p>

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
                const done = g.memberIds.filter(id => invited.has(id)).length
                const all = g.memberIds.length > 0 && done === g.memberIds.length
                const isOpen = open.has(g.id)
                return (
                  <li key={g.id} className="rounded-xl bg-violet-50 border border-violet-100">
                    <div className="flex items-center gap-3 px-3 py-2">
                      <button
                        onClick={() => flip(g.id)}
                        disabled={g.memberIds.length === 0}
                        className="flex-1 min-w-0 flex items-center gap-3 text-left disabled:cursor-default"
                        aria-expanded={isOpen}
                        title={g.memberIds.length ? (isOpen ? 'Hide students' : 'Show students') : undefined}
                      >
                        <Users className="w-4 h-4 text-violet-500 shrink-0" />
                        <span className="flex-1 min-w-0">
                          <span className="block text-sm font-medium text-slate-700 truncate">{g.name}</span>
                          <span className="block text-xs text-slate-400">
                            {g.memberIds.length} {g.memberIds.length === 1 ? 'student' : 'students'}
                            {done > 0 && !all && <> · {done} invited</>}
                          </span>
                        </span>
                        {g.memberIds.length > 0 && (
                          <ChevronDown className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                        )}
                      </button>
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
                          : all ? <><Check className="w-3.5 h-3.5" />All invited</> : 'Invite group'}
                      </button>
                    </div>
                    {isOpen && (
                      <ul className="space-y-1.5 px-2 pb-2">
                        {g.memberIds.map(id => byId.get(id)).filter((s): s is InviteOption => !!s).map(row)}
                      </ul>
                    )}
                  </li>
                )
              })}
            </ul>
          )}

          {ungrouped.length > 0 && (
            <div>
              {groups.length > 0 && (
                <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-2">Not in a group</p>
              )}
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

function StudentRow({ student, on, busy, onToggle }: { student: InviteOption; on: boolean; busy: boolean; onToggle: () => void }) {
  return (
    <li className="flex items-center gap-3 px-3 py-2 rounded-xl bg-white border border-slate-100">
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-slate-700 truncate">{student.name}</p>
        {student.email && <p className="text-xs text-slate-400 truncate">{student.email}</p>}
      </div>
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
