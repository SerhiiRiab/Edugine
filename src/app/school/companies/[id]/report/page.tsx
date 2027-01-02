import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { requireRole } from '@/lib/auth/current-profile'
import { canManageStudentGroups } from '@/lib/auth/roles'
import { loadCompany } from '@/lib/school/companies'
import { loadCompanyReport } from '@/lib/hr/report'
import { readPeriod } from '@/lib/hr/report-core'
import { HrReport } from '@/components/hr/hr-report'

export const dynamic = 'force-dynamic'

// «View as HR» (stage 16): the school sees exactly the company's HR report.
export default async function CompanyReportPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ days?: string }> }) {
  await requireRole(canManageStudentGroups)
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound()
  const company = await loadCompany(id)
  if (!company) notFound()
  const period = readPeriod((await searchParams).days)
  const rows = await loadCompanyReport(id, period)
  return (
    <div className="space-y-6">
      <Link href={`/school/companies/${id}`} className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800"><ArrowLeft className="w-4 h-4" />{company.name}</Link>
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Report as the HR sees it</h1>
        <p className="text-sm text-slate-500">The company&apos;s HR sees this page, in Ukrainian, in their own cabinet.</p>
      </div>
      <HrReport rows={rows} period={period} basePath={`/school/companies/${id}/report`} />
    </div>
  )
}
