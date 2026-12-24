import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'

// Staff notes on a student (136). Callers check canTeachStudent first.

export interface StudentNote {
  id: string
  body: string
  authorId: string | null
  author: string
  createdAt: string
  updatedAt: string | null
}

/** Newest first. null before 136. */
export async function loadStudentNotes(studentId: string): Promise<StudentNote[] | null> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('student_notes')
    .select('id, body, author_id, created_at, updated_at')
    .eq('student_id', studentId)
    .order('created_at', { ascending: false })
    .limit(200)
  if (error) return null
  const ids = [...new Set((data ?? []).map(n => n.author_id as string | null).filter((x): x is string => !!x))]
  const { data: people } = ids.length ? await admin.from('profiles').select('id, full_name, email').in('id', ids) : { data: [] }
  const name = new Map(((people ?? []) as { id: string; full_name: string | null; email: string | null }[]).map(p => [p.id, p.full_name || p.email || 'Staff']))
  return (data ?? []).map(n => ({
    id: n.id as string,
    body: n.body as string,
    authorId: (n.author_id as string | null) ?? null,
    author: n.author_id ? (name.get(n.author_id as string) ?? 'Deleted account') : 'Deleted account',
    createdAt: n.created_at as string,
    updatedAt: (n.updated_at as string | null) ?? null,
  }))
}
