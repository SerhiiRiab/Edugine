'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Building2, ChevronRight, Plus, Search, User } from 'lucide-react'
import { searchStudents } from '@/lib/actions/student-groups'
import type { GroupMember } from '@/lib/student-groups/server'

// Individuals on «Groups & individuals» (stage 15б): students learning one
// to one — their own schedule or a rate / price set. «+ Individual lessons»
// finds a student and opens their card, where the schedule is added.

export interface IndividualRow { id: string; name: string; tutor: string | null; company: string | null; lessons: number }

export function IndividualsList({ rows }: { rows: IndividualRow[] }) {
  const router = useRouter()
  const [q, setQ] = useState('')
  const [adding, setAdding] = useState(false)
  const [find, setFind] = useState('')
  const [found, setFound] = useState<GroupMember[]>([])
  useEffect(() => {
    const t = find.trim()
    if (t.length < 2) { setFound([]); return }
    const h = window.setTimeout(async () => { const r = await searchStudents(t); if (r.ok) setFound(r.students) }, 250)
    return () => window.clearTimeout(h)
  }, [find])
  const needle = q.trim().toLowerCase()
  const shown = rows.filter(r => !needle || `${r.name} ${r.tutor ?? ''} ${r.company ?? ''}`.toLowerCase().includes(needle))
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-auto text-lg font-semibold text-slate-800">Індивідуали <span className="text-sm font-normal text-slate-400">{rows.length}</span></h2>
        {rows.length > 5 && (
          <label className="relative w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Знайти студента" className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm focus:outline-none focus:border-brand-400" />
          </label>
        )}
        <button type="button" onClick={() => setAdding(a => !a)} className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"><Plus className="w-4 h-4" />Додати індивідуала</button>
      </div>
      {adding && (
        <div className="space-y-2 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
          <input autoFocus value={find} onChange={e => setFind(e.target.value)} placeholder="Ім’я або email студента" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:border-brand-400" />
          {found.map(s => (
            <button key={s.id} type="button" onClick={() => router.push(`/school/groups/student/${s.id}`)} className="flex w-full items-center gap-3 rounded-lg px-3 py-1.5 text-left hover:bg-slate-50">
              <span className="min-w-0 flex-1"><span className="block truncate text-sm text-slate-700">{s.name}</span>{s.email && <span className="block truncate text-xs text-slate-400">{s.email}</span>}</span>
              <span className="text-xs font-semibold text-brand-700">Відкрити картку →</span>
            </button>
          ))}
          {find.trim().length >= 2 && !found.length && <p className="px-1 text-xs text-slate-400">Студентів не знайдено. Спершу додайте їх у «Студентах».</p>}
        </div>
      )}
      <div className="divide-y divide-slate-100 overflow-hidden rounded-3xl bg-white ring-1 ring-slate-200/80 shadow-sm">
        {!rows.length && <p className="px-5 py-4 text-sm text-slate-500">Індивідуалів ще немає. «Додати індивідуала» відкриває картку студента: там задаєте розклад, ставку й ціну.</p>}
        {rows.length > 0 && !shown.length && <p className="px-5 py-4 text-sm text-slate-500">Нічого не знайдено.</p>}
        {shown.map(r => (
          <Link key={r.id} href={`/school/groups/student/${r.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50">
            <User className="w-4 h-4 shrink-0 text-brand-500" />
            <span className="min-w-0 flex-1 truncate font-medium text-slate-800">{r.name}</span>
            {r.company && <span className="hidden items-center gap-1 rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700 md:inline-flex"><Building2 className="w-3 h-3" />{r.company}</span>}
            <span className="hidden text-sm text-slate-500 sm:block">{r.tutor ?? 'Без викладача'}</span>
            <span className="w-24 text-right text-xs text-slate-400">{r.lessons ? `${r.lessons} на тиждень` : 'без розкладу'}</span>
            <ChevronRight className="w-4 h-4 text-slate-400" />
          </Link>
        ))}
      </div>
    </section>
  )
}
