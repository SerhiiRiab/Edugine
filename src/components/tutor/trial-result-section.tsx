import { createAdminClient } from '@/lib/supabase/admin'
import type { StudentMap } from '@/lib/map/student-map'
import { latestResultRow, loadPackages, loadSchoolProgramOptions } from '@/lib/trial/result-server'
import { RESULT_STAGE_LABELS, resultStage, suggestLevel } from '@/lib/trial/result-core'
import { TrialResultForm } from './trial-result-form'

/** Server part of the trial result block (staff student pages). Hidden before 135. */
export async function TrialResultSection({ studentId, map }: { studentId: string; map: StudentMap | null }) {
  const [last, packages, programs, { data: clusters }] = await Promise.all([
    latestResultRow(studentId),
    loadPackages(true),
    loadSchoolProgramOptions(),
    createAdminClient().from('map_clusters').select('code, name, position').order('position'),
  ])
  if (last === undefined || packages === null) return null
  return (
    <TrialResultForm
      studentId={studentId}
      suggestedLevel={map ? suggestLevel(map.clusters.flatMap(c => c.nodes)) : null}
      suggestedGaps={map ? map.steps.map(s => s.code) : []}
      clusters={(clusters ?? []).map(c => ({ code: c.code as string, name: c.name as string }))}
      programs={programs}
      packages={packages.map(p => ({ id: p.id, name: p.name, price: p.price }))}
      last={last ? { sentAt: last.sent_at, stage: RESULT_STAGE_LABELS[resultStage(last)], views: last.views } : null}
    />
  )
}
