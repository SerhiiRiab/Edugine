import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'
import { resolveCallLink } from './call-links'

// Call links (134), service role. Before 134 every read gives null.

export async function loadStudentCallLink(studentId: string): Promise<string | null | undefined> {
  const { data, error } = await createAdminClient().from('profiles').select('call_link').eq('id', studentId).maybeSingle()
  if (error) return undefined // before 134: the field isn't shown
  return (data?.call_link as string | null) ?? null
}

export async function loadSessionCallLink(sessionId: string): Promise<string | null | undefined> {
  const { data, error } = await createAdminClient().from('session_call_links').select('url').eq('session_id', sessionId).maybeSingle()
  if (error) return undefined
  return (data?.url as string | null) ?? null
}

/** The link this invited student sees for this host's session. */
export async function studentCallLinkForSession(sessionId: string, hostId: string, studentId: string): Promise<string | null> {
  const admin = createAdminClient()
  const [session, student, groups] = await Promise.all([
    admin.from('session_call_links').select('url').eq('session_id', sessionId).maybeSingle(),
    admin.from('profiles').select('call_link').eq('id', studentId).maybeSingle(),
    admin
      .from('student_group_members')
      .select('student_groups!inner(tutor_id, call_link, name)')
      .eq('student_id', studentId)
      .eq('student_groups.tutor_id', hostId),
  ])
  type G = { student_groups: { call_link: string | null; name: string } | null }
  const groupLinks = groups.error
    ? []
    : ((groups.data ?? []) as unknown as G[])
        .map(g => g.student_groups)
        .filter((g): g is NonNullable<G['student_groups']> => !!g)
        .sort((a, b) => a.name.localeCompare(b.name))
        .map(g => g.call_link)
  return resolveCallLink({
    sessionLink: session.error ? null : ((session.data?.url as string | null) ?? null),
    studentLink: student.error ? null : ((student.data?.call_link as string | null) ?? null),
    groupLinks,
  })
}
