import { redirect } from 'next/navigation'
import { getCurrentProfile } from '@/lib/auth/current-profile'
import { canManageStudentGroups } from '@/lib/auth/roles'
import { createAdminClient } from '@/lib/supabase/admin'
import { loadAllGroups } from '@/lib/student-groups/server'
import { staffList } from '@/lib/tutor/access'
import { loadSlots } from '@/lib/schedule/server'
import { ScheduleManager } from '@/components/school/schedule-manager'

export const dynamic = 'force-dynamic'

// Timetable (146): coordinators and admins set weekly slots and one-off
// lessons for a group or a student, with the teacher.
export default async function SchoolSchedulePage() {
  const me = await getCurrentProfile()
  if (!me || !canManageStudentGroups(me.role)) redirect('/school')
  const [slots, groups, { data: students }] = await Promise.all([
    loadSlots({ all: true }),
    loadAllGroups(),
    createAdminClient().from('profiles').select('id, full_name, email, student_status').eq('role', 'student').order('full_name').limit(2000),
  ])
  const tutors = await staffList([...(slots ?? []).map(s => s.tutorId), ...groups.map(g => g.tutorId)])
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Schedule</h1>
        <p className="text-sm text-slate-500 mt-1">
          Weekly lessons («Mon 15:00–16:00») or a one-off lesson for a group or a student. Kyiv time. The teacher sees them in their Schedule and starts the lesson there — the group or student is invited at once.
        </p>
      </div>
      {slots === null ? (
        <p className="text-sm text-slate-500">Available once migration 146 has been run.</p>
      ) : (
        <ScheduleManager
          slots={slots}
          groups={groups.map(g => ({ id: g.id, name: g.name, tutorId: g.tutorId, members: g.members.length }))}
          students={(students ?? []).filter(s => s.student_status !== 'left').map(s => ({ id: s.id as string, name: (s.full_name as string | null) || (s.email as string | null) || 'Student' }))}
          tutors={tutors.filter(t => t.school).map(t => ({ id: t.id, name: t.name }))}
        />
      )}
    </div>
  )
}
