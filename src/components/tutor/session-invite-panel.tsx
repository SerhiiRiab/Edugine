'use client'

import { useMemo, useState, useTransition } from 'react'
import { Check, Loader2, Search, UserPlus } from 'lucide-react'
import { setSessionInvite } from '@/lib/actions/session-invites'
import type { InviteOption } from '@/lib/session-invites/server'

// Waiting room: invite registered students to this live session (107).
// They see it in their cabinet and join with one tap, under their own name.
export function SessionInvitePanel({
  sessionId,
  students,
  initialInvited,
}: {
  sessionId: string
  students: InviteOption[]
  initialInvited: string[]
}) {
  const [invited, setInvited] = useState(() => new Set(initialInvited))
  const [query, setQuery] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [, startTransition] = useTransition()

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = q
      ? students.filter(s => s.name.toLowerCase().includes(q) || (s.email ?? '').toLowerCase().includes(q))
      : students
    // Invited first, then by name.
    return [...list].sort((a, b) => Number(invited.has(b.id)) - Number(invited.has(a.id)) || a.name.localeCompare(b.name))
  }, [students, query, invited])

  function toggle(id: string) {
    const next = !invited.has(id)
    setBusyId(id)
    setError('')
    startTransition(async () => {
      const res = await setSessionInvite(sessionId, id, next)
      setBusyId(null)
      if (!res.ok) { setError(res.error); return }
      setInvited(prev => {
        const s = new Set(prev)
        if (next) s.add(id)
        else s.delete(id)
        return s
      })
    })
  }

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
        Their results are saved to their account.
      </p>

      {students.length === 0 ? (
        <p className="text-sm text-slate-400">No registered students yet.</p>
      ) : (
        <>
          {students.length > 6 && (
            <div className="relative mb-3">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Search by name or email"
                className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-slate-200
                  focus:outline-none focus:border-violet-400"
              />
            </div>
          )}
          <ul className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
            {shown.map(s => {
              const on = invited.has(s.id)
              return (
                <li key={s.id} className="flex items-center gap-3 px-3 py-2 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-700 truncate">{s.name}</p>
                    {s.email && <p className="text-xs text-slate-400 truncate">{s.email}</p>}
                  </div>
                  <button
                    onClick={() => toggle(s.id)}
                    disabled={busyId === s.id}
                    className={`shrink-0 flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors
                      disabled:opacity-50 ${on
                        ? 'bg-emerald-100 text-emerald-700 hover:bg-red-50 hover:text-red-600'
                        : 'bg-violet-600 text-white hover:bg-violet-700'}`}
                    title={on ? 'Cancel the invite' : undefined}
                  >
                    {busyId === s.id
                      ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      : on ? <><Check className="w-3.5 h-3.5" />Invited</> : 'Invite'}
                  </button>
                </li>
              )
            })}
            {shown.length === 0 && <li className="text-sm text-slate-400 px-1">No one matches.</li>}
          </ul>
        </>
      )}
      {error && <p className="text-sm text-red-600 mt-3">{error}</p>}
    </div>
  )
}
