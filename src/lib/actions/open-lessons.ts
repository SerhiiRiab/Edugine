'use server'

import { getCurrentProfile } from '@/lib/auth/current-profile'
import { canUseTutorCabinet } from '@/lib/auth/roles'
import { openHostSessions, type OpenHostSession } from '@/lib/live/open-sessions'

/** The signed-in host's open live lessons, for the «Lesson in progress» bar. */
export async function myOpenLessons(): Promise<OpenHostSession[]> {
  const me = await getCurrentProfile()
  if (!me || !canUseTutorCabinet(me.role)) return []
  return openHostSessions(me.user.id)
}
