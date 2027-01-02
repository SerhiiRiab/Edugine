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
    <TargetCardPage target="student" id={id} name={(p.full_name as string | null) || (p.email as string | null) || 'Студент'}
      tutorId={assignment?.tutorId ?? null} tutors={tutors}
      company={companies.find(c => c.id === companyId)?.name ?? null}
      top={
        <div className="space-y-3 text-sm">
          {assignment ? <StudentAssignment show="tutor" studentId={id} tutorId={assignment.tutorId} status={readStudentStatus(assignment.status)} tutors={tutors} /> : <p className="text-slate-500">Викладач: стане доступним після міграції 133.</p>}
          {companyId !== undefined && <StudentCompany studentId={id} companyId={companyId} companies={companies} />}
          {callLink !== undefined && <CallLinkField kind="student" id={id} initial={callLink} />}
          <p className="text-xs text-slate-500">Викладач індивідуальних уроків бачить студента у своєму списку, оновлює карту й запрошує на живі уроки; посилання на дзвінок іде з кожним запрошенням. Компанія — хто платить за ці уроки (порожньо — приватний клієнт).</p>
          {assignment && assignment.changes.length > 0 && (
            <details className="text-slate-600">
              <summary className="cursor-pointer text-slate-700">Історія викладачів ({assignment.changes.length})</summary>
              <ul className="mt-2 space-y-1">
                {assignment.changes.map(c => (
                  <li key={c.id}>
                    {new Date(c.at).toLocaleDateString('uk-UA', { dateStyle: 'medium' })}: {c.from ?? 'без викладача'} → <span className="font-medium">{c.to ?? 'без викладача'}</span>
                    {c.by && <span className="text-slate-400"> · {c.by}</span>}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      } />
  )
}
