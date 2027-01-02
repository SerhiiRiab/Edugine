import { notFound, redirect } from 'next/navigation'
import { getCurrentProfile } from '@/lib/auth/current-profile'
import { canManageStudentGroups, toRole } from '@/lib/auth/roles'
import { createAdminClient } from '@/lib/supabase/admin'
import { staffList } from '@/lib/tutor/access'
import { companyOptions, loadStudentCompany } from '@/lib/school/companies'
import { loadStudentAssignment } from '@/lib/school/assignment-server'
import { readStudentStatus } from '@/lib/school/student-status'
import { loadStudentCallLink } from '@/lib/call-links-server'
import { StudentAssignment } from '@/components/school/student-assignment'
import { StudentCompany } from '@/components/school/student-company'
import { CallLinkField } from '@/components/tutor/call-link-field'
import { TargetCardPage } from '@/components/school/target-card-page'

export const dynamic = 'force-dynamic'

// An individual's card (stage 15б): a student learning one to one — main
// teacher, status, company, call link, then course, schedule, pause, next
// lessons, rate and price. The map, homework and notes stay on the
// student's page.
export default async function IndividualCardPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await getCurrentProfile()
  if (!me || !canManageStudentGroups(me.role)) redirect('/school')
  const { id } = await params
  const { data: p } = await createAdminClient().from('profiles').select('id, full_name, email, role').eq('id', id).maybeSingle()
  if (!p || toRole(p.role) !== 'student') notFound()
  const [assignment, companyId, companies, callLink] = await Promise.all([loadStudentAssignment(id), loadStudentCompany(id), companyOptions(), loadStudentCallLink(id)])
  const tutors = (await staffList([assignment?.tutorId ?? null])).map(t => ({ id: t.id, name: t.name }))
  return (
    <TargetCardPage target="student" id={id} name={(p.full_name as string | null) || (p.email as string | null) || 'Student'}
      tutorId={assignment?.tutorId ?? null} tutors={tutors}
      company={companies.find(c => c.id === companyId)?.name ?? null}
      top={
        <div className="space-y-3 text-sm">
          {assignment ? <StudentAssignment studentId={id} tutorId={assignment.tutorId} status={readStudentStatus(assignment.status)} tutors={tutors} /> : <p className="text-slate-500">Teacher and status: available once migration 133 has been run.</p>}
          {companyId !== undefined && <StudentCompany studentId={id} companyId={companyId} companies={companies} />}
          {callLink !== undefined && <CallLinkField kind="student" id={id} initial={callLink} />}
        </div>
      } />
  )
}
