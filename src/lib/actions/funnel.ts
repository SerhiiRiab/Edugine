'use server'

import { randomUUID } from 'node:crypto'
import { cookies } from 'next/headers'
import { after } from 'next/server'
import { trackEvent } from '@/lib/analytics/track'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient, getAuthedUser } from '@/lib/supabase/server'

const VISITOR_COOKIE = 'eg_vid'

/**
 * /test/<slug> opened: the top of the student funnel (092). A random
 * visitor id in a cookie makes one person count once per test, signed in
 * or not. Only for real self-serve tests.
 */
export async function trackTestPageView(slug: string): Promise<void> {
  if (typeof slug !== 'string' || slug.length === 0 || slug.length > 200) return
  const { data: lesson } = await createAdminClient()
    .from('lessons').select('id').eq('slug', slug).eq('self_serve', true).maybeSingle()
  if (!lesson) return

  const jar = await cookies()
  let visitor = jar.get(VISITOR_COOKIE)?.value
  if (!visitor || !/^[0-9a-f-]{36}$/.test(visitor)) {
    visitor = randomUUID()
    jar.set(VISITOR_COOKIE, visitor, { httpOnly: true, sameSite: 'lax', secure: true, path: '/', maxAge: 60 * 60 * 24 * 365 })
  }
  const user = await getAuthedUser(await createClient())
  const v = visitor
  after(() => trackEvent(user?.id ?? null, 'test_page_viewed', { slug, visitor: v }))
}
