import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'
import { loadAllGroups } from '@/lib/student-groups/server'
import { loadCompanyLinks } from '@/lib/school/companies'
import { companyPeople } from '@/lib/school/companies-core'
import { loadSlots } from '@/lib/schedule/server'
import { addDays, kyivDate, pastOccurrences, pausedOn } from '@/lib/schedule/core'
import { suggestLevel } from '@/lib/trial/result-core'
import { closedSkills, pct, type HrEmployee, type HrPeriod } from './report-core'

// The company HR report (stage 16). Service role; the caller has checked
// that the viewer is this company's HR (or school staff).

const chunk = <T,>(a: T[], n = 200) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n))

async function inIds<R>(table: string, cols: string, col: string, ids: string[], extra?: (q: any) => any): Promise<R[]> { // eslint-disable-line @typescript-eslint/no-explicit-any
  const admin = createAdminClient()
  const out: R[] = []
  for (const part of chunk(ids)) {
    let q = admin.from(table).select(cols).in(col, part)
    if (extra) q = extra(q)
    const { data, error } = await q.limit(20000)
    if (!error && data) out.push(...(data as R[]))
  }
  return out
}

export async function loadCompanyReport(companyId: string, days: HrPeriod, now = new Date()): Promise<HrEmployee[]> {
  const groups = await loadAllGroups()
  const links = await loadCompanyLinks(groups)
  const people = companyPeople(links, companyId)
  const ids = people.all
  if (!ids.length) return []
  const today = kyivDate(now)
  const fromDate = addDays(today, -days)
  const since = new Date(now.getTime() - days * 86400000).toISOString()

  const [profiles, slots, moved, results, homework, hwSessions, states, nodes, history, trials] = await Promise.all([
    inIds<{ id: string; full_name: string | null; email: string | null }>('profiles', 'id, full_name, email', 'id', ids),
    loadSlots({ all: true }),
    createAdminClient().from('schedule_lessons').select('slot_id, occurs_on').eq('cancelled', true).gte('occurs_on', fromDate).limit(20000),
    inIds<{ student_id: string; session_id: string; homework_id: string | null; correct: number | null; total: number | null; recorded_at: string }>(
      'live_lesson_results', 'student_id, session_id, homework_id, correct, total, recorded_at', 'student_id', ids, q => q.gte('recorded_at', since)),
    inIds<{ id: string; student_id: string | null; created_at: string; cancelled_at: string | null }>(
      'homework', 'id, student_id, created_at, cancelled_at', 'student_id', ids, q => q.is('cancelled_at', null).gte('created_at', since)),
    inIds<{ student_id: string; homework_id: string; status: string }>(
      'sessions', 'student_id, homework_id, status', 'student_id', ids, q => q.not('homework_id', 'is', null).eq('status', 'finished')),
    inIds<{ student_id: string; node_code: string; state: string }>('student_node_states', 'student_id, node_code, state', 'student_id', ids),
    createAdminClient().from('map_nodes').select('code, level').limit(2000),
    inIds<{ student_id: string; code: string; state: string; prev_state: string | null; created_at: string }>(
      'student_map_history', 'student_id, code, state, prev_state, created_at', 'student_id', ids, q => q.eq('scope', 'node')),
    inIds<{ student_id: string; level: string | null; created_at: string }>('trial_results', 'student_id, level, created_at', 'student_id', ids),
  ])

  const movedSet = new Set((moved.data ?? []).map(m => `${m.slot_id}:${m.occurs_on}`))
  const levelOf = new Map((nodes.data ?? []).map(n => [n.code as string, n.level as string]))
  const allSlots = slots ?? []

  return ids.map(id => {
    const p = profiles.find(x => x.id === id)
    const myGroups = groups.filter(g => g.companyId === companyId && g.members.some(m => m.id === id))
    const learns = [...myGroups.map(g => `Група «${g.name}»`), ...(people.individual.includes(id) ? ['Індивідуально'] : [])]
    // Lessons planned in the period: their slots' past dates, not moved, not paused.
    const mySlots = allSlots.filter(s => s.memberIds.includes(id))
    const planned = pastOccurrences(mySlots, now, days)
      .filter(o => !movedSet.has(`${o.slotId}:${o.date}`) && !pausedOn(o.date, mySlots.find(s => s.id === o.slotId)?.pause))
      .length
    const mine = results.filter(r => r.student_id === id)
    const attended = new Set(mine.filter(r => !r.homework_id).map(r => r.session_id)).size
    const given = homework.filter(h => h.student_id === id)
    const doneIds = new Set(hwSessions.filter(s => s.student_id === id && given.some(h => h.id === s.homework_id)).map(s => s.homework_id))
    const hwRes = mine.filter(r => r.homework_id && doneIds.has(r.homework_id))
    const right = hwRes.reduce((n, r) => n + (r.correct ?? 0), 0)
    const total = hwRes.reduce((n, r) => n + (r.total ?? 0), 0)
    const myStates = states.filter(s => s.student_id === id).map(s => ({ level: levelOf.get(s.node_code) ?? '', state: s.state }))
    const myHistory = history.filter(h => h.student_id === id)
    // Level at the start: the trial lesson result, else the map right after the first test.
    const firstTrial = trials.filter(t => t.student_id === id && t.level).sort((a, b) => a.created_at.localeCompare(b.created_at))[0]
    let levelStart = firstTrial?.level ?? null
    if (!levelStart && myHistory.length) {
      const first = myHistory.reduce((m, h) => (h.created_at < m ? h.created_at : m), myHistory[0].created_at)
      const firstDay = first.slice(0, 10)
      const early = new Map<string, string>()
      for (const h of [...myHistory].sort((a, b) => a.created_at.localeCompare(b.created_at))) if (h.created_at.slice(0, 10) === firstDay) early.set(h.code, h.state)
      levelStart = suggestLevel([...early].map(([code, state]) => ({ level: levelOf.get(code) ?? '', state })))
    }
    return {
      id,
      name: p?.full_name || p?.email || 'Співробітник',
      learns,
      lessons: { planned, attended },
      homework: { given: given.length, done: doneIds.size, score: pct(right, total) },
      levelStart,
      levelNow: myStates.length ? suggestLevel(myStates) : null,
      skills: {
        known: myStates.filter(s => s.state === 'knows').length,
        closed: closedSkills(myHistory.map(h => ({ code: h.code, state: h.state, prevState: h.prev_state, at: h.created_at })), since),
      },
    }
  }).sort((a, b) => a.name.localeCompare(b.name))
}
