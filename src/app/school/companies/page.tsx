import { redirect } from 'next/navigation'
import { getCurrentProfile } from '@/lib/auth/current-profile'
import { canManageStudentGroups } from '@/lib/auth/roles'
import { loadCompanies } from '@/lib/school/companies'
import { CompaniesManager } from '@/components/school/companies-manager'

export const dynamic = 'force-dynamic'

// Corporate clients (149, owner 2026-12-25). Reports per company come later.
export default async function SchoolCompaniesPage() {
  const me = await getCurrentProfile()
  if (!me || !canManageStudentGroups(me.role)) redirect('/school')
  const companies = await loadCompanies()
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-black tracking-tight text-slate-900">Companies</h1>
        <p className="text-sm text-slate-500 mt-1">Corporate clients. Set a student&apos;s company on their page; filter the Students list by company.</p>
      </div>
      {companies === null ? (
        <p className="rounded-2xl bg-white p-6 text-sm text-slate-500 ring-1 ring-slate-200">Available once migration 149 has been run.</p>
      ) : (
        <CompaniesManager companies={companies} />
      )}
    </div>
  )
}
