import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'

/**
 * The map test a new student takes from /start (stage 1, «Шлях учня»): the
 * first self-serve lesson with a slug (the same order as the tests on
 * /student). null when there is none — /start then sends the student to
 * /student as before.
 */
export async function loadMainTestSlug(): Promise<string | null> {
  const { data } = await createAdminClient()
    .from('lessons')
    .select('slug')
    .eq('self_serve', true)
    .not('slug', 'is', null)
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle()
  return (data?.slug as string | undefined) ?? null
}

/** Where /start sends a new student after the goals step. */
export function startNextPath(slug: string | null): string {
  return slug ? `/test/${encodeURIComponent(slug)}/start` : '/student'
}
