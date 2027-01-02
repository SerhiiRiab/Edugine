'use client'

import { useEffect, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Plus, Search, User, Users, X } from 'lucide-react'
import { createCompanyGroup, setGroupCompany, setStudentCompany } from '@/lib/actions/companies'
import { searchStudents } from '@/lib/actions/student-groups'
import { AddStudent } from './add-student'

export interface CompanyGroupRow { id: string; name: string; tutor: string | null; members: number }
export interface CompanyStudentRow { id: string; name: string; email: string | null; status: string; groups: string[] }

// A company's card (149; 15г): its groups and its individual students — a
// company can have both. Create a group (opens its card) or a new student
// (one to one or into a group), add existing ones, take one out.
export function CompanyPeople({ companyId, companyName, groups, freeGroups, individual, inGroups, tutors }: {
  companyId: string
  companyName: string
  /** Englobal teachers, for a new group. */
  tutors: { id: string; name: string }[]
  groups: CompanyGroupRow[]
  /** Groups with no company, to add. */
  freeGroups: { id: string; name: string }[]
  individual: CompanyStudentRow[]
  inGroups: CompanyStudentRow[]
}) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [pick, setPick] = useState('')
  const [newName, setNewName] = useState('')
  const [newTutor, setNewTutor] = useState('')
  const [q, setQ] = useState('')
  const [found, setFound] = useState<{ id: string; name: string; email: string | null }[]>([])

  useEffect(() => {
    const t = q.trim()
    if (t.length < 2) { setFound([]); return }
    const h = window.setTimeout(async () => { const r = await searchStudents(t); if (r.ok) setFound(r.students) }, 250)
    return () => window.clearTimeout(h)
  }, [q])

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, done?: () => void) => start(async () => {
    setError(null)
    const r = await fn()
    if (!r.ok) setError(r.error ?? 'Could not save.')
    else { done?.(); router.refresh() }
  })
  const card = 'rounded-3xl bg-white p-5 ring-1 ring-slate-200/80 shadow-sm'
  const mine = new Set(individual.map(s => s.id))

  return (
    <div className="space-y-6">
      {error && <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className={card}>
          <h2 className="flex items-center gap-2 font-semibold text-slate-800"><Users className="w-4 h-4 text-brand-500" />Groups <span className="text-sm font-normal text-slate-400">{groups.length}</span></h2>
          <p className="mb-3 text-xs text-slate-500">Group lessons for this company. Everyone in them counts for it.</p>
          <ul className="divide-y divide-slate-100">
            {groups.map(g => (
              <li key={g.id} className="flex items-center gap-3 py-2.5">
                <span className="min-w-0 flex-1">
                  <Link href={`/school/groups/${g.id}`} className="block truncate text-sm font-medium text-slate-800 hover:text-brand-700">{g.name}</Link>
                  <span className="block text-xs text-slate-500">{g.tutor ?? 'No teacher'} · {g.members} student{g.members === 1 ? '' : 's'}</span>
                </span>
                <Link href={`/school/groups/${g.id}`} className="rounded-lg px-2 py-1 text-xs font-medium text-brand-700 hover:bg-brand-50">Open card →</Link>
                <button type="button" title="Take out of the company" disabled={pending} onClick={() => run(() => setGroupCompany(g.id, null))} className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"><X className="w-4 h-4" /></button>
              </li>
            ))}
            {groups.length === 0 && <li className="py-2 text-sm text-slate-400">No groups yet.</li>}
          </ul>
          <form onSubmit={e => { e.preventDefault(); start(async () => { setError(null); const r = await createCompanyGroup(companyId, newName, newTutor || null); if (!r.ok) setError(r.error ?? 'Could not save.'); else if ('id' in r && r.id) router.push(`/school/groups/${r.id}`); else router.refresh() }) }} className="mt-3 space-y-2 rounded-2xl bg-brand-50/60 p-3 ring-1 ring-brand-100">
            <p className="text-xs font-semibold uppercase tracking-wider text-brand-700">New group</p>
            <div className="flex flex-wrap gap-2">
              <input value={newName} onChange={e => setNewName(e.target.value)} maxLength={80} placeholder="e.g. B1 managers, Tue / Thu" className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-300" />
              <select value={newTutor} onChange={e => setNewTutor(e.target.value)} aria-label="Teacher" className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
                <option value="">No teacher yet</option>
                {tutors.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
              <button type="submit" disabled={!newName.trim() || pending} className="inline-flex items-center gap-1 rounded-xl bg-brand-600 px-3 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"><Plus className="w-4 h-4" />Create</button>
            </div>
            <p className="text-[11px] text-slate-500">Its card opens: add students, lessons, rate and price there.</p>
          </form>
          {freeGroups.length > 0 && (
            <div className="mt-2 flex gap-2">
              <select value={pick} onChange={e => setPick(e.target.value)} className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
                <option value="">Or add an existing group with no company…</option>
                {freeGroups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>
              <button type="button" disabled={!pick || pending} onClick={() => run(() => setGroupCompany(pick, companyId), () => setPick(''))} className="rounded-xl px-3 py-2 text-sm font-semibold text-brand-700 ring-1 ring-brand-200 hover:bg-brand-50 disabled:opacity-50">Add</button>
            </div>
          )}
        </section>

        <section className={card}>
          <h2 className="flex items-center gap-2 font-semibold text-slate-800"><User className="w-4 h-4 text-brand-500" />Individual students <span className="text-sm font-normal text-slate-400">{individual.length}</span></h2>
          <p className="mb-3 text-xs text-slate-500">One-to-one lessons paid by this company.</p>
          <ul className="divide-y divide-slate-100">
            {individual.map(s => (
              <li key={s.id} className="flex items-center gap-3 py-2.5">
                <span className="min-w-0 flex-1">
                  <Link href={`/school/groups/student/${s.id}`} className="block truncate text-sm font-medium text-slate-800 hover:text-brand-700">{s.name}</Link>
                  <span className="block truncate text-xs text-slate-500">{s.status}{s.groups.length ? ` · also in ${s.groups.join(', ')}` : ''}</span>
                </span>
                <button type="button" title="Take out of the company" disabled={pending} onClick={() => run(() => setStudentCompany(s.id, null))} className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"><X className="w-4 h-4" /></button>
              </li>
            ))}
            {individual.length === 0 && <li className="py-2 text-sm text-slate-400">No individual students yet.</li>}
          </ul>
          <div className="mt-3"><AddStudent tutors={tutors} place={{ companyId, companyName, groups: groups.map(g => ({ id: g.id, name: g.name })) }} /></div>
          <label className="relative mt-3 block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Or add an existing student: name or email" className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand-300" />
          </label>
          {found.length > 0 && (
            <ul className="mt-1 space-y-0.5">
              {found.map(s => (
                <li key={s.id} className="flex items-center gap-3 rounded-lg px-3 py-1.5 hover:bg-slate-50">
                  <span className="min-w-0 flex-1 truncate text-sm text-slate-700">{s.name}{s.email && <span className="text-slate-400"> · {s.email}</span>}</span>
                  {mine.has(s.id) ? <span className="text-xs font-semibold text-emerald-600">Added</span> : (
                    <button type="button" disabled={pending} onClick={() => run(() => setStudentCompany(s.id, companyId))} className="rounded-lg bg-brand-600 px-3 py-1 text-xs font-semibold text-white hover:bg-brand-700">Add</button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {inGroups.length > 0 && (
        <details className={card}>
          <summary className="cursor-pointer font-semibold text-slate-800">Everyone in its groups <span className="text-sm font-normal text-slate-400">{inGroups.length}</span></summary>
          <ul className="mt-3 grid gap-x-6 sm:grid-cols-2">
            {inGroups.map(s => (
              <li key={s.id} className="flex items-center justify-between gap-3 border-b border-slate-100 py-2 text-sm">
                <Link href={`/school/students/${s.id}`} className="truncate text-slate-800 hover:text-brand-700">{s.name}</Link>
                <span className="truncate text-xs text-slate-400">{s.groups.join(', ')}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  )
}
