import { NextResponse } from 'next/server'
import { getCurrentProfile } from '@/lib/auth/current-profile'
import { homePathForRole } from '@/lib/auth/roles'

// Role router: every "after sign-in" redirect lands here and is sent on to
// the cabinet of the signed-in user's role.
export async function GET(request: Request) {
  const base = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin
  const profile = await getCurrentProfile()
  const path = profile ? homePathForRole(profile.role) : '/login'
  return NextResponse.redirect(`${base}${path}`)
}
