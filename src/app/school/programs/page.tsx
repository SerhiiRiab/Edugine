import { redirect } from 'next/navigation'
import { getCurrentProfile } from '@/lib/auth/current-profile'
import { canShareSchoolPrograms } from '@/lib/auth/roles'
import { loadEnglobalTutors, loadSchoolPrograms } from '@/lib/programs/shared'
import { ProgramSharesManager } from '@/components/school/program-shares-manager'

export const dynamic = 'force-dynamic'

// School programs shared with Englobal tutors, read-only (114).
export default async function SchoolProgramsPage() {
  const me = await getCurrentProfile()
  if (!me || !canShareSchoolPrograms(me.role)) redirect('/school')
  const [programs, tutors] = await Promise.all([loadSchoolPrograms(), loadEnglobalTutors()])
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Programs</h1>
        <p className="text-sm text-slate-500 mt-1">
          Share a school program with Englobal tutors. They see it in My Programs and its lessons in My Lessons,
          and can run them live, but can&apos;t edit them. School programs are the ones owned by a coordinator or admin;
          tutors are marked Englobal by an admin in Users.
        </p>
      </div>
      {programs === null ? (
        <p className="text-sm text-slate-500">Not available yet: apply migration 114_program_shares.sql in Supabase.</p>
      ) : (
        <ProgramSharesManager programs={programs} tutors={tutors} />
      )}
    </div>
  )
}
