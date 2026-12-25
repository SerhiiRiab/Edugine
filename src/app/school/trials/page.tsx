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
        <h1 className="text-3xl font-black tracking-tight text-slate-900">Trial lessons</h1>
        <p className="text-sm text-slate-500 mt-1">Requests from the map test and the results sent after the trial. A request with a time and a teacher appears in the Schedule.</p>
      </div>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-800">
          Trial lesson requests
          {newTrials > 0 && <span className="ml-2 align-middle text-xs font-semibold px-2 py-0.5 rounded-full bg-violet-600 text-white">{newTrials} new</span>}
        </h2>
        {trials === null ? (
          <p className="text-sm text-slate-500">Not available yet: apply migrations 091_trial_requests.sql and 093_trial_tutor.sql in Supabase.</p>
        ) : (
          <TrialRequestsTable rows={trials} clusterNames={clusterNames} staff={staff} />
        )}
      </section>

      {results !== null && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-slate-800">
            Trial lesson results
            {waiting > 0 && <span className="ml-2 align-middle text-xs font-semibold px-2 py-0.5 rounded-full bg-rose-600 text-white">{waiting} waiting</span>}
          </h2>
          <p className="text-sm text-slate-500">Who opened their result and what they pressed: «Wants a call» — call them; «Wants to enroll» — arrange the schedule. Then mark it handled.</p>
          <TrialResultsTable rows={results} />
        </section>
      )}

    </div>
  )
}
