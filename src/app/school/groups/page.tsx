import { redirect } from 'next/navigation'
import { getCurrentProfile } from '@/lib/auth/current-profile'
import { canManageStudentGroups } from '@/lib/auth/roles'
import { createAdminClient } from '@/lib/supabase/admin'
import { loadAllGroups, studentNames } from '@/lib/student-groups/server'
import { staffList } from '@/lib/tutor/access'
import { StudentGroupsManager } from '@/components/school/student-groups-manager'
import { IndividualsList, type IndividualRow } from '@/components/school/individuals-list'
import { companyOptions } from '@/lib/school/companies'
import { isOneOff } from '@/lib/schedule/core'

export const dynamic = 'force-dynamic'

// «Groups & individuals» (stage 15б): everyone who learns — groups (with a
// company or without) and students learning one to one. A row opens the
// card with all its management. Groups: 109; individuals = students with
// their own schedule slots (146) or a rate / price (162).
export default async function SchoolGroupsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const me = await getCurrentProfile()
  if (!me || !canManageStudentGroups(me.role)) redirect('/school')
  const admin = createAdminClient()
  const [groups, companies, { q }, { data: slots }, { data: rates }] = await Promise.all([
    loadAllGroups(), companyOptions(), searchParams,
    admin.from('schedule_slots').select('student_id, tutor_id, starts_on, ends_on').not('student_id', 'is', null).limit(5000),
    admin.from('lesson_rates').select('student_id').not('student_id', 'is', null).limit(5000),
  ])
  const ids = [...new Set([...(slots ?? []).map(s => s.student_id as string), ...(rates ?? []).map(r => r.student_id as string)])]
  const { data: profs } = ids.length ? await admin.from('profiles').select('id, tutor_id, company_id, student_status').in('id', ids) : { data: [] }
  const prof = new Map((profs ?? []).map(p => [p.id as string, p]))
  const tutors = await staffList([...groups.map(g => g.tutorId), ...(slots ?? []).map(s => s.tutor_id as string | null)])
  const people = await studentNames([...ids, ...(profs ?? []).map(p => p.tutor_id as string | null).filter((x): x is string => !!x)])
  const individuals: IndividualRow[] = ids
    .filter(id => prof.get(id)?.student_status !== 'left')
    .map(id => {
      const own = (slots ?? []).filter(s => s.student_id === id)
      const tutorId = (prof.get(id)?.tutor_id as string | null) ?? (own[0]?.tutor_id as string | null) ?? null
      return {
        id,
        name: people.get(id)?.name ?? 'Student',
        tutor: tutorId ? (people.get(tutorId)?.name ?? tutors.find(t => t.id === tutorId)?.name ?? null) : null,
        company: companies.find(c => c.id === prof.get(id)?.company_id)?.name ?? null,
        lessons: own.filter(s => !isOneOff({ startsOn: s.starts_on as string | null, endsOn: s.ends_on as string | null })).length,
      }
    })
    .sort((a, b) => a.name.localeCompare(b.name))
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Groups &amp; individuals</h1>
        <p className="text-sm text-slate-500 mt-1">Everyone who learns. Open a group or a student to manage it: members, company, teacher, course, schedule, rate and price.</p>
      </div>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-800">Groups <span className="text-sm font-normal text-slate-400">{groups.length}</span></h2>
        <StudentGroupsManager groups={groups} tutors={tutors} companies={companies} initialQuery={q ?? ''} />
      </section>
      <IndividualsList rows={individuals} />
    </div>
  )
}
