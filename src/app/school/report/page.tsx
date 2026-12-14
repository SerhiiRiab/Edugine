import { requireRole } from '@/lib/auth/current-profile'
import { canUseSchoolCabinet } from '@/lib/auth/roles'
import { loadReport } from '@/lib/map/report'
import { ClusterTable, ItemTable } from './report-tables'

export const dynamic = 'force-dynamic'

export default async function SchoolReportPage() {
  await requireRole(canUseSchoolCabinet)
  const report = await loadReport()

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-800">Competency map report</h1>
          <p className="text-sm text-slate-500 mt-1 max-w-3xl">
            Where to grow the item bank: a high <b>provisional</b> share means one item decides too often; <b>contradictions</b> point
            at an item that misleads; <b>needs review</b> lists typed answers marked wrong that may be correct variants.
          </p>
        </div>
      </div>

      {!report ? (
        <p className="text-sm text-slate-500">Not available: apply migration 089_competency_map.sql in Supabase.</p>
      ) : (
        <>
          <p className="text-sm text-slate-600">{report.students} student{report.students === 1 ? '' : 's'} with a map.</p>
          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-slate-800">By cluster</h2>
            <ClusterTable rows={report.clusters} />
          </section>
          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-slate-800">By item</h2>
            <ItemTable rows={report.items} />
          </section>
        </>
      )}
    </div>
  )
}
