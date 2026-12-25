'use client'

import { useState, useTransition } from 'react'
import { Users, X } from 'lucide-react'
import { shareProgram, unshareProgram } from '@/lib/actions/program-shares'

interface Tutor { id: string; name: string }

// On the program's page, coordinators / admins only (owner, 2026-12-25): the
// Englobal teachers who see this program (read-only for them, 114).
export function ProgramTeachers({ programId, initial, tutors }: { programId: string; initial: Tutor[]; tutors: Tutor[] }) {
  const [shared, setShared] = useState<Tutor[]>(initial)
  const [pick, setPick] = useState('')
  const [error, setError] = useState('')
  const [pending, startTransition] = useTransition()
  const available = tutors.filter(t => !shared.some(s => s.id === t.id))

  function add() {
    const tutor = tutors.find(t => t.id === pick)
    if (!tutor) return
    setError('')
    startTransition(async () => {
      const res = await shareProgram(programId, tutor.id)
      if (res.ok) { setShared(s => [...s, tutor].sort((a, b) => a.name.localeCompare(b.name))); setPick('') }
      else setError(res.error)
    })
  }

  function remove(tutor: Tutor) {
    setError('')
    startTransition(async () => {
      const res = await unshareProgram(programId, tutor.id)
      if (res.ok) setShared(s => s.filter(x => x.id !== tutor.id))
      else setError(res.error)
    })
  }

  return (
    <section className="rounded-2xl bg-white border border-slate-200 px-4 py-3 space-y-2">
      <div className="flex items-center gap-2">
        <Users className="w-4 h-4 text-violet-600" />
        <h2 className="text-sm font-semibold text-slate-800">Teachers</h2>
        <span className="text-xs text-slate-400">see it in My Programs and can run its lessons, but can&apos;t edit it</span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {shared.length === 0 && <span className="text-sm text-slate-400">Not shared with anyone yet</span>}
        {shared.map(t => (
          <span key={t.id} className="inline-flex items-center gap-1 pl-2.5 pr-1 py-0.5 rounded-full bg-violet-50 text-violet-700 text-sm">
            {t.name}
            <button type="button" onClick={() => remove(t)} disabled={pending} title="Stop sharing" aria-label={`Stop sharing with ${t.name}`}
              className="p-0.5 rounded-full hover:bg-violet-100 disabled:opacity-50"><X className="w-3.5 h-3.5" /></button>
          </span>
        ))}
        {available.length > 0 ? (
          <span className="inline-flex items-center gap-2 ml-auto">
            <select value={pick} onChange={e => setPick(e.target.value)} aria-label="Englobal teacher"
              className="px-2.5 py-1.5 text-sm rounded-lg border border-slate-200 bg-white text-slate-700 max-w-56">
              <option value="">Add a teacher…</option>
              {available.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
            <button type="button" onClick={add} disabled={!pick || pending}
              className="px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold disabled:opacity-50">Add</button>
          </span>
        ) : tutors.length === 0 && (
          <span className="text-xs text-amber-700">No Englobal teachers yet: an admin marks them in Users.</span>
        )}
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </section>
  )
}
