import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'
import { OPEN_WISH_STATUSES, type WishMode, type WishRow, type WishSource, type WishStatus } from './types'

/** Topics (cluster codes) the student has an open wish for. [] before 121. */
export async function loadOpenWishCodes(studentId: string): Promise<string[]> {
  const { data, error } = await createAdminClient()
    .from('learning_wishes')
    .select('cluster_code')
    .eq('student_id', studentId)
    .in('status', OPEN_WISH_STATUSES)
  if (error) return []
  return (data ?? []).map(r => r.cluster_code as string)
}

/**
 * 'plan' when the student has a tutor — a trial request naming one (093) or
 * a group with a tutor (110); otherwise 'trial'.
 */
export async function wishModeFor(studentId: string): Promise<WishMode> {
  const admin = createAdminClient()
  const [trial, group] = await Promise.all([
    admin.from('trial_requests').select('id').eq('student_id', studentId).not('tutor_id', 'is', null).limit(1),
    admin.from('student_group_members').select('group_id, student_groups!inner(tutor_id)')
      .eq('student_id', studentId).not('student_groups.tutor_id', 'is', null).limit(1),
  ])
  const has = (r: { data: unknown[] | null; error: unknown }) => !r.error && (r.data?.length ?? 0) > 0
  return has(trial) || has(group) ? 'plan' : 'trial'
}

/** All the student's wishes for staff, open first, newest first. [] before 121. */
export async function loadStudentWishes(studentId: string): Promise<WishRow[]> {
  const admin = createAdminClient()
  const [{ data, error }, clusters] = await Promise.all([
    admin.from('learning_wishes')
      .select('id, cluster_code, source, status, created_at')
      .eq('student_id', studentId)
      .order('created_at', { ascending: false })
      .limit(200),
    admin.from('map_clusters').select('code, name'),
  ])
  if (error) return []
  const names = new Map((clusters.data ?? []).map(c => [c.code as string, c.name as string]))
  const rows: WishRow[] = (data ?? []).map(r => ({
    id: r.id,
    clusterCode: r.cluster_code,
    clusterName: names.get(r.cluster_code) ?? r.cluster_code,
    source: r.source as WishSource,
    status: r.status as WishStatus,
    createdAt: r.created_at,
  }))
  const open = (s: WishStatus) => (OPEN_WISH_STATUSES.includes(s) ? 0 : 1)
  return rows.sort((a, b) => open(a.status) - open(b.status))
}
