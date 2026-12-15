'use server'

import { revalidatePath } from 'next/cache'
import { createAdminClient } from '@/lib/supabase/admin'
import { getCurrentProfile } from '@/lib/auth/current-profile'
import { canManageApiKeys, canUseTutorCabinet } from '@/lib/auth/roles'
import { generateApiKey, MAX_ACTIVE_KEYS, KEY_NAME_MAX } from '@/lib/lesson-import/keys'
import { IMPORT_LIMITS, type ImportError } from '@/lib/lesson-import/core'
import { importLesson } from '@/lib/lesson-import/server'

async function staff() {
  const profile = await getCurrentProfile()
  return profile && canUseTutorCabinet(profile.role) ? profile : null
}

async function keyAdmin() {
  const profile = await getCurrentProfile()
  return profile && canManageApiKeys(profile.role) ? profile : null
}

/** New personal API key (admin only). The key is returned once and never stored. */
export async function createApiKey(rawName: string): Promise<{ key?: string; error?: string }> {
  const me = await keyAdmin()
  if (!me) return { error: 'Not allowed.' }
  const name = (rawName ?? '').trim().slice(0, KEY_NAME_MAX)
  if (!name) return { error: 'Give the key a name, e.g. "Claude".' }

  const admin = createAdminClient()
  const { count } = await admin
    .from('tutor_api_keys')
    .select('id', { count: 'exact', head: true })
    .eq('owner_id', me.user.id)
    .is('revoked_at', null)
  if ((count ?? 0) >= MAX_ACTIVE_KEYS) return { error: `At most ${MAX_ACTIVE_KEYS} active keys — revoke one first.` }

  const { key, prefix, hash } = generateApiKey()
  const { error } = await admin.from('tutor_api_keys').insert({ owner_id: me.user.id, name, prefix, key_hash: hash })
  if (error) {
    console.error('[api-keys] insert failed:', error.code, error.message)
    return { error: 'Could not create the key.' }
  }
  revalidatePath('/tutor/settings')
  return { key }
}

export async function revokeApiKey(id: string): Promise<{ error?: string }> {
  const me = await keyAdmin()
  if (!me) return { error: 'Not allowed.' }
  const { error } = await createAdminClient()
    .from('tutor_api_keys')
    .update({ revoked_at: new Date().toISOString() })
    .eq('id', id)
    .eq('owner_id', me.user.id)
    .is('revoked_at', null)
  if (error) return { error: 'Could not revoke the key.' }
  revalidatePath('/tutor/settings')
  return {}
}

/** «Import lesson (JSON)» on /tutor/lessons: same format, as the signed-in user. */
export async function importLessonFromJson(
  text: string,
  dryRun: boolean,
): Promise<{ ok: boolean; lessonId?: string; summary?: unknown; errors?: ImportError[]; warnings?: string[] }> {
  const me = await staff()
  if (!me) return { ok: false, errors: [{ message: 'Not allowed.' }] }
  if (new TextEncoder().encode(text).length > IMPORT_LIMITS.bodyBytes) {
    return { ok: false, errors: [{ message: `The file is larger than ${IMPORT_LIMITS.bodyBytes / 1024} KB.` }] }
  }
  let body: unknown
  try {
    body = JSON.parse(text)
  } catch {
    return { ok: false, errors: [{ message: 'The file is not valid JSON.' }] }
  }
  const { body: out } = await importLesson({ id: me.user.id, role: me.role }, body, dryRun)
  if (!out.ok) return { ok: false, errors: out.errors, warnings: out.warnings }
  if ('dry_run' in out) return { ok: true, summary: out.lesson, warnings: out.warnings }
  revalidatePath('/tutor/lessons')
  return { ok: true, lessonId: out.lesson_id, warnings: out.warnings }
}
