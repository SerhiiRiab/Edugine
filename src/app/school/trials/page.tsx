import { requireRole } from '@/lib/auth/current-profile'
import { createAdminClient } from '@/lib/supabase/admin'
import { canUseSchoolCabinet } from '@/lib/auth/roles'
import { TrialRequestsTable } from '../trial-requests-table'
import { TrialResultsTable } from '../trial-results-table'
import { loadSchoolResults } from '@/lib/trial/result-server'
import { loadTrialRequests } from '@/lib/trial/server'
import { staffList } from '@/lib/tutor/access'

export const dynamic = 'force-dynamic'

// Trial lessons (moved here from the school home in the 2026-12-25 redesign):
// requests (pick the tutor and time — a scheduled one shows in the Schedule)
// and results the students answered.
export default async function SchoolTrialsPage() {
  await requireRole(canUseSchoolCabinet)
  const admin = createAdminClient()
  const [trials, { data: clusterRows }, results] = await Promise.all([
    loadTrialRequests(),
    admin.from('map_clusters').select('code, name'),
    loadSchoolResults(),
  ])
  const waiting = (results ?? []).filter(r => r.stage === 'call' || r.stage === 'enroll').length
  const staff = await staffList((trials ?? []).map(t => t.tutorId))
  const clusterNames = Object.fromEntries((clusterRows ?? []).map(c => [c.code, c.name]))
  const newTrials = (trials ?? []).filter(t => t.status === 'new').length

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Пробні уроки</h1>
        <p className="text-sm text-slate-500 mt-1">Заявки з тесту карти й результати, надіслані після пробного. Заявка з часом і викладачем з’являється в розкладі.</p>
      </div>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-800">
          Заявки на пробний урок
          {newTrials > 0 && <span className="ml-2 align-middle text-xs font-semibold px-2 py-0.5 rounded-full bg-brand-600 text-white">{newTrials} нових</span>}
        </h2>
        {trials === null ? (
          <p className="text-sm text-slate-500">Поки недоступно: запустіть міграції 091_trial_requests.sql і 093_trial_tutor.sql у Supabase.</p>
        ) : (
          <TrialRequestsTable rows={trials} clusterNames={clusterNames} staff={staff} />
        )}
      </section>

      {results !== null && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-slate-800">
            Результати пробних уроків
            {waiting > 0 && <span className="ml-2 align-middle text-xs font-semibold px-2 py-0.5 rounded-full bg-rose-600 text-white">{waiting} чекають</span>}
          </h2>
          <p className="text-sm text-slate-500">Хто відкрив результат і що натиснув: «Хоче дзвінок» — зателефонуйте; «Хоче записатися» — складіть розклад. Потім позначте опрацьованим.</p>
          <TrialResultsTable rows={results} />
        </section>
      )}

    </div>
  )
}
