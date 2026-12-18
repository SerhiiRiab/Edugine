'use client'

import { useState, useTransition } from 'react'
import { X } from 'lucide-react'
import { shareProgram, unshareProgram } from '@/lib/actions/program-shares'

interface Tutor { id: string; name: string }
interface Program { id: string; title: string; ownerName: string; lessonCount: number; sharedWith: Tutor[] }

// /school/programs: each school program with the Englobal tutors it's shared
// with (read-only for them, 114). Staff-facing → English.
export function ProgramSharesManager({ programs, tutors }: { programs: Program[]; tutors: Tutor[] }) {
  if (programs.length === 0) {
    return <p className="text-sm text-slate-500">No school programs yet. Create one in Lessons → My Programs.</p>
  }
  return (
    <div className="space-y-3">
      {tutors.length === 0 && (
        <p className="text-sm text-amber-700 bg-amber-50 px-3 py-2 rounded-lg">
          No Englobal tutors yet: an admin marks them in Users on the School page.
        </p>
      )}
      {programs.map(p => <ProgramRow key={p.id} program={p} tutors={tutors} />)}
    </div>
  )
}

function ProgramRow({ program, tutors }: { program: Program; tutors: Tutor[] }) {
  const [shared, setShared] = useState<Tutor[]>(program.sharedWith)
  const [pick, setPick] = useState('')
  const [error, setError] = useState('')
  const [pending, startTransition] = useTransition()
  const available = tutors.filter(t => !shared.some(s => s.id === t.id))

  function add() {
    const tutor = tutors.find(t => t.id === pick)
    if (!tutor) return
    setError('')
    startTransition(async () => {
      const res = await shareProgram(program.id, tutor.id)
      if (res.ok) { setShared(s => [...s, tutor].sort((a, b) => a.name.localeCompare(b.name))); setPick('') }
      else setError(res.error)
    })
  }

  function remove(tutor: Tutor) {
    setError('')
    startTransition(async () => {
      const res = await unshareProgram(program.id, tutor.id)
      if (res.ok) setShared(s => s.filter(x => x.id !== tutor.id))
      else setError(res.error)
    })
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 px-4 py-3 space-y-2">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="font-semibold text-slate-800">{program.title}</span>
        <span className="text-xs text-slate-400">
          {program.lessonCount} {program.lessonCount === 1 ? 'lesson' : 'lessons'} · by {program.ownerName}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {shared.length === 0 && <span className="text-sm text-slate-400">Not shared yet</span>}
        {shared.map(t => (
          <span key={t.id} className="inline-flex items-center gap-1 pl-2.5 pr-1 py-0.5 rounded-full bg-violet-50 text-violet-700 text-sm">
            {t.name}
            <button
              type="button"
              onClick={() => remove(t)}
              disabled={pending}
              className="p-0.5 rounded-full hover:bg-violet-100 disabled:opacity-50"
              aria-label={`Stop sharing with ${t.name}`}
              title="Stop sharing"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </span>
        ))}
        {available.length > 0 && (
          <span className="inline-flex items-center gap-2 ml-auto">
            <select
              value={pick}
              onChange={e => setPick(e.target.value)}
              className="px-2.5 py-1.5 text-sm rounded-lg border border-slate-200 bg-white text-slate-700 max-w-56"
              aria-label="Englobal tutor"
            >
              <option value="">Share with…</option>
              {available.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
            <button
              type="button"
              onClick={add}
              disabled={!pick || pending}
              className="px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold disabled:opacity-50"
            >
              Share
            </button>
          </span>
        )}
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  )
}
