import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'
import { studentNames } from '@/lib/student-groups/server'
import { CURRENCIES, type Currency, type RateRow } from './rates-core'

// Rate / price history of a group or an individual (162). Service role;
// callers check the role (coordinators / admins).

export type RateTarget = 'group' | 'student'

/** Oldest first; null before 162. */
export async function loadRates(target: RateTarget, id: string): Promise<RateRow[] | null> {
  const { data, error } = await createAdminClient()
    .from('lesson_rates')
    .select('effective_from, teacher_rate, client_price, currency, set_by, created_at')
    .eq(target === 'group' ? 'group_id' : 'student_id', id)
    .order('effective_from')
  if (error) return null
  const names = await studentNames([...new Set((data ?? []).map(r => r.set_by as string | null).filter((x): x is string => !!x))])
  return (data ?? []).map(r => ({
    from: r.effective_from as string,
    teacherRate: r.teacher_rate === null ? null : Number(r.teacher_rate),
    clientPrice: r.client_price === null ? null : Number(r.client_price),
    currency: ((CURRENCIES as readonly string[]).includes(r.currency as string) ? r.currency : 'UAH') as Currency,
    setBy: r.set_by ? (names.get(r.set_by as string)?.name ?? null) : null,
    createdAt: r.created_at as string,
  }))
}
