'use server'

import { revalidatePath } from 'next/cache'
import { getCurrentProfile } from '@/lib/auth/current-profile'
import { canUseSchoolCabinet, toRole } from '@/lib/auth/roles'
import { createAdminClient } from '@/lib/supabase/admin'
import { isSchoolStaffId } from '@/lib/tutor/access'
import { writeMainTutor } from '@/lib/school/assignment-server'
import { isStudentStatus, storedStatus, type StudentStatus } from '@/lib/school/student-status'

// Stage 1b: a coordinator / admin sets a student's main tutor (one per
// student; changing it = picking another, logged in student_tutor_changes)
// and status. Tutors never change these. Checked here on the server.

type Result = { ok: true } | { ok: false; error: string }

async function staffAndStudent(studentId: string) {
  const me = await getCurrentProfile()
  if (!me || !canUseSchoolCabinet(me.role)) return { error: 'Змінювати це можуть лише координатори й адміни.' } as const
  if (typeof studentId !== 'string' || !studentId) return { error: 'Студента не знайдено.' } as const
  const { data } = await createAdminClient().from('profiles').select('role').eq('id', studentId).maybeSingle()
  if (!data || toRole(data.role) !== 'student') return { error: 'Студента не знайдено.' } as const
  return { me } as const
}

const revalidate = (studentId: string) => {
  revalidatePath('/school/students')
  revalidatePath(`/school/students/${studentId}`)
}

/** Set or change (or clear, with null) the student's main tutor. */
export async function setStudentTutor(studentId: string, tutorId: string | null): Promise<Result> {
  const who = await staffAndStudent(studentId)
  if ('error' in who) return { ok: false, error: who.error as string }
  const next = tutorId || null
  if (next && !(await isSchoolStaffId(next))) return { ok: false, error: 'Оберіть викладача школи.' }
  const res = await writeMainTutor(studentId, next, who.me.user.id)
  if (res.ok) revalidate(studentId)
  return res
}

export async function setStudentStatus(studentId: string, status: StudentStatus): Promise<Result> {
  const who = await staffAndStudent(studentId)
  if ('error' in who) return { ok: false, error: who.error as string }
  if (!isStudentStatus(status)) return { ok: false, error: 'Невідомий статус.' }
  const { error } = await createAdminClient()
    .from('profiles')
    .update({ student_status: storedStatus(status) })
    .eq('id', studentId)
  if (error) {
    console.error('[student-assignment] status not saved:', error.message)
    return { ok: false, error: /student_status|column/i.test(error.message) ? 'Спершу запустіть міграцію 133.' : 'Не вдалося зберегти. Спробуйте ще раз.' }
  }
  revalidate(studentId)
  return { ok: true }
}
