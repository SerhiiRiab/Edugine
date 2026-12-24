import type { Metadata } from 'next'
import Link from 'next/link'
import { EdugineMark } from '@/components/brand/edugine-mark'
import { StaffInviteSignIn } from '@/components/auth/staff-invite-sign-in'
import { isEmail } from '@/lib/school/add-student-core'

export const metadata: Metadata = {
  title: 'Sign in — Edugine',
  robots: { index: false, follow: false },
}

// The button in a teacher's invitation letter (/school/teachers → «Add
// teacher»): signs in with the one-time token, in the browser.
export default async function StaffInvitePage({ searchParams }: { searchParams: Promise<{ token_hash?: string | string[]; email?: string | string[] }> }) {
  const q = await searchParams
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v ?? '').trim()
  const tokenHash = one(q.token_hash).slice(0, 200)
  const typed = one(q.email).toLowerCase()
  const email = isEmail(typed) ? typed : ''

  return (
    <main className="min-h-screen bg-gradient-to-br from-violet-500 via-purple-600 to-indigo-700 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <Link href="/teachers" className="inline-flex items-center gap-2">
            <EdugineMark className="w-9 h-9" />
            <span className="text-2xl font-extrabold text-white tracking-tight">Edugine</span>
          </Link>
        </div>
        <div className="bg-white rounded-3xl shadow-2xl shadow-violet-900/30 p-8">
          <StaffInviteSignIn tokenHash={tokenHash} email={email} />
        </div>
      </div>
    </main>
  )
}
