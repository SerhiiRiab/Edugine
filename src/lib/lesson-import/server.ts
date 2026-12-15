import 'server-only'
import { after } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { MECHANICS } from '@/lib/mechanics/registry'
import { loadMapCodeOptions } from '@/lib/map/lesson-codes-server'
import { canManageApiKeys, canManageMapCodes, canUseTutorCabinet, toRole, type Role } from '@/lib/auth/roles'
import { trackEvent } from '@/lib/analytics/track'
import { validateLessonImport, summarizePlan, type ImportError } from './core'
import { hashApiKey } from './keys'

export type ImportOutcome =
  | { status: 200; body: { ok: true; dry_run: true; lesson: ReturnType<typeof summarizePlan>; warnings: string[] } }
  | { status: 201; body: { ok: true; lesson_id: string; edit_path: string; warnings: string[] } }
  | { status: 400 | 403 | 500; body: { ok: false; errors: ImportError[]; warnings?: string[] } }

/** The owner of a live API key — only while they are an admin — or null. */
export async function ownerFromApiKey(key: string): Promise<{ id: string; role: Role } | null> {
  const admin = createAdminClient()
  const { data: row } = await admin
    .from('tutor_api_keys')
    .select('id, owner_id')
    .eq('key_hash', hashApiKey(key))
    .is('revoked_at', null)
    .maybeSingle()
  if (!row) return null
  const { data: profile } = await admin.from('profiles').select('role').eq('id', row.owner_id).maybeSingle()
  const role = toRole(profile?.role)
  if (!profile || !canManageApiKeys(role)) return null
  after(async () => {
    await admin.from('tutor_api_keys').update({ last_used_at: new Date().toISOString() }).eq('id', row.id)
  })
  return { id: row.owner_id as string, role }
}

/**
 * Validate and (unless dryRun) write a whole lesson for `owner`. The owner
 * always comes from the key or the session, never from the body. Writes go
 * through import_lesson() (095): one transaction, all or nothing.
 */
export async function importLesson(
  owner: { id: string; role: Role },
  body: unknown,
  dryRun: boolean,
): Promise<ImportOutcome> {
  if (!canUseTutorCabinet(owner.role)) {
    return { status: 403, body: { ok: false, errors: [{ message: 'Only tutors, coordinators and admins can import lessons.' }] } }
  }
  const admin = createAdminClient()
  const canSetMapCodes = canManageMapCodes(owner.role)
  const knownMapCodes = canSetMapCodes ? (await loadMapCodeOptions(admin)).map(o => o.code) : []

  const result = validateLessonImport(body, { mechanics: MECHANICS, canSetMapCodes, knownMapCodes })
  if (!result.ok) return { status: 400, body: { ok: false, errors: result.errors, warnings: result.warnings } }

  if (dryRun) {
    return { status: 200, body: { ok: true, dry_run: true, lesson: summarizePlan(result.plan), warnings: result.warnings } }
  }

  const { data, error } = await admin.rpc('import_lesson', { p_owner: owner.id, p: result.plan })
  if (error || !data) {
    console.error('[lesson-import] import_lesson failed:', error?.code, error?.message)
    return {
      status: 500,
      body: { ok: false, errors: [{ message: 'The lesson could not be saved; nothing was written. Try again.' }], warnings: result.warnings },
    }
  }
  const lessonId = data as string
  after(() => trackEvent(owner.id, 'lesson_created', { lesson_id: lessonId, source: 'import' }))
  return {
    status: 201,
    body: { ok: true, lesson_id: lessonId, edit_path: `/tutor/lessons/${lessonId}/edit`, warnings: result.warnings },
  }
}
