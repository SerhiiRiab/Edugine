'use server'

import { revalidatePath } from 'next/cache'
import { getCurrentProfile } from '@/lib/auth/current-profile'
import { canShareSchoolPrograms } from '@/lib/auth/roles'
import { createAdminClient } from '@/lib/supabase/admin'

// Sharing school programs with Englobal tutors, read-only (114). Only
// coordinators and admins, and only their own programs (owner, 2026-12-25:
// shared from the program's own page);
// only to tutors an admin marked Englobal (113). Service-role writes after
// the checks.

type Result = { ok: true } | { ok: false; error: string }

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

async function allowed(programId: string, tutorId: string) {
  const me = await getCurrentProfile()
  if (!me || !canShareSchoolPrograms(me.role)) return null
  if (!UUID_RE.test(programId) || !UUID_RE.test(tutorId)) return null
  return me
}

function done() {
  revalidatePath('/school/programs')
  revalidatePath('/tutor/programs')
  revalidatePath('/tutor/lessons')
}

export async function shareProgram(programId: string, tutorId: string): Promise<Result> {
  const me = await allowed(programId, tutorId)
  if (!me) return { ok: false, error: 'Немає доступу.' }
  const admin = createAdminClient()
  const { data: program } = await admin.from('programs').select('tutor_id').eq('id', programId).maybeSingle()
  if (!program) return { ok: false, error: 'Програму не знайдено.' }
  if (program.tutor_id !== me.user.id) return { ok: false, error: 'Ділитися можна лише своїми програмами.' }
  const { data: tutor } = await admin.from('profiles').select('role, school_tutor').eq('id', tutorId).maybeSingle()
  if (!tutor || tutor.role !== 'tutor' || tutor.school_tutor !== true) {
    return { ok: false, error: 'Оберіть викладача школи.' }
  }
  const { error } = await admin
    .from('program_shares')
    .upsert({ program_id: programId, tutor_id: tutorId, shared_by: me.user.id }, { onConflict: 'program_id,tutor_id', ignoreDuplicates: true })
  if (error) return { ok: false, error: 'Не вдалося поділитися. Міграцію 114 запущено?' }
  done()
  return { ok: true }
}

export async function unshareProgram(programId: string, tutorId: string): Promise<Result> {
  const me = await allowed(programId, tutorId)
  if (!me) return { ok: false, error: 'Немає доступу.' }
  const { data: program } = await createAdminClient().from('programs').select('tutor_id').eq('id', programId).maybeSingle()
  if (!program || program.tutor_id !== me.user.id) return { ok: false, error: 'Немає доступу.' }
  const { error } = await createAdminClient().from('program_shares').delete().eq('program_id', programId).eq('tutor_id', tutorId)
  if (error) return { ok: false, error: 'Не вдалося прибрати.' }
  done()
  return { ok: true }
}
