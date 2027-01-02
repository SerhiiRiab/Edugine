import { createAdminClient } from '@/lib/supabase/admin'
import { requireRole } from '@/lib/auth/current-profile'
import { canUseHrCabinet } from '@/lib/auth/roles'
import { loadCompany } from '@/lib/school/companies'
import { loadCompanyReport } from '@/lib/hr/report'
import { readPeriod } from '@/lib/hr/report-core'
import { HrReport } from '@/components/hr/hr-report'

export const dynamic = 'force-dynamic'

// The HR's report on their own company (stage 16): the company comes from
// their profile (profiles.company_id, set by the school), never the URL.
export default async function HrHomePage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const me = await requireRole(canUseHrCabinet)
  const period = readPeriod((await searchParams).days)
  const { data } = await createAdminClient().from('profiles').select('company_id').eq('id', me.user.id).maybeSingle()
  const company = data?.company_id ? await loadCompany(data.company_id as string) : null
  if (!company) {
    return <p className="rounded-2xl bg-white p-6 text-sm text-slate-600 ring-1 ring-slate-200/80">Ваш акаунт ще не прив’язаний до компанії. Напишіть координатору EnGlobal.</p>
  }
  const rows = await loadCompanyReport(company.id, period)
  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-medium text-brand-700">Звіт для HR</p>
        <h1 className="text-3xl font-bold text-slate-900">{company.name}</h1>
        <p className="mt-1 text-sm text-slate-500">Як навчаються ваші співробітники: відвідування, домашнє, рівень і нові вміння.</p>
      </div>
      <HrReport rows={rows} period={period} basePath="/hr" />
    </div>
  )
}
