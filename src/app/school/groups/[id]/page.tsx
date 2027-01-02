import { notFound, redirect } from 'next/navigation'
import { getCurrentProfile } from '@/lib/auth/current-profile'
import { canManageStudentGroups } from '@/lib/auth/roles'
import { loadAllGroups } from '@/lib/student-groups/server'
import { staffList } from '@/lib/tutor/access'
import { companyOptions } from '@/lib/school/companies'
import { GroupCard } from '@/components/school/student-groups-manager'
import { TargetCardPage } from '@/components/school/target-card-page'

export const dynamic = 'force-dynamic'

// A group's card (stage 15б): members, company, teacher, call link, then
// course, schedule, pause, next lessons, rate and price.
export default async function GroupCardPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await getCurrentProfile()
  if (!me || !canManageStudentGroups(me.role)) redirect('/school')
  const { id } = await params
  const [groups, companies] = await Promise.all([loadAllGroups(), companyOptions()])
  const group = groups.find(g => g.id === id)
  if (!group) notFound()
  const tutors = (await staffList([group.tutorId])).map(t => ({ id: t.id, name: t.name }))
  return (
    <TargetCardPage target="group" id={id} name={group.name} tutorId={group.tutorId} tutors={tutors}
      company={companies.find(c => c.id === group.companyId)?.name ?? null}
      top={<GroupCard group={group} tutors={tutors} companies={companies} bare />} />
  )
}
