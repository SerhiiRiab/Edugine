import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'
import { buildReport, type ReportResponse } from './report-core'

type Admin = ReturnType<typeof createAdminClient>

/** Supabase caps a select at 1000 rows: page through. */
export async function all<T>(query: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const out: T[] = []
  const size = 1000
  for (let from = 0; ; from += size) {
    const { data, error } = await query(from, from + size - 1)
    if (error) throw new Error(error.message)
    out.push(...(data ?? []))
    if (!data || data.length < size) return out
  }
}

/** The whole report. Caller checks the role. null when 089 isn't applied. */
export async function loadReport(admin: Admin = createAdminClient()) {
  try {
    const [clusters, items, states, history, responses] = await Promise.all([
      all((f, t) => admin.from('map_clusters').select('code, name, level, check_method, position').range(f, t)),
      all((f, t) => admin.from('map_items').select('item_code, cluster_code, kind, active, position').range(f, t)),
      all((f, t) => admin.from('student_cluster_states').select('student_id, cluster_code, state, provisional, contradiction').range(f, t)),
      all((f, t) => admin.from('student_map_history').select('student_id, scope, code, state, prev_state, source').eq('scope', 'cluster').in('source', ['lesson', 'tutor']).range(f, t)),
      all<ReportResponse>((f, t) => admin.from('item_responses').select('student_id, item_code, cluster_code, mechanic_id, answer_raw, auto_correct').not('item_code', 'is', null).range(f, t)),
    ])
    return {
      ...buildReport({ clusters, items, states, history, responses }),
      students: new Set(states.map(s => s.student_id)).size,
    }
  } catch (e) {
    console.error('[loadReport]', e instanceof Error ? e.message : e)
    return null
  }
}
