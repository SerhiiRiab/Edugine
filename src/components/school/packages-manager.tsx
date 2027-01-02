'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { deletePackage, savePackage, type PackageInput } from '@/lib/actions/trial-results'
import type { SchoolPackage } from '@/lib/trial/result-server'

// /school/packages (admins): what the trial result offers. The student sees
// the name, lessons, price and description in Ukrainian as typed here.

const input = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-300'

function PackageForm({ pkg, onDone }: { pkg?: SchoolPackage; onDone?: () => void }) {
  const router = useRouter()
  const [f, setF] = useState<PackageInput>({
    id: pkg?.id,
    name: pkg?.name ?? '',
    lessons: pkg?.lessons ? String(pkg.lessons) : '',
    price: pkg?.price ?? '',
    description: pkg?.description ?? '',
    active: pkg?.active ?? true,
  })
  const [error, setError] = useState('')
  const [pending, start] = useTransition()
  const set = (k: keyof PackageInput) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setF(prev => ({ ...prev, [k]: k === 'active' ? (e.target as HTMLInputElement).checked : e.target.value }))

  return (
    <form
      className="space-y-3"
      onSubmit={e => {
        e.preventDefault()
        start(async () => {
          setError('')
          const res = await savePackage(f)
          if (!res.ok) { setError(res.error ?? 'Не вдалося зберегти.'); return }
          if (!pkg) setF({ name: '', lessons: '', price: '', description: '', active: true })
          onDone?.()
          router.refresh()
        })
      }}
    >
      <div className="grid gap-3 sm:grid-cols-[2fr_1fr_1fr]">
        <label className="space-y-1 text-sm"><span className="text-slate-600">Назва (як бачать студенти)</span>
          <input value={f.name} onChange={set('name')} maxLength={80} required className={input} placeholder="Пакет 8 уроків" /></label>
        <label className="space-y-1 text-sm"><span className="text-slate-600">Уроки</span>
          <input value={f.lessons} onChange={set('lessons')} inputMode="numeric" className={input} placeholder="8" /></label>
        <label className="space-y-1 text-sm"><span className="text-slate-600">Ціна</span>
          <input value={f.price} onChange={set('price')} maxLength={80} className={input} placeholder="4 000 грн" /></label>
      </div>
      <label className="block space-y-1 text-sm"><span className="text-slate-600">Опис (українською, необов’язково)</span>
        <textarea value={f.description} onChange={set('description')} maxLength={500} rows={2} className={input} placeholder="2 уроки на тиждень з викладачем, домашнє між уроками" /></label>
      <div className="flex flex-wrap items-center gap-4">
        <label className="inline-flex items-center gap-2 text-sm text-slate-600">
          <input type="checkbox" checked={f.active} onChange={set('active')} className="rounded border-slate-300" /> Пропонується зараз
        </label>
        <button type="submit" disabled={pending} className="rounded-lg bg-brand-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50">
          {pending ? 'Зберігаю…' : pkg ? 'Зберегти' : 'Додати пакет'}
        </button>
        {onDone && <button type="button" onClick={onDone} className="text-sm text-slate-500 hover:underline">Скасувати</button>}
        {error && <span className="text-sm text-rose-600">{error}</span>}
      </div>
    </form>
  )
}

function PackageRow({ pkg }: { pkg: SchoolPackage }) {
  const router = useRouter()
  const [editing, setEditing] = useState(false)
  const [pending, start] = useTransition()
  if (editing) return <li className="p-4"><PackageForm pkg={pkg} onDone={() => setEditing(false)} /></li>
  return (
    <li className="p-4 flex flex-wrap items-start gap-3">
      <div className="flex-1 min-w-0">
        <p className="font-medium text-slate-800">
          {pkg.name}
          {!pkg.active && <span className="ml-2 text-xs rounded-full bg-slate-100 px-2 py-0.5 text-slate-500">не пропонується</span>}
        </p>
        <p className="text-sm text-slate-600">{[pkg.lessons ? `${pkg.lessons} уроків` : null, pkg.price].filter(Boolean).join(' · ') || '—'}</p>
        {pkg.description && <p className="text-sm text-slate-500 mt-1">{pkg.description}</p>}
      </div>
      <button type="button" onClick={() => setEditing(true)} className="text-xs font-medium text-brand-700 hover:underline">Редагувати</button>
      <button
        type="button"
        disabled={pending}
        onClick={() => { if (window.confirm(`Видалити «${pkg.name}»? У вже надісланих результатах пакета не буде.`)) start(async () => { await deletePackage(pkg.id); router.refresh() }) }}
        className="text-xs text-rose-600 hover:underline"
      >
        Видалити
      </button>
    </li>
  )
}

export function PackagesManager({ packages }: { packages: SchoolPackage[] }) {
  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="font-semibold text-slate-800 mb-3">Додати пакет</h2>
        <PackageForm />
      </div>
      {packages.length > 0 && (
        <ul className="rounded-2xl border border-slate-200 bg-white divide-y divide-slate-100">
          {packages.map(p => <PackageRow key={p.id} pkg={p} />)}
        </ul>
      )}
    </div>
  )
}
