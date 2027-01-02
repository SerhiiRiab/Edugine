'use server'

import { revalidatePath } from 'next/cache'
import { getCurrentProfile } from '@/lib/auth/current-profile'
import { canManageStudentGroups } from '@/lib/auth/roles'
import { createAdminClient } from '@/lib/supabase/admin'
import { loadSlot } from '@/lib/schedule/server'
import { kyivDate, upcoming } from '@/lib/schedule/core'
import { cleanMoveRequest } from '@/lib/schedule/move-requests-core'
import { setLessonMoved } from './schedule'

// 15є (owner, 2027-01-02): a student of the lesson or its teacher asks to
// move one date; the coordinator marks it «Moved» (and adds a make-up
// lesson on the card) or declines.

type Result = { ok: true } | { ok: false; error: string }
const UUID_RE = /^[0-9a-f-]{36}$/i
const MISSING = /move_requests|relation|does not exist/i

function refresh() {
  revalidatePath('/school')
  revalidatePath('/student/lessons')
  revalidatePath('/tutor/schedule')
}

export async function requestMove(slotId: string, date: string, reason: string, wish: string): Promise<Result> {
  const me = await getCurrentProfile()
  if (!me || !UUID_RE.test(slotId) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return { ok: false, error: 'Не вдалося надіслати.' }
  const slot = await loadSlot(slotId)
  if (!slot) return { ok: false, error: 'Цього уроку вже немає в розкладі.' }
  const byRole = slot.tutorId === me.user.id ? 'teacher' : slot.memberIds.includes(me.user.id) ? 'student' : null
  if (!byRole) return { ok: false, error: 'Це не ваш урок.' }
  if (date < kyivDate(new Date()) || !upcoming([slot], new Date(), 60).some(o => o.date === date)) return { ok: false, error: 'Цієї дати немає в розкладі.' }
  const text = cleanMoveRequest({ reason, wish })
  if ('error' in text) return { ok: false, error: text.error }
  const { error } = await createAdminClient().from('move_requests').insert({
    slot_id: slotId, occurs_on: date, requested_by: me.user.id, by_role: byRole, reason: text.reason, wish: text.wish,
  })
  if (error) {
    if (/duplicate|unique/i.test(error.message)) return { ok: false, error: 'Ви вже надіслали запит на цей урок.' }
    return { ok: false, error: MISSING.test(error.message) ? 'Спершу запустіть міграцію 163.' : 'Не вдалося надіслати. Спробуйте ще раз.' }
  }
  refresh()
  return { ok: true }
}

/** The coordinator's answer: «moved» marks the lesson Moved and closes every
 *  open request for that date; «declined» closes this one. */
export async function resolveMoveRequest(id: string, answer: 'moved' | 'declined'): Promise<Result> {
  const me = await getCurrentProfile()
  if (!me || !canManageStudentGroups(me.role)) return { ok: false, error: 'Немає доступу.' }
  if (!UUID_RE.test(id) || (answer !== 'moved' && answer !== 'declined')) return { ok: false, error: 'Невідомий запит.' }
  const admin = createAdminClient()
  const { data: req } = await admin.from('move_requests').select('id, slot_id, occurs_on, status').eq('id', id).maybeSingle()
  if (!req || req.status !== 'new') return { ok: false, error: 'На цей запит уже відповіли.' }
  const done = { status: answer, handled_by: me.user.id, handled_at: new Date().toISOString() }
  if (answer === 'moved') {
    const m = await setLessonMoved(req.slot_id as string, req.occurs_on as string, true)
    if (!m.ok) return m
    await admin.from('move_requests').update(done).eq('slot_id', req.slot_id).eq('occurs_on', req.occurs_on).eq('status', 'new')
  } else {
    const { error } = await admin.from('move_requests').update(done).eq('id', id)
    if (error) return { ok: false, error: 'Не вдалося зберегти.' }
  }
  refresh()
  return { ok: true }
}
