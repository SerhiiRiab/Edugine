'use server'

import { revalidatePath } from 'next/cache'
import { getCurrentProfile } from '@/lib/auth/current-profile'
import { canShareSchoolPrograms } from '@/lib/auth/roles'
import { createAdminClient } from '@/lib/supabase/admin'

// Sharing school programs with Englobal tutors, read-only (114). Only
// coordinators and admins; only programs owned by a coordinator / admin;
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
  if (!me) return { ok: false, error: 'Not allowed.' }
  const admin = createAdminClient()
  const { data: program } = await admin.from('programs').select('tutor_id').eq('id', programId).maybeSingle()
  if (!program) return { ok: false, error: 'Program not found.' }
  const { data: owner } = await admin.from('profiles').select('role').eq('id', program.tutor_id).maybeSingle()
  if (!owner || !['coordinator', 'admin'].includes(owner.role as string)) {
    return { ok: false, error: 'Only school programs (owned by a coordinator or admin) can be shared.' }
  }
  const { data: tutor } = await admin.from('profiles').select('role, school_tutor').eq('id', tutorId).maybeSingle()
  if (!tutor || tutor.role !== 'tutor' || tutor.school_tutor !== true) {
    return { ok: false, error: 'Pick an Englobal tutor.' }
  }
  const { error } = await admin
    .from('program_shares')
    .upsert({ program_id: programId, tutor_id: tutorId, shared_by: me.user.id }, { onConflict: 'program_id,tutor_id', ignoreDuplicates: true })
  if (error) return { ok: false, error: 'Could not share. Has migration 114 been applied?' }
  done()
  return { ok: true }
}

export async function unshareProgram(programId: string, tutorId: string): Promise<Result> {
  if (!(await allowed(programId, tutorId))) return { ok: false, error: 'Not allowed.' }
  const { error } = await createAdminClient().from('program_shares').delete().eq('program_id', programId).eq('tutor_id', tutorId)
  if (error) return { ok: false, error: 'Could not remove.' }
  done()
  return { ok: true }
}
