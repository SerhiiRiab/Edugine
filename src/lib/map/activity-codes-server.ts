import 'server-only'
import type { createAdminClient } from '@/lib/supabase/admin'

// Map codes of activities (set_map_codes, 127). Service role only: the
// table has no policy, like lessons.map_codes (103). Callers check admin.

type Admin = ReturnType<typeof createAdminClient>

/** set id → code, for these sets; null when 127 hasn't run yet. */
export async function loadSetMapCodes(admin: Admin, setIds: readonly string[]): Promise<Record<string, string> | null> {
  if (setIds.length === 0) {
    const { error } = await admin.from('set_map_codes').select('set_id').limit(1)
    return error ? null : {}
  }
  const { data, error } = await admin.from('set_map_codes').select('set_id, code').in('set_id', [...setIds])
  if (error) return null
  return Object.fromEntries((data ?? []).map(r => [r.set_id as string, r.code as string]))
}

/** Set (or with null clear) the codes of these sets. */
export async function saveSetMapCodes(admin: Admin, codes: Record<string, string | null>, by: string): Promise<string | null> {
  const put = Object.entries(codes).filter(([, c]) => c).map(([set_id, code]) => ({
    set_id, code: code as string, updated_by: by, updated_at: new Date().toISOString(),
  }))
  const clear = Object.entries(codes).filter(([, c]) => !c).map(([id]) => id)
  if (put.length) {
    const { error } = await admin.from('set_map_codes').upsert(put, { onConflict: 'set_id' })
    if (error) return error.message
  }
  if (clear.length) {
    const { error } = await admin.from('set_map_codes').delete().in('set_id', clear)
    if (error) return error.message
  }
  return null
}
