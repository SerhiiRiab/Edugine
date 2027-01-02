import { requireRole } from '@/lib/auth/current-profile'
import { canUseSchoolCabinet } from '@/lib/auth/roles'
import { loadReport } from '@/lib/map/report'
import { ClusterTable, ItemTable } from './report-tables'
import { ukCount, UK } from '@/lib/ui/plural-uk'

export const dynamic = 'force-dynamic'

export default async function SchoolReportPage() {
  await requireRole(canUseSchoolCabinet)
  const report = await loadReport()

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-800">Звіт карти знань</h1>
          <p className="text-sm text-slate-500 mt-1 max-w-3xl">
            Де розширювати банк завдань: висока частка « <b>попередньо</b> » означає, що одне завдання вирішує надто часто; <b>суперечності</b> вказують на завдання, що вводить в оману; <b>перевірити</b> — введені відповіді, позначені неправильними, які можуть бути правильними варіантами.
          </p>
        </div>
      </div>

      {!report ? (
        <p className="text-sm text-slate-500">Недоступно: запустіть міграцію 089_competency_map.sql у Supabase.</p>
      ) : (
        <>
          <p className="text-sm text-slate-600">{ukCount(report.students, UK.student)} з картою.</p>
          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-slate-800">За темами</h2>
            <ClusterTable rows={report.clusters} />
          </section>
          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-slate-800">За завданнями</h2>
            <ItemTable rows={report.items} />
          </section>
        </>
      )}
    </div>
  )
}
