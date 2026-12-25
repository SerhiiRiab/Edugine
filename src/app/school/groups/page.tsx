import { redirect } from 'next/navigation'
import { getCurrentProfile } from '@/lib/auth/current-profile'
import { canManageStudentGroups } from '@/lib/auth/roles'
import { loadAllGroups } from '@/lib/student-groups/server'
import { staffList } from '@/lib/tutor/access'
import { StudentGroupsManager } from '@/components/school/student-groups-manager'
import { companyOptions } from '@/lib/school/companies'

export const dynamic = 'force-dynamic'

// School groups (109): coordinators and admins create groups, add students
// and name each group's tutor. The tutor invites the group to live lessons.
export default async function SchoolGroupsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const me = await getCurrentProfile()
  if (!me || !canManageStudentGroups(me.role)) redirect('/school')
  const [groups, companies, { q }] = await Promise.all([loadAllGroups(), companyOptions(), searchParams])
  const tutors = await staffList(groups.map(g => g.tutorId))
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Groups</h1>
        <p className="text-sm text-slate-500 mt-1">
          Create a group, pick its tutor (Englobal tutors only — an admin marks them in Users) and add students. The tutor sees the group on their Students page
          and can invite it to a live lesson in one click; tutors can&apos;t change groups.
        </p>
      </div>
      <StudentGroupsManager groups={groups} tutors={tutors} companies={companies} initialQuery={q ?? ''} />
    </div>
  )
}
