'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { setStudentCompany } from '@/lib/actions/companies'

// The company a student works at (149), on /school/students/<id>.
export function StudentCompany({ studentId, companyId, companies }: { studentId: string; companyId: string | null; companies: { id: string; name: string }[] }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [error, setError] = useState<string | null>(null)
  return (
    <div className="flex flex-wrap items-center gap-3">
      <label className="flex items-center gap-2 text-slate-700">
        <span className="w-24 shrink-0">Компанія</span>
        <select value={companyId ?? ''} disabled={pending} onChange={e => start(async () => {
          setError(null)
          const r = await setStudentCompany(studentId, e.target.value || null)
          if (!r.ok) setError(r.error)
          else router.refresh()
        })} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5">
          <option value="">— Приватний клієнт —</option>
          {companies.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </label>
      {companies.length === 0 && <Link href="/school/companies" className="text-xs text-brand-700 hover:underline">Спершу додайте компанію</Link>}
      {error && <span className="text-xs text-rose-600">{error}</span>}
    </div>
  )
}
