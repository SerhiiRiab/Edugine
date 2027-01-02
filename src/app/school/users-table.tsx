'use client'

import { useMemo, useState, useTransition } from 'react'
import { setUserRole, setSchoolTutor } from '@/lib/actions/roles'
import { ROLES, ROLE_LABELS_UK, GOAL_LABELS, type Role, type Goal } from '@/lib/auth/roles'

export interface SchoolUserRow {
  id: string
  email: string | null
  fullName: string | null
  role: Role
  goals: Goal[]
  goalNote: string | null
  createdAt: string
  /** Marked by an admin as one of the englobal school's tutors (113). */
  schoolTutor: boolean
  /** Roles the viewer may set on this user (empty → read-only). */
  assignable: Role[]
}

export function UsersTable({ rows, canMarkSchoolTutors = false }: { rows: SchoolUserRow[]; canMarkSchoolTutors?: boolean }) {
  const [filter, setFilter] = useState<Role | 'all' | 'englobal' | 'outside'>('all')
  const [school, setSchool] = useState<Record<string, boolean>>({})
  const [query, setQuery] = useState('')
  const [overrides, setOverrides] = useState<Record<string, Role>>({})
  const [error, setError] = useState('')
  const [pending, startTransition] = useTransition()

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return rows.filter((r) => {
      const role = overrides[r.id] ?? r.role
      const marked = school[r.id] ?? r.schoolTutor
      if (filter === 'englobal') { if (!(role === 'tutor' && marked)) return false }
      else if (filter === 'outside') { if (!(role === 'tutor' && !marked)) return false }
      else if (filter !== 'all' && role !== filter) return false
      if (!q) return true
      return (r.email ?? '').toLowerCase().includes(q) || (r.fullName ?? '').toLowerCase().includes(q)
    })
  }, [rows, filter, query, overrides, school])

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

  function toggleSchool(row: SchoolUserRow, value: boolean) {
    setError('')
    setSchool((m) => ({ ...m, [row.id]: value }))
    startTransition(async () => {
      const res = await setSchoolTutor(row.id, value)
      if (res.error) {
        setSchool((m) => ({ ...m, [row.id]: !value }))
        setError(res.error)
      }
    })
  }

  const chips: { key: typeof filter; label: string }[] = [
    { key: 'all', label: 'Усі' },
    ...ROLES.map((r) => ({ key: r as typeof filter, label: ROLE_LABELS_UK[r] })),
    { key: 'englobal', label: 'Викладачі EnGlobal' },
    // Only admins see tutors from outside the school at all.
    ...(canMarkSchoolTutors ? [{ key: 'outside' as const, label: 'Інші викладачі' }] : []),
  ]

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 items-center">
        {chips.map((c) => (
          <button
            key={c.key}
            type="button"
            onClick={() => setFilter(c.key)}
            className={`px-3 py-1.5 rounded-full text-sm border transition-colors ${
              filter === c.key ? 'bg-brand-600 border-brand-600 text-white' : 'bg-white border-slate-200 text-slate-600 hover:border-brand-300'
            }`}
          >
            {c.label}
          </button>
        ))}
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Пошук за ім’ям або email"
          className="ml-auto px-3 py-1.5 rounded-lg border border-slate-200 text-sm w-64 focus:outline-none focus:ring-2 focus:ring-brand-500"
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
              <th className="px-4 py-3">Зареєструвався(-лась)</th>
              <th className="px-4 py-3">Роль</th>
              <th className="px-4 py-3" title="Власні викладачі школи: лише їх можна обрати для пробних і груп">Englobal</th>
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-slate-400">Користувачів не знайдено</td></tr>
            )}
            {visible.map((r) => {
              const role = overrides[r.id] ?? r.role
              return (
                <tr key={r.id} className="border-b border-slate-50 last:border-0">
                  <td className="px-4 py-3 text-slate-800">
                    {role === 'student'
                      ? <a href={`/school/students/${r.id}`} className="text-brand-700 hover:underline">{r.fullName || 'Студент'}</a>
                      : (r.fullName || <span className="text-slate-300">—</span>)}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{r.email || <span className="text-slate-300">—</span>}</td>
                  <td className="px-4 py-3 text-slate-600">{r.goals.length > 0
                    ? r.goals.map((g) => (g === 'other' && r.goalNote ? `Інше: ${r.goalNote}` : GOAL_LABELS[g])).join(', ')
                    : <span className="text-slate-300">—</span>}</td>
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
                          <option key={opt} value={opt}>{ROLE_LABELS_UK[opt]}</option>
                        ))}
                      </select>
                    ) : (
                      <span className="text-slate-700">{ROLE_LABELS_UK[role]}</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <SchoolCell
                      role={role}
                      marked={school[r.id] ?? r.schoolTutor}
                      canEdit={canMarkSchoolTutors}
                      disabled={pending}
                      onChange={(v) => toggleSchool(r, v)}
                    />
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

/** Coordinators and admins are the school's by role; a tutor by the admin's mark. */
function SchoolCell({ role, marked, canEdit, disabled, onChange }: {
  role: Role
  marked: boolean
  canEdit: boolean
  disabled: boolean
  onChange: (value: boolean) => void
}) {
  if (role === 'student') return <span className="text-slate-300">—</span>
  if (role !== 'tutor') return <span className="text-xs text-slate-400">за роллю</span>
  if (!canEdit) {
    return marked
      ? <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-brand-100 text-brand-700">Englobal</span>
      : <span className="text-slate-300">—</span>
  }
  return (
    <label className="inline-flex items-center gap-2 cursor-pointer text-slate-600">
      <input
        type="checkbox"
        checked={marked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 accent-brand-600"
      />
      <span className="text-xs">{marked ? 'Englobal' : 'Інше'}</span>
    </label>
  )
}
