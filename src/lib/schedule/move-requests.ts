import { createAdminClient } from '@/lib/supabase/admin'
import { latestByLesson, type MoveStatus } from './move-requests-core'

// Loaders for move requests (15є, 163). Service role; callers check roles.

export interface MoveRequestRow {
  id: string; slotId: string; date: string; requestedBy: string; byRole: 'student' | 'teacher'
  reason: string | null; wish: string | null; status: MoveStatus; createdAt: string; name: string
}

const map = (r: Record<string, unknown>, names: Map<string, string>): MoveRequestRow => ({
  id: r.id as string, slotId: r.slot_id as string, date: r.occurs_on as string, requestedBy: r.requested_by as string,
  byRole: r.by_role as 'student' | 'teacher', reason: (r.reason as string | null) ?? null, wish: (r.wish as string | null) ?? null,
  status: r.status as MoveStatus, createdAt: r.created_at as string, name: names.get(r.requested_by as string) ?? 'Someone',
})

/** Open requests, oldest first (for «Today»). [] before 163. */
export async function loadOpenMoveRequests(): Promise<MoveRequestRow[]> {
  const admin = createAdminClient()
  const { data, error } = await admin.from('move_requests').select('*').eq('status', 'new').order('created_at').limit(200)
  if (error || !data?.length) return []
  const ids = [...new Set(data.map(r => r.requested_by as string))]
  const { data: people } = await admin.from('profiles').select('id, full_name, email').in('id', ids)
  const names = new Map((people ?? []).map(p => [p.id as string, (p.full_name as string | null) || (p.email as string | null) || 'Someone']))
  return data.map(r => map(r, names))
}

/** This person's latest request per lesson date from today on: key `slot:date` → status. */
export async function myMoveRequests(userId: string, from: string): Promise<Map<string, MoveStatus>> {
  const { data, error } = await createAdminClient().from('move_requests')
    .select('id, slot_id, occurs_on, requested_by, by_role, reason, wish, status, created_at')
    .eq('requested_by', userId).gte('occurs_on', from).limit(200)
  if (error || !data) return new Map()
  const latest = latestByLesson(data.map(r => map(r, new Map())))
  return new Map([...latest].map(([k, v]) => [k, v.status]))
}
