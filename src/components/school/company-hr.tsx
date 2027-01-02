'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { BarChart3, ShieldCheck } from 'lucide-react'
import { inviteCompanyHr, setHrBlocked } from '@/lib/actions/company-hr'

// The company's HR people (stage 16): invite one (name + email → an HR
// account with a Ukrainian letter), block / restore, and «View as HR».

export interface CompanyHrRow { id: string; name: string; email: string | null; blocked: boolean; signedIn: boolean }

export function CompanyHr({ companyId, rows }: { companyId: string; rows: CompanyHrRow[] }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<{ sent: boolean; message: string; moved: boolean } | null>(null)
  const field = 'min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-300'
  return (
    <section className="rounded-3xl bg-white p-5 ring-1 ring-slate-200/80 shadow-sm space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-semibold text-slate-800"><ShieldCheck className="w-4 h-4 text-brand-500" />HR <span className="text-sm font-normal text-slate-400">{rows.length}</span></h2>
        <Link href={`/school/companies/${companyId}/report`} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-sm font-medium text-brand-700 hover:bg-brand-50"><BarChart3 className="w-4 h-4" />View as HR →</Link>
      </div>
      <p className="text-xs text-slate-500">The company&apos;s HR signs in to their own cabinet with a report on its employees: attendance, homework, level, skills. No test answers, notes or vocabulary.</p>
      {error && <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
      <ul className="divide-y divide-slate-100">
        {rows.map(r => (
          <li key={r.id} className="flex flex-wrap items-center gap-3 py-2">
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium text-slate-800">{r.name}</span>
              <span className="block truncate text-xs text-slate-500">{r.email}{r.blocked ? ' · access removed' : r.signedIn ? ' · signed in' : ' · invited, not signed in yet'}</span>
            </span>
            <button type="button" disabled={pending} onClick={() => start(async () => { setError(null); const x = await setHrBlocked(r.id, !r.blocked); if (!x.ok) setError(x.error); router.refresh() })}
              className={`rounded-lg px-2 py-1 text-xs font-medium ${r.blocked ? 'text-brand-700 hover:bg-brand-50' : 'text-rose-700 hover:bg-rose-50'}`}>{r.blocked ? 'Restore access' : 'Remove access'}</button>
          </li>
        ))}
        {rows.length === 0 && <li className="py-2 text-sm text-slate-400">No HR yet.</li>}
      </ul>
      <form onSubmit={e => { e.preventDefault(); start(async () => {
        setError(null); setDone(null)
        const r = await inviteCompanyHr(companyId, name, email)
        if (!r.ok) setError(r.error)
        else { setDone({ sent: r.sent, message: r.message, moved: r.moved }); setName(''); setEmail(''); router.refresh() }
      }) }} className="space-y-2 rounded-2xl bg-brand-50/60 p-3 ring-1 ring-brand-100">
        <p className="text-xs font-semibold uppercase tracking-wider text-brand-700">Invite HR</p>
        <div className="flex flex-wrap gap-2">
          <input value={name} onChange={e => setName(e.target.value)} maxLength={100} placeholder="Name" className={field} />
          <input type="email" value={email} onChange={e => setEmail(e.target.value)} maxLength={254} placeholder="hr@company.com" className={field} />
          <button type="submit" disabled={pending || name.trim().length < 2 || !email.trim()} className="rounded-xl bg-brand-600 px-3 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">{pending ? 'Inviting…' : 'Invite'}</button>
        </div>
      </form>
      {done && (
        <div className="space-y-1 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">
          <p>{done.moved ? 'This HR account now belongs to this company.' : 'HR account created.'} {done.sent ? 'The invitation letter (Ukrainian) was sent.' : 'The letter didn’t go — send this in a messenger:'}</p>
          {!done.sent && <pre className="whitespace-pre-wrap rounded-lg bg-white p-2 text-xs text-slate-700 ring-1 ring-emerald-100">{done.message}</pre>}
        </div>
      )}
    </section>
  )
}
