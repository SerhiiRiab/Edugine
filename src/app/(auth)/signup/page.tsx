import { redirect } from 'next/navigation'
import type { Metadata } from 'next'

// Sign-up is closed (owner, 2027-01-02): teacher accounts are created by the
// school («Add teacher»), students register through /start. Old links land
// on the sign-in page, keeping ?redirect=.
export const metadata: Metadata = { robots: { index: false, follow: false } }

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ redirect?: string }> }) {
  const { redirect: to } = await searchParams
  redirect(to && to.startsWith('/') && !to.startsWith('//') ? `/login?redirect=${encodeURIComponent(to)}` : '/login')
}
