'use client'

import { CallLinkField } from '@/components/tutor/call-link-field'
import { useEffect, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Building2, ChevronDown, Loader2, Pencil, Plus, Search, Trash2, Users, X } from 'lucide-react'
import { setGroupCompany } from '@/lib/actions/companies'
import {
  createStudentGroup, deleteStudentGroup, renameStudentGroup, searchStudents, setGroupMember, setGroupTutor,
} from '@/lib/actions/student-groups'
import type { GroupMember, StudentGroup } from '@/lib/student-groups/server'

type Tutor = { id: string; name: string }
type Company = { id: string; name: string }

// School groups (109), coordinators and admins: create a group, name its
// tutor, add students. The tutor sees the group and invites it to a live
// lesson; tutors never edit groups.
export function StudentGroupsManager({ groups, tutors, companies = [], initialQuery = '' }: { groups: StudentGroup[]; tutors: Tutor[]; companies?: Company[]; initialQuery?: string }) {
  const router = useRouter()
  const [name, setName] = useState('')
  const [tutorId, setTutorId] = useState('')
  const [error, setError] = useState('')
  const [pending, startTransition] = useTransition()
  // Built for many groups (owner, 2026-12-25: «100 groups»): search, a teacher
  // filter, compact rows that open on click.
  const [q, setQ] = useState(initialQuery)
  const [tutorFilter, setTutorFilter] = useState('all')
  const [companyFilter, setCompanyFilter] = useState('all')
  // From a company card («Add students →», `?q=<name>`): open that group at once.
  const [open, setOpen] = useState<string | null>(() => groups.find(g => initialQuery && g.name.toLowerCase() === initialQuery.toLowerCase())?.id ?? null)
  const needle = q.trim().toLowerCase()
  const shown = groups.filter(g =>
    (tutorFilter === 'all' || (tutorFilter === 'none' ? !g.tutorId : g.tutorId === tutorFilter)) &&
    (companyFilter === 'all' || (companyFilter === 'none' ? !g.companyId : g.companyId === companyFilter)) &&
    (!needle || g.name.toLowerCase().includes(needle) || g.members.some(m => `${m.name} ${m.email ?? ''}`.toLowerCase().includes(needle))))

  function create(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    startTransition(async () => {
      const res = await createStudentGroup(name, tutorId || null)
      if (!res.ok) { setError(res.error); return }
      setName('')
      setTutorId('')
      router.refresh()
    })
  }

  return (
    <section className="space-y-4">
      <form onSubmit={create} className="flex flex-wrap gap-2">
        <input
          value={name}
          onChange={e => setName(e.target.value)}
          placeholder="New group, e.g. B1 Tuesday evening"
          maxLength={80}
          className="flex-1 min-w-56 px-3 py-2 text-sm rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-violet-400"
        />
        <TutorSelect tutors={tutors} value={tutorId} onChange={setTutorId} />
        <button
          type="submit"
          disabled={pending || !name.trim()}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold disabled:opacity-50"
        >
          {pending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
          Create
        </button>
      </form>
      {error && <p className="text-sm text-red-600">{error}</p>}

      {groups.length === 0 ? (
        <p className="text-sm text-slate-500 bg-white rounded-2xl border border-slate-200 p-6">No groups yet.</p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <label className="relative flex-1 min-w-56">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input value={q} onChange={e => setQ(e.target.value)} placeholder="Find a group or a student in it" className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm focus:outline-none focus:border-violet-400" />
            </label>
            <select value={tutorFilter} onChange={e => setTutorFilter(e.target.value)} aria-label="Teacher" className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700">
              <option value="all">All teachers</option>
              <option value="none">No teacher</option>
              {tutors.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
            {companies.length > 0 && (
              <select value={companyFilter} onChange={e => setCompanyFilter(e.target.value)} aria-label="Company" className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700">
                <option value="all">All companies</option>
                <option value="none">No company</option>
                {companies.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            )}
            <span className="text-sm text-slate-500">{shown.length} of {groups.length}</span>
          </div>
          <div className="divide-y divide-slate-100 overflow-hidden rounded-3xl bg-white ring-1 ring-slate-200/80 shadow-sm">
            {shown.length === 0 && <p className="px-5 py-4 text-sm text-slate-500">Nothing matches.</p>}
            {shown.map(g => open === g.id
              ? <GroupCard key={g.id} group={g} tutors={tutors} companies={companies} onClose={() => setOpen(null)} />
              : (
                <button key={g.id} type="button" onClick={() => setOpen(g.id)} className="flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-slate-50">
                  <Users className="w-4 h-4 shrink-0 text-violet-500" />
                  <span className="min-w-0 flex-1 truncate font-medium text-slate-800">{g.name}</span>
                  {g.companyId && <span className="hidden items-center gap-1 rounded-full bg-violet-50 px-2 py-0.5 text-xs font-medium text-violet-700 md:inline-flex"><Building2 className="w-3 h-3" />{companies.find(c => c.id === g.companyId)?.name ?? 'Company'}</span>}
                  <span className="hidden text-sm text-slate-500 sm:block">{tutors.find(t => t.id === g.tutorId)?.name ?? 'No teacher'}</span>
                  <span className="w-24 text-right text-xs text-slate-400">{g.members.length} {g.members.length === 1 ? 'student' : 'students'}</span>
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                </button>
              ))}
          </div>
        </>
      )}
    </section>
  )
}

function GroupCard({ group, tutors, companies, onClose }: { group: StudentGroup; tutors: Tutor[]; companies: Company[]; onClose: () => void }) {
  const router = useRouter()
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(group.name)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<GroupMember[]>([])
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [, startTransition] = useTransition()
  const memberIds = new Set(group.members.map(m => m.id))

  useEffect(() => {
    const q = query.trim()
    if (q.length < 2) { setResults([]); return }
    const t = window.setTimeout(async () => {
      const res = await searchStudents(q)
      if (res.ok) setResults(res.students)
    }, 250)
    return () => window.clearTimeout(t)
  }, [query])

  function run(key: string, fn: () => Promise<{ ok: boolean; error?: string }>, after?: () => void) {
    setBusy(key)
    setError('')
    startTransition(async () => {
      const res = await fn()
      setBusy(null)
      if (!res.ok) { setError(res.error ?? 'Something went wrong.'); return }
      after?.()
      router.refresh()
    })
  }

  return (
    <div className="bg-violet-50/40 p-5 space-y-3">
      <div className="flex items-center gap-2">
        <Users className="w-4 h-4 text-violet-500 shrink-0" />
        {editing ? (
          <form
            className="flex-1 flex gap-2"
            onSubmit={e => { e.preventDefault(); run('rename', () => renameStudentGroup(group.id, name), () => setEditing(false)) }}
          >
            <input
              value={name}
              onChange={e => setName(e.target.value)}
              maxLength={80}
              autoFocus
              className="flex-1 px-2 py-1 text-sm rounded-lg border border-slate-200 focus:outline-none focus:border-violet-400"
            />
            <button type="submit" className="text-sm font-semibold text-violet-600 hover:underline">Save</button>
            <button type="button" onClick={() => { setEditing(false); setName(group.name) }} className="text-sm text-slate-400">Cancel</button>
          </form>
        ) : (
          <>
            <h3 className="flex-1 font-semibold text-slate-800 truncate">
              {group.name}
              <span className="ml-2 text-xs font-normal text-slate-400">
                {group.members.length} {group.members.length === 1 ? 'student' : 'students'}
              </span>
            </h3>
            <TutorSelect
              tutors={tutors}
              value={group.tutorId ?? ''}
              onChange={v => run('tutor', () => setGroupTutor(group.id, v || null))}
            />
            <button onClick={() => setEditing(true)} className="p-1.5 text-slate-400 hover:text-violet-600" title="Rename">
              <Pencil className="w-4 h-4" />
            </button>
            <button
              onClick={() => { if (window.confirm(`Delete the group "${group.name}"? The students stay; only the group goes, and its tutor no longer sees them as a group.`)) run('delete', () => deleteStudentGroup(group.id)) }}
              className="p-1.5 text-slate-400 hover:text-red-600"
              title="Delete group"
            >
              {busy === 'delete' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
            </button>
            <button onClick={onClose} className="p-1.5 text-slate-400 hover:text-slate-700" title="Close"><ChevronDown className="w-4 h-4 rotate-180" /></button>
          </>
        )}
      </div>
      {companies.length > 0 && group.companyId !== undefined && (
        <label className="flex items-center gap-2 text-sm text-slate-600">
          <Building2 className="w-4 h-4 text-slate-400" />
          <select value={group.companyId ?? ''} onChange={e => run('company', () => setGroupCompany(group.id, e.target.value || null))} aria-label="Company" className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700">
            <option value="">No company (open group)</option>
            {companies.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
      )}
      {group.callLink !== undefined && <CallLinkField kind="group" id={group.id} initial={group.callLink ?? null} compact />}

      {group.members.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {group.members.map(m => (
            <li key={m.id} className="flex items-center gap-1.5 pl-3 pr-1.5 py-1 rounded-full bg-slate-100 text-sm text-slate-700">
              <span title={m.email ?? undefined}>{m.name}</span>
              <button
                onClick={() => run(m.id, () => setGroupMember(group.id, m.id, false))}
                className="p-0.5 rounded-full text-slate-400 hover:text-red-600 hover:bg-white"
                title="Remove from the group"
              >
                {busy === m.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <X className="w-3.5 h-3.5" />}
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Add a student: type a name or email"
          className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:border-violet-400"
        />
      </div>
      {results.length > 0 && (
        <ul className="space-y-1">
          {results.map(s => (
            <li key={s.id} className="flex items-center gap-3 px-3 py-1.5 rounded-lg hover:bg-slate-50">
              <div className="flex-1 min-w-0">
                <p className="text-sm text-slate-700 truncate">{s.name}</p>
                {s.email && <p className="text-xs text-slate-400 truncate">{s.email}</p>}
              </div>
              {memberIds.has(s.id) ? (
                <span className="text-xs text-emerald-600 font-semibold">In the group</span>
              ) : (
                <button
                  onClick={() => run(s.id, () => setGroupMember(group.id, s.id, true))}
                  className="text-xs font-semibold px-3 py-1 rounded-lg bg-violet-600 text-white hover:bg-violet-700"
                >
                  {busy === s.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Add'}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {query.trim().length >= 2 && results.length === 0 && <p className="text-xs text-slate-400 px-1">No students found.</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  )
}

function TutorSelect({ tutors, value, onChange }: { tutors: Tutor[]; value: string; onChange: (v: string) => void }) {
  return (
    <select
      value={value}
      onChange={e => onChange(e.target.value)}
      className="px-3 py-2 text-sm rounded-xl border border-slate-200 bg-white text-slate-700 focus:outline-none focus:border-violet-400 max-w-56"
      aria-label="Tutor"
    >
      <option value="">No tutor yet</option>
      {tutors.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
    </select>
  )
}
