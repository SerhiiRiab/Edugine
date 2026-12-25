import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getCurrentProfile } from '@/lib/auth/current-profile'
import { canManageApiKeys } from '@/lib/auth/roles'
import { ApiKeysSection, type ApiKeyRow } from '@/components/school/api-keys'

export const dynamic = 'force-dynamic'

// Personal API keys (095), admins only (owner, 2026-12-25: moved here from
// the personal Settings page, which every tutor has).
export default async function ApiKeysPage() {
  const me = await getCurrentProfile()
  if (!me || !canManageApiKeys(me.role)) redirect('/school')
  const { data, error } = await (await createClient())
    .from('tutor_api_keys')
    .select('id, name, prefix, created_at, last_used_at')
    .is('revoked_at', null)
    .order('created_at', { ascending: false })
  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-3xl font-black tracking-tight text-slate-900">API keys</h1>
        <p className="text-sm text-slate-500 mt-1">Keys for importing and editing lessons by script or an assistant (docs/lesson-import.md).</p>
      </div>
      {error ? <p className="text-sm text-amber-700">API keys aren&apos;t available yet (migration 095).</p> : <ApiKeysSection keys={(data ?? []) as ApiKeyRow[]} />}
    </div>
  )
}
