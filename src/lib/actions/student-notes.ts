'use server'

import { revalidatePath } from 'next/cache'
import { getCurrentProfile } from '@/lib/auth/current-profile'
import { createAdminClient } from '@/lib/supabase/admin'
import { canTeachStudent } from '@/lib/tutor/access'

// Staff notes (136): the student's tutors and coordinators / admins
// (canTeachStudent) add notes; the author edits / deletes their own, an admin any.

type Result = { ok: true } | { ok: false; error: string }
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const clean = (s: unknown) => (typeof s === 'string' ? s.trim().slice(0, 2000) : '')

const refresh = (studentId: string) => {
  revalidatePath(`/school/students/${studentId}`)
  revalidatePath(`/tutor/students/${studentId}`)
}

export async function addStudentNote(studentId: string, body: string): Promise<Result> {
  const me = await getCurrentProfile()
  if (!me || !UUID_RE.test(studentId) || !(await canTeachStudent(me, studentId))) return { ok: false, error: 'Not allowed.' }
  const text = clean(body)
  if (!text) return { ok: false, error: 'Write something first.' }
  const { error } = await createAdminClient().from('student_notes').insert({ student_id: studentId, author_id: me.user.id, body: text })
  if (error) return { ok: false, error: /student_notes|relation/i.test(error.message) ? 'Run migration 136 first.' : 'Could not save.' }
  refresh(studentId)
  return { ok: true }
}

async function ownNote(noteId: string) {
  const me = await getCurrentProfile()
  if (!me || !UUID_RE.test(noteId)) return null
  const { data } = await createAdminClient().from('student_notes').select('student_id, author_id').eq('id', noteId).maybeSingle()
  if (!data) return null
  const mayEdit = data.author_id === me.user.id || me.role === 'admin'
  if (!mayEdit || !(await canTeachStudent(me, data.student_id as string))) return null
  return { studentId: data.student_id as string }
}

export async function updateStudentNote(noteId: string, body: string): Promise<Result> {
  const note = await ownNote(noteId)
  if (!note) return { ok: false, error: 'Not allowed.' }
  const text = clean(body)
  if (!text) return { ok: false, error: 'A note can’t be empty.' }
  const { error } = await createAdminClient().from('student_notes').update({ body: text, updated_at: new Date().toISOString() }).eq('id', noteId)
  if (error) return { ok: false, error: 'Could not save.' }
  refresh(note.studentId)
  return { ok: true }
}

export async function deleteStudentNote(noteId: string): Promise<Result> {
  const note = await ownNote(noteId)
  if (!note) return { ok: false, error: 'Not allowed.' }
  const { error } = await createAdminClient().from('student_notes').delete().eq('id', noteId)
  if (error) return { ok: false, error: 'Could not delete.' }
  refresh(note.studentId)
  return { ok: true }
}
