'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Building2, Pencil, Plus, Search, Trash2, Users } from 'lucide-react'
import { createCompany, deleteCompany, updateCompany } from '@/lib/actions/companies'
import type { CompanyInput } from '@/lib/school/companies-core'
import { ukCount, UK } from '@/lib/ui/plural-uk'

export interface CompanyView { id: string; name: string; contactName: string | null; contactEmail: string | null; note: string | null; groups: number; individual: number; students: number }

// Corporate clients (149): add / edit / delete companies, open their
// students. Built for many companies: search, compact rows, edit in place.
export function CompaniesManager({ companies }: { companies: CompanyView[] }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<string | null>(null)

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, done?: () => void) => start(async () => {
    setError(null)
    const r = await fn()
    if (!r.ok) setError(r.error ?? 'Не вдалося зберегти.')
    else { done?.(); router.refresh() }
  })

  const shown = companies.filter(c => !q.trim() || `${c.name} ${c.contactName ?? ''} ${c.contactEmail ?? ''}`.toLowerCase().includes(q.trim().toLowerCase()))

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <label className="relative flex-1 min-w-56">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Пошук компаній" className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand-300" />
        </label>
        <button type="button" onClick={() => { setAdding(a => !a); setEditing(null) }} className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-brand-700">
          <Plus className="w-4 h-4" />Додати компанію
        </button>
      </div>
      {error && <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
      {adding && <CompanyForm pending={pending} onCancel={() => setAdding(false)} onSave={v => run(() => createCompany(v), () => setAdding(false))} />}

      {companies.length === 0 ? (
        <div className="rounded-3xl bg-white p-8 text-center ring-1 ring-slate-200/80">
          <Building2 className="mx-auto h-8 w-8 text-slate-300" />
          <p className="mt-2 text-sm text-slate-500">Компаній ще немає. Додайте компанію, потім відкрийте її, щоб додати групи й індивідуалів.</p>
        </div>
      ) : (
        <div className="divide-y divide-slate-100 overflow-hidden rounded-3xl bg-white ring-1 ring-slate-200/80 shadow-sm">
          {shown.length === 0 && <p className="px-5 py-4 text-sm text-slate-500">Нічого не знайдено.</p>}
          {shown.map(c => editing === c.id ? (
            <div key={c.id} className="p-4">
              <CompanyForm initial={c} pending={pending} onCancel={() => setEditing(null)} onSave={v => run(() => updateCompany(c.id, v), () => setEditing(null))} />
            </div>
          ) : (
            <div key={c.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-brand-100 text-sm font-bold text-brand-700">{c.name.slice(0, 1).toUpperCase()}</span>
              <Link href={`/school/companies/${c.id}`} className="group min-w-0 flex-1">
                <span className="block truncate font-semibold text-slate-800 group-hover:text-brand-700">{c.name}</span>
                <span className="block truncate text-xs text-slate-500">{[c.contactName, c.contactEmail].filter(Boolean).join(' · ') || 'Немає контакту'}{c.note ? ` · ${c.note}` : ''}</span>
              </Link>
              <Link href={`/school/companies/${c.id}`} className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-brand-100 hover:text-brand-800">
                <Users className="w-3.5 h-3.5" />{ukCount(c.groups, UK.group)} · індивідуалів: {c.individual} · {ukCount(c.students, UK.student)}
              </Link>
              <button type="button" aria-label="Редагувати" onClick={() => { setEditing(c.id); setAdding(false) }} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"><Pencil className="w-4 h-4" /></button>
              <button type="button" aria-label="Видалити" disabled={pending} onClick={() => { if (window.confirm(`Видалити ${c.name}? Її студенти лишаться, без компанії.`)) run(() => deleteCompany(c.id)) }} className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"><Trash2 className="w-4 h-4" /></button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function CompanyForm({ initial, pending, onSave, onCancel }: { initial?: CompanyView; pending: boolean; onSave: (v: CompanyInput) => void; onCancel: () => void }) {
  const [v, setV] = useState<CompanyInput>({ name: initial?.name ?? '', contactName: initial?.contactName ?? '', contactEmail: initial?.contactEmail ?? '', note: initial?.note ?? '' })
  const field = 'w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-300'
  return (
    <form onSubmit={e => { e.preventDefault(); onSave(v) }} className="grid gap-3 rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200 sm:grid-cols-2">
      <input autoFocus required value={v.name} onChange={e => setV({ ...v, name: e.target.value })} placeholder="Назва компанії" className={field} />
      <input value={v.contactName ?? ''} onChange={e => setV({ ...v, contactName: e.target.value })} placeholder="Контактна особа (необов’язково)" className={field} />
      <input type="email" value={v.contactEmail ?? ''} onChange={e => setV({ ...v, contactEmail: e.target.value })} placeholder="Email контакту (необов’язково)" className={field} />
      <input value={v.note ?? ''} onChange={e => setV({ ...v, note: e.target.value })} placeholder="Примітка (необов’язково)" className={field} />
      <div className="flex gap-2 sm:col-span-2">
        <button type="submit" disabled={pending} className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">{initial ? 'Зберегти' : 'Додати'}</button>
        <button type="button" onClick={onCancel} className="rounded-xl px-3 py-2 text-sm text-slate-600 hover:bg-slate-100">Скасувати</button>
      </div>
    </form>
  )
}
