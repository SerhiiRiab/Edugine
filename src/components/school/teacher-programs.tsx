'use client'

import Link from 'next/link'
import { useMemo, useState, useTransition } from 'react'
import { Search, X } from 'lucide-react'
import { shareProgram, unshareProgram } from '@/lib/actions/program-shares'

interface Program { id: string; title: string }
interface Teacher { id: string; name: string; email: string; programIds: string[] }

const norm = (s: string) => s.toLowerCase().trim()

// /school/programs: every Englobal teacher with the programs (mine) they
// have; search by name / email, filter, add / remove a program per teacher.
export function TeacherPrograms({ teachers, programs }: { teachers: Teacher[]; programs: Program[] }) {
  const [q, setQ] = useState('')
  const [show, setShow] = useState<'all' | 'with' | 'without'>('all')
  const [has, setHas] = useState<Record<string, string[]>>(() => Object.fromEntries(teachers.map(t => [t.id, t.programIds])))
  const title = useMemo(() => new Map(programs.map(p => [p.id, p.title])), [programs])

  if (programs.length === 0) {
    return <p className="text-sm text-slate-500">You have no programs yet. Create one in <Link href="/tutor/programs" className="text-violet-700 hover:underline">Programs</Link>.</p>
  }
  if (teachers.length === 0) {
    return <p className="text-sm text-amber-700 bg-amber-50 px-3 py-2 rounded-lg">No Englobal teachers yet: an admin adds them on Teachers or marks them in Users.</p>
  }

  const term = norm(q)
  const list = teachers.filter(t => {
    if (term && !norm(t.name).includes(term) && !norm(t.email).includes(term)) return false
    const n = has[t.id]?.length ?? 0
    return show === 'all' || (show === 'with' ? n > 0 : n === 0)
  })

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <label className="relative flex-1 min-w-56">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search teachers by name or email"
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm" />
        </label>
        <select value={show} onChange={e => setShow(e.target.value as typeof show)} aria-label="Show"
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700">
          <option value="all">All teachers</option>
          <option value="with">With programs</option>
          <option value="without">Without programs</option>
        </select>
      </div>
      <p className="text-xs text-slate-400">{list.length} of {teachers.length} teachers</p>
      <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
        {list.map(t => (
          <TeacherRow key={t.id} teacher={t} programs={programs} title={title} ids={has[t.id] ?? []}
            onChange={ids => setHas(h => ({ ...h, [t.id]: ids }))} />
        ))}
        {list.length === 0 && <p className="px-4 py-6 text-center text-sm text-slate-400">No teachers match.</p>}
      </div>
    </div>
  )
}

function TeacherRow({ teacher, programs, title, ids, onChange }: {
  teacher: Teacher; programs: Program[]; title: Map<string, string>; ids: string[]; onChange: (ids: string[]) => void
}) {
  const [pick, setPick] = useState('')
  const [error, setError] = useState('')
  const [pending, start] = useTransition()
  const available = programs.filter(p => !ids.includes(p.id))

  const add = () => {
    if (!pick) return
    setError('')
    start(async () => {
      const res = await shareProgram(pick, teacher.id)
      if (res.ok) { onChange([...ids, pick]); setPick('') } else setError(res.error)
    })
  }
  const remove = (id: string) => {
    setError('')
    start(async () => {
      const res = await unshareProgram(id, teacher.id)
      if (res.ok) onChange(ids.filter(x => x !== id)); else setError(res.error)
    })
  }

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
      <div className="min-w-48 flex-1">
        <p className="text-sm font-semibold text-slate-800">{teacher.name}</p>
        {teacher.email && <p className="text-xs text-slate-500">{teacher.email}</p>}
      </div>
      <div className="flex flex-[2] flex-wrap items-center gap-1.5">
        {ids.length === 0 && <span className="text-sm text-slate-400">No programs</span>}
        {ids.map(id => (
          <span key={id} className="inline-flex items-center gap-1 rounded-full bg-violet-50 py-0.5 pl-2.5 pr-1 text-sm text-violet-700">
            {title.get(id) ?? 'Program'}
            <button type="button" onClick={() => remove(id)} disabled={pending} title="Take away" aria-label={`Take ${title.get(id)} away from ${teacher.name}`}
              className="rounded-full p-0.5 hover:bg-violet-100 disabled:opacity-50"><X className="w-3.5 h-3.5" /></button>
          </span>
        ))}
      </div>
      {available.length > 0 && (
        <div className="flex items-center gap-2">
          <select value={pick} onChange={e => setPick(e.target.value)} aria-label={`Program for ${teacher.name}`}
            className="max-w-56 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-700">
            <option value="">Give a program…</option>
            {available.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}
          </select>
          <button type="button" onClick={add} disabled={!pick || pending}
            className="rounded-lg bg-violet-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-violet-700 disabled:opacity-50">Give</button>
        </div>
      )}
      {error && <p className="w-full text-sm text-red-600">{error}</p>}
    </div>
  )
}
