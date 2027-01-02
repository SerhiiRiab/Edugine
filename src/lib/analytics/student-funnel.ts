import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'

// The student competency-map funnel (092) for the school cabinet: distinct
// people per step over a period. Visitors are counted by cookie id (anyone
// who opened /test/<slug>), the rest by student id.

export interface FunnelStep { key: string; label: string; count: number }

const STEPS: { key: string; label: string; event: string; by: 'visitor' | 'user' }[] = [
  { key: 'viewed', label: 'Відкрили посилання на тест', event: 'test_page_viewed', by: 'visitor' },
  { key: 'registered', label: 'Зареєструвалися', event: 'student_registered', by: 'user' },
  { key: 'started', label: 'Почали тест', event: 'test_started', by: 'user' },
  { key: 'finished', label: 'Завершили тест', event: 'test_finished', by: 'user' },
  { key: 'map', label: 'Відкрили свою карту', event: 'map_viewed', by: 'user' },
  { key: 'trial', label: 'Попросили пробний урок', event: 'trial_requested', by: 'user' },
]

/** null when 092 isn't applied (or the read fails). */
export async function loadStudentFunnel(days: number | null): Promise<FunnelStep[] | null> {
  const admin = createAdminClient()
  const since = days ? new Date(Date.now() - days * 86400000).toISOString() : null
  try {
    const counts = await Promise.all(STEPS.map(async step => {
      const ids = new Set<string>()
      for (let from = 0; ; from += 1000) {
        let q = admin.from('product_events').select('user_id, props').eq('event', step.event)
        if (since) q = q.gte('created_at', since)
        const { data, error } = await q.range(from, from + 999)
        if (error) throw new Error(error.message)
        for (const r of data ?? []) {
          const id = step.by === 'visitor' ? (r.props as { visitor?: string } | null)?.visitor : r.user_id
          if (id) ids.add(id)
        }
        if (!data || data.length < 1000) break
      }
      return ids.size
    }))

    let trialQ = admin.from('trial_requests').select('student_id').in('status', ['scheduled', 'done'])
    if (since) trialQ = trialQ.gte('created_at', since)
    const { data: booked } = await trialQ

    // Stage 4 (135): results after the trial lesson. Left out before 135.
    let resQ = admin.from('trial_results').select('student_id, first_viewed_at, response')
    if (since) resQ = resQ.gte('sent_at', since)
    const { data: results, error: resError } = await resQ.limit(10000)
    const people = (pick: (r: { first_viewed_at: string | null; response: string | null }) => boolean) =>
      new Set((results ?? []).filter(pick).map(r => r.student_id)).size

    return [
      ...STEPS.map((s, i) => ({ key: s.key, label: s.label, count: counts[i] })),
      { key: 'booked', label: 'Пробний призначено', count: new Set((booked ?? []).map(b => b.student_id)).size },
      ...(resError ? [] : [
        { key: 'result_sent', label: 'Отримали результат пробного', count: people(() => true) },
        { key: 'result_opened', label: 'Відкрили результат', count: people(r => !!r.first_viewed_at) },
        { key: 'result_answered', label: 'Хочуть записатися чи дзвінок', count: people(r => r.response === 'enroll' || r.response === 'call') },
      ]),
    ]
  } catch (e) {
    console.error('[loadStudentFunnel]', e instanceof Error ? e.message : e)
    return null
  }
}
