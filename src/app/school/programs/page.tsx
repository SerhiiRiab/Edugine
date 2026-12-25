import { redirect } from 'next/navigation'
import { getCurrentProfile } from '@/lib/auth/current-profile'
import { canShareSchoolPrograms } from '@/lib/auth/roles'
import { createAdminClient } from '@/lib/supabase/admin'
import { loadProgramShares } from '@/lib/programs/shared'
import { TeacherPrograms } from '@/components/school/teacher-programs'

export const dynamic = 'force-dynamic'

// «Teacher programs» (owner, 2026-12-25): coordination view of sharing — per
// school teacher, which of my programs they have; search by name or email.
// The same shares are edited per program on /tutor/programs/<id>.
export default async function TeacherProgramsPage() {
  const me = await getCurrentProfile()
  if (!me || !canShareSchoolPrograms(me.role)) redirect('/school')
  const admin = createAdminClient()
  const [{ data: programs }, { data: teachers }] = await Promise.all([
    admin.from('programs').select('id, title').eq('tutor_id', me.user.id).order('title'),
    admin.from('profiles').select('id, full_name, email').eq('role', 'tutor').eq('school_tutor', true).order('full_name'),
  ])
  const mine = (programs ?? []).map(p => ({ id: p.id as string, title: p.title as string }))
  const shares = await loadProgramShares(mine.map(p => p.id))
  const byTeacher: Record<string, string[]> = {}
  for (const [programId, list] of shares ?? []) for (const t of list) (byTeacher[t.id] ??= []).push(programId)
  const rows = (teachers ?? []).map(t => ({
    id: t.id as string,
    name: (t.full_name as string | null) || (t.email as string | null) || 'Teacher',
    email: (t.email as string | null) ?? '',
    programIds: byTeacher[t.id as string] ?? [],
  }))

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Teacher programs</h1>
        <p className="text-sm text-slate-500 mt-1">
          Give your programs to the school&apos;s teachers. They see them in My Programs, run the lessons live, but can&apos;t edit them.
        </p>
      </div>
      {shares === null
        ? <p className="text-sm text-slate-500">Not available yet: apply migration 114_program_shares.sql in Supabase.</p>
        : <TeacherPrograms teachers={rows} programs={mine} />}
    </div>
  )
}
