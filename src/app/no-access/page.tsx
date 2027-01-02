import { redirect } from 'next/navigation'
import type { Metadata } from 'next'
import { createClient } from '@/lib/supabase/server'
import { toRole, homePathForRole } from '@/lib/auth/roles'
import { isSchoolStaffMember } from '@/lib/student-groups/server'
import { SignOutButton } from '@/components/student/sign-out-button'

export const metadata: Metadata = {
  title: 'No access',
  robots: { index: false, follow: false },
}

// A tutor account the school hasn't marked as EnGlobal (owner, 2027-01-02:
// the teacher cabinet is for the school's own teachers only).
export default async function NoAccessPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle()
  const role = toRole(profile?.role)
  if (role !== 'tutor' || (await isSchoolStaffMember(user.id))) redirect(homePathForRole(role))

  return (
    <main className="min-h-screen bg-surface flex items-center justify-center px-4">
      <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 p-8 text-center shadow-sm">
        <h1 className="text-xl font-bold text-ink">This account has no access</h1>
        <p className="text-slate-600 text-sm leading-relaxed mt-3">
          The EnGlobal platform is for the school&apos;s own teachers. If you teach at
          EnGlobal, ask the school to add you — then sign in again.
        </p>
        <p className="text-slate-500 text-xs mt-3">Signed in as {user.email}</p>
        <SignOutButton
          label="Sign out"
          redirectTo="/login"
          className="mt-6 inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold transition-colors"
        />
      </div>
    </main>
  )
}
