import { redirect } from 'next/navigation'
import { getCurrentProfile } from '@/lib/auth/current-profile'
import { canManageStudentGroups } from '@/lib/auth/roles'
import { createAdminClient } from '@/lib/supabase/admin'
import { loadAllGroups } from '@/lib/student-groups/server'
import { staffList } from '@/lib/tutor/access'
import { loadNotHeld, loadOccurrences, loadSlots, scheduleLessonOptions } from '@/lib/schedule/server'
import { NotHeld } from '@/components/schedule/not-held'
import { loadPlans, occKey, targetKey } from '@/lib/schedule/plan'
import { loadSchoolProgramOptions } from '@/lib/trial/result-server'
import { loadTrialLessons } from '@/lib/schedule/trials'
import { kyivDate, pauseActive } from '@/lib/schedule/core'
import { SchedulePlans, type PlanDateRow, type PlanTargetRow } from '@/components/school/schedule-plans'
import { ScheduleManager } from '@/components/school/schedule-manager'

export const dynamic = 'force-dynamic'

// Timetable (146): coordinators and admins set weekly slots and one-off
// lessons for a group or a student, with the teacher.
export default async function SchoolSchedulePage() {
  const me = await getCurrentProfile()
  if (!me || !canManageStudentGroups(me.role)) redirect('/school')
  const [slots, groups, { data: students }] = await Promise.all([
    loadSlots({ all: true }),
    loadAllGroups(),
    createAdminClient().from('profiles').select('id, full_name, email, student_status').eq('role', 'student').order('full_name').limit(2000),
  ])
  const occ = slots ? await loadOccurrences(slots) : []
  const [{ plans, planned }, programs, lessons, notHeld] = await Promise.all([
    loadPlans(slots ?? [], occ, { suggestions: false }),
    loadSchoolProgramOptions(),
    occ.length ? scheduleLessonOptions(me) : Promise.resolve([]),
    slots ? loadNotHeld(slots) : Promise.resolve([]),
  ])
  const seen = new Set<string>()
  const targets: PlanTargetRow[] = []
  for (const s of slots ?? []) {
    const key = targetKey(s)
    if (seen.has(key)) continue
    seen.add(key)
    const p = plans.get(key)?.program
    targets.push({
      key, target: s.groupId ? 'group' : 'student', targetId: key, name: s.target.replace(/^Group «(.*)»$/, '$1'),
      programId: p?.id ?? null,
      paused: pauseActive(s.pause, kyivDate(new Date())) && !s.pause?.from.startsWith('0000'),
      pausedUntil: s.pause?.until ?? null,
      progress: p ? (p.step.nextId ? `Next: lesson ${p.step.position} of ${p.step.total} — ${p.nextTitle ?? 'Lesson'} · ${p.step.done} done${p.step.skipped ? ` · ${p.step.skipped} skipped` : ''}` : `All ${p.step.total} lessons done`) : null,
    })
  }
  const byId = new Map((slots ?? []).map(s => [s.id, s]))
  const when = (iso: string) => new Date(iso).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Kyiv' })
  const dates: PlanDateRow[] = occ.map(o => {
    const s = byId.get(o.slotId)!
    return { slotId: o.slotId, date: o.date, at: o.start, end: o.end, moved: !!o.cancelled, when: when(o.start), name: s.target.replace(/^Group «(.*)»$/, '$1'), group: !!s.groupId, tutor: s.tutorName, plannedId: planned.get(occKey(o.slotId, o.date))?.id ?? null, programNext: plans.get(targetKey(s))?.program?.nextTitle ?? null }
  })
  for (const t of await loadTrialLessons({})) {
    dates.push({ slotId: `trial-${t.id}`, date: '', at: t.start, end: t.end, when: when(t.start), name: t.studentName, group: false, tutor: t.tutorName, plannedId: null, programNext: null, trial: true })
  }
  dates.sort((a, b) => a.at.localeCompare(b.at))
  const tutors = await staffList([...(slots ?? []).map(s => s.tutorId), ...groups.map(g => g.tutorId)])
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Schedule</h1>
        <p className="text-sm text-slate-500 mt-1">
          Weekly lessons («Mon 15:00–16:00») or a one-off lesson for a group or a student. Kyiv time. The teacher sees them in their Schedule and starts the lesson there — the group or student is invited at once.
        </p>
      </div>
      <NotHeld staff rows={notHeld.map(o => {
        const sl = (slots ?? []).find(x => x.id === o.slotId)!
        return { slotId: o.slotId, date: o.date, when: new Date(o.start).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Kyiv' }), name: sl.target.replace(/^Group «(.*)»$/, '$1'), group: !!sl.groupId, tutor: sl.tutorName }
      })} />
      {slots === null ? (
        <p className="text-sm text-slate-500">Available once migration 146 has been run.</p>
      ) : (
        <ScheduleManager
          slots={slots}
          groups={groups.map(g => ({ id: g.id, name: g.name, tutorId: g.tutorId, members: g.members.length }))}
          students={(students ?? []).filter(s => s.student_status !== 'left').map(s => ({ id: s.id as string, name: (s.full_name as string | null) || (s.email as string | null) || 'Student' }))}
          tutors={tutors.filter(t => t.school).map(t => ({ id: t.id, name: t.name }))}
        />
      )}
      {slots !== null && (
        <SchedulePlans targets={targets} dates={dates} programs={programs.map(p => ({ id: p.id, title: `${p.title} (${p.lessonCount})` }))} lessons={lessons} />
      )}
    </div>
  )
}
