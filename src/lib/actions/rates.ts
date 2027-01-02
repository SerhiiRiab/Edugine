'use server'

import { revalidatePath } from 'next/cache'
import { getCurrentProfile } from '@/lib/auth/current-profile'
import { canManageStudentGroups } from '@/lib/auth/roles'
import { createAdminClient } from '@/lib/supabase/admin'
import { kyivDate } from '@/lib/schedule/core'
import { parseAmount, rateProblem, type RateInput } from '@/lib/school/rates-core'

// Teacher's rate and the client's price (stage 15б, 162): coordinators /
// admins add a change from a date (today or later); a second change on the
// same date replaces that date's row. Past rows are never touched.

type Result = { ok: true } | { ok: false; error: string }
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function setLessonRate(target: 'group' | 'student', targetId: string, input: RateInput): Promise<Result> {
  const me = await getCurrentProfile()
  if (!me || !canManageStudentGroups(me.role)) return { ok: false, error: 'Немає доступу.' }
  if ((target !== 'group' && target !== 'student') || !UUID_RE.test(targetId)) return { ok: false, error: 'Оберіть групу або студента.' }
  const problem = rateProblem(input, kyivDate(new Date()))
  if (problem) return { ok: false, error: problem }
  const admin = createAdminClient()
  const col = target === 'group' ? 'group_id' : 'student_id'
  const { error: delError } = await admin.from('lesson_rates').delete().eq(col, targetId).eq('effective_from', input.from)
  if (delError) return { ok: false, error: /lesson_rates|relation/i.test(delError.message) ? 'Спершу запустіть міграцію 162.' : 'Не вдалося зберегти.' }
  const { error } = await admin.from('lesson_rates').insert({
    [col]: targetId,
    effective_from: input.from,
    teacher_rate: parseAmount(input.teacherRate),
    client_price: parseAmount(input.clientPrice),
    currency: input.currency,
    set_by: me.user.id,
  })
  if (error) return { ok: false, error: 'Не вдалося зберегти.' }
  revalidatePath(target === 'group' ? `/school/groups/${targetId}` : `/school/groups/student/${targetId}`)
  return { ok: true }
}
