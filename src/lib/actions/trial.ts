'use server'

import { revalidatePath } from 'next/cache'
import { after } from 'next/server'
import { trackEvent } from '@/lib/analytics/track'
import { getCurrentProfile } from '@/lib/auth/current-profile'
import { canUseSchoolCabinet } from '@/lib/auth/roles'
import { createAdminClient } from '@/lib/supabase/admin'
import { isSchoolStaffId } from '@/lib/tutor/access'
import { loadStudentMap } from '@/lib/map/student-map'
import { cleanTimes, isContactMethod, isTrialStatus, type TrialStatus } from '@/lib/trial/types'

// Trial lesson requests (091). All writes with the service role, after the
// role check here.

export interface TrialRequestInput {
  contactMethod: string
  contact: string
  times: string[]
  note?: string
}

/** A student asks for a free trial lesson (from their map). */
export async function requestTrialLesson(input: TrialRequestInput): Promise<{ error?: string }> {
  const me = await getCurrentProfile()
  if (!me || me.role !== 'student' || !me.fullName) return { error: 'Увійдіть як студент, щоб записатися.' }

  if (!isContactMethod(input.contactMethod)) return { error: 'Оберіть, як з вами зв’язатися.' }
  const contact = (input.contact ?? '').trim().replace(/\s+/g, ' ')
  if (contact.length < 3 || contact.length > 200) return { error: 'Вкажіть контакт: номер, нік або email.' }
  const note = (input.note ?? '').trim().slice(0, 1000) || null
  const times = cleanTimes(input.times)

  // The steps the student saw: the coordinator knows what to start with.
  const map = await loadStudentMap(me.user.id, me.goals)

  const { data: created, error } = await createAdminClient().from('trial_requests').insert({
    student_id: me.user.id,
    contact_method: input.contactMethod,
    contact,
    preferred_times: times,
    note,
    next_steps: (map?.steps ?? []).map(s => s.code),
  }).select('id').single()
  if (error) {
    if (error.code === '23505') return { error: 'Заявка вже є — ми з вами зв’яжемося.' }
    console.error('[requestTrialLesson]', error.message)
    return { error: 'Не вдалося надіслати. Спробуйте ще раз.' }
  }
  const userId = me.user.id
  after(() => trackEvent(userId, 'trial_requested', { request_id: created.id }))
  revalidatePath('/student')
  revalidatePath('/student/map')
  revalidatePath('/school', 'layout')
  return {}
}

export interface TrialRequestUpdate {
  status: string
  staffNote?: string
  /** ISO string or empty */
  scheduledAt?: string
  /** who teaches the trial lesson (093); empty = nobody */
  tutorId?: string
}

/** Coordinator / admin works a request. */
export async function updateTrialRequest(id: string, input: TrialRequestUpdate): Promise<{ error?: string }> {
  const me = await getCurrentProfile()
  if (!me || !canUseSchoolCabinet(me.role)) return { error: 'Немає доступу.' }
  if (!isTrialStatus(input.status)) return { error: 'Невідомий статус.' }

  let scheduledAt: string | null = null
  if (input.scheduledAt) {
    const d = new Date(input.scheduledAt)
    if (Number.isNaN(d.getTime())) return { error: 'Неправильна дата.' }
    scheduledAt = d.toISOString()
  }

  const admin = createAdminClient()
  let tutorId: string | null = null
  if (input.tutorId) {
    // Only the school's own staff (113); a tutor already on this request may
    // stay, so saving a status change doesn't drop an old assignment.
    const { data: cur } = await admin.from('trial_requests').select('tutor_id').eq('id', id).maybeSingle()
    if (input.tutorId !== cur?.tutor_id && !(await isSchoolStaffId(input.tutorId))) {
      return { error: 'Оберіть викладача школи.' }
    }
    tutorId = input.tutorId
  }

  const { error } = await admin
    .from('trial_requests')
    .update({
      tutor_id: tutorId,
      status: input.status as TrialStatus,
      staff_note: (input.staffNote ?? '').trim().slice(0, 2000) || null,
      scheduled_at: scheduledAt,
      handled_by: me.user.id,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
  if (error) {
    if (error.code === '23505') return { error: 'У цього студента вже є інша відкрита заявка.' }
    console.error('[updateTrialRequest]', error.message)
    return { error: 'Не вдалося зберегти.' }
  }
  revalidatePath('/school', 'layout')
  return {}
}
