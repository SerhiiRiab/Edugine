import { redirect } from 'next/navigation'
import type { Metadata } from 'next'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { TutorShell } from '@/components/tutor/tutor-shell'
import { StaffShell } from '@/components/school/staff-shell'
import { hasTutorGroups, isSchoolStaffMember } from '@/lib/student-groups/server'
import { hasMainStudents } from '@/lib/tutor/access'
import { toRole, canUseTutorCabinet, canUseSchoolCabinet, canManageSchoolTutors, homePathForRole } from '@/lib/auth/roles'

// Everything under /tutor is an authenticated dashboard — never search content.
export const metadata: Metadata = {
  robots: { index: false, follow: false },
}

export default async function TutorLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('plan, pro_expires_at, full_name, onboarding_step, onboarding_completed, role')
    .eq('id', user.id)
    .single()

  // Students have their own cabinet (/student) and never see the tutor one.
  const role = toRole(profile?.role)
  if (!canUseTutorCabinet(role)) redirect(homePathForRole(role))
  // Only the school's own teachers (owner, 2027-01-02): a tutor the school
  // hasn't marked EnGlobal gets no cabinet.
  if (role === 'tutor' && !(await isSchoolStaffMember(user.id))) redirect('/no-access')

  // The admin keeps the school menu here too (owner, 2026-12-25: the new menu
  // is the admin's only); coordinators keep the tutor menu with «School».
  if (canManageSchoolTutors(role)) return <StaffShell bare>{children}</StaffShell>

  // Students page: coordinators always; Englobal tutors once a trial request
  // names them (093), they teach a group (110) or are a main tutor (133).
  let showStudentsLink = canUseSchoolCabinet(role)
  if (!showStudentsLink && (await isSchoolStaffMember(user.id))) {
    const { count, error } = await createAdminClient()
      .from('trial_requests').select('id', { count: 'exact', head: true }).eq('tutor_id', user.id)
    showStudentsLink = (!error && (count ?? 0) > 0) || (await hasTutorGroups(user.id)) || (await hasMainStudents(user.id))
  }

  // Schedule (146): coordinators / admins, and teachers with timetable lessons.
  let showScheduleLink = canUseSchoolCabinet(role)
  if (!showScheduleLink && (await isSchoolStaffMember(user.id))) {
    const { count, error } = await createAdminClient()
      .from('schedule_slots').select('id', { count: 'exact', head: true }).eq('tutor_id', user.id)
    showScheduleLink = !error && (count ?? 0) > 0
    if (!showScheduleLink) {
      const trials = await createAdminClient().from('trial_requests').select('id', { count: 'exact', head: true })
        .eq('tutor_id', user.id).eq('status', 'scheduled').gte('scheduled_at', new Date(Date.now() - 3600000).toISOString())
      showScheduleLink = !trials.error && (trials.count ?? 0) > 0
    }
  }

  return (
    <TutorShell
      email={user.email ?? ''}
      fullName={(profile?.full_name as string | null) ?? null}
      plan={(profile?.plan as 'free' | 'pro') ?? 'free'}
      proExpiresAt={profile?.pro_expires_at ?? null}
      showWelcome={!profile?.onboarding_step}
      autoStartTour={profile?.onboarding_step === 'welcomed' && !profile?.onboarding_completed}
      showSchoolLink={canUseSchoolCabinet(role)}
      showStudentsLink={showStudentsLink}
      showScheduleLink={showScheduleLink}
    >
      {children}
    </TutorShell>
  )
}
