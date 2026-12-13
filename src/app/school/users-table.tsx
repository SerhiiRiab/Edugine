'use client'

import { useMemo, useState, useTransition } from 'react'
import { setUserRole } from '@/lib/actions/roles'
import { ROLES, ROLE_LABELS, GOAL_LABELS, isGoal, type Role } from '@/lib/auth/roles'

export interface SchoolUserRow {
  id: string
  email: string | null
  fullName: string | null
  role: Role
  goal: string | null
  createdAt: string
  /** Roles the viewer may set on this user (empty → read-only). */
  assignable: Role[]
}

export function UsersTable({ rows }: { rows: SchoolUserRow[] }) {
  const [filter, setFilter] = useState<Role | 'all'>('all')
  const [query, setQuery] = useState('')
  const [overrides, setOverrides] = useState<Record<string, Role>>({})
  const [error, setError] = useState('')
  const [pending, startTransition] = useTransition()

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return rows.filter((r) => {
      const role = overrides[r.id] ?? r.role
      if (filter !== 'all' && role !== filter) return false
      if (!q) return true
      return (r.email ?? '').toLowerCase().includes(q) || (r.fullName ?? '').toLowerCase().includes(q)
    })
  }, [rows, filter, query, overrides])

  function change(row: SchoolUserRow, role: Role) {
    const prev = overrides[row.id] ?? row.role
    if (role === prev) return
    setError('')
    setOverrides((o) => ({ ...o, [row.id]: role }))
    startTransition(async () => {
      const res = await setUserRole(row.id, role)
      if (res.error) {
        setOverrides((o) => ({ ...o, [row.id]: prev }))
        setError(res.error)
      }
    })
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 items-center">
        {(['all', ...ROLES] as const).map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => setFilter(r)}
            className={`px-3 py-1.5 rounded-full text-sm border transition-colors ${
              filter === r ? 'bg-violet-600 border-violet-600 text-white' : 'bg-white border-slate-200 text-slate-600 hover:border-violet-300'
            }`}
          >
            {r === 'all' ? 'Усі' : ROLE_LABELS[r]}
          </button>
        ))}
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Пошук за ім’ям або email"
          className="ml-auto px-3 py-1.5 rounded-lg border border-slate-200 text-sm w-64 focus:outline-none focus:ring-2 focus:ring-violet-500"
        />
      </div>

      {error && <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{error}</p>}

      <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-xs uppercase tracking-wide text-slate-400 border-b border-slate-100">
            <tr>
              <th className="px-4 py-3">Ім’я</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Мета</th>
              <th className="px-4 py-3">Зареєстровано</th>
              <th className="px-4 py-3">Роль</th>
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 && (
              <tr><td colSpan={5} className="px-4 py-10 text-center text-slate-400">Нікого не знайдено</td></tr>
            )}
            {visible.map((r) => {
              const role = overrides[r.id] ?? r.role
              return (
                <tr key={r.id} className="border-b border-slate-50 last:border-0">
                  <td className="px-4 py-3 text-slate-800">{r.fullName || <span className="text-slate-300">—</span>}</td>
                  <td className="px-4 py-3 text-slate-600">{r.email || <span className="text-slate-300">—</span>}</td>
                  <td className="px-4 py-3 text-slate-600">{isGoal(r.goal) ? GOAL_LABELS[r.goal] : <span className="text-slate-300">—</span>}</td>
                  <td className="px-4 py-3 text-slate-500 whitespace-nowrap">{new Date(r.createdAt).toLocaleDateString('uk-UA')}</td>
                  <td className="px-4 py-3">
                    {r.assignable.length > 1 ? (
                      <select
                        value={role}
                        disabled={pending}
                        onChange={(e) => change(r, e.target.value as Role)}
                        className="px-2 py-1 rounded-lg border border-slate-200 bg-white text-slate-700"
                      >
                        {r.assignable.map((opt) => (
                          <option key={opt} value={opt}>{ROLE_LABELS[opt]}</option>
                        ))}
                      </select>
                    ) : (
                      <span className="text-slate-700">{ROLE_LABELS[role]}</span>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
