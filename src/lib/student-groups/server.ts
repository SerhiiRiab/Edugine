import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'

// Student groups (109): a tutor's own named lists of students. Service-role
// reads; callers check who is asking first.

export interface GroupMember {
  id: string
  name: string
  email: string | null
}

export interface StudentGroup {
  id: string
  name: string
  members: GroupMember[]
}

/** The owner's groups with their members, by name. [] before 109. */
export async function loadMyGroups(ownerId: string): Promise<StudentGroup[]> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('student_groups')
    .select('id, name, student_group_members(student_id)')
    .eq('owner_id', ownerId)
    .order('name', { ascending: true })
  if (error || !data?.length) return []
  type Row = { id: string; name: string; student_group_members: { student_id: string }[] }
  const rows = data as unknown as Row[]
  const ids = [...new Set(rows.flatMap(g => g.student_group_members.map(m => m.student_id)))]
  const people = await studentNames(ids)
  return rows.map(g => ({
    id: g.id,
    name: g.name,
    members: g.student_group_members
      .map(m => people.get(m.student_id))
      .filter((p): p is GroupMember => !!p)
      .sort((a, b) => a.name.localeCompare(b.name)),
  }))
}

/** id → name / email for these students (service role: emails are hidden). */
export async function studentNames(ids: string[]): Promise<Map<string, GroupMember>> {
  if (!ids.length) return new Map()
  const { data } = await createAdminClient()
    .from('profiles')
    .select('id, full_name, email')
    .in('id', ids)
  return new Map((data ?? []).map(p => [p.id as string, {
    id: p.id as string,
    name: (p.full_name as string | null) || (p.email as string | null) || 'Student',
    email: (p.email as string | null) ?? null,
  }]))
}
