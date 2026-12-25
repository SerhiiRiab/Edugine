import { redirect } from 'next/navigation'
import { getCurrentProfile } from '@/lib/auth/current-profile'
import { canManageStudentGroups } from '@/lib/auth/roles'
import { createAdminClient } from '@/lib/supabase/admin'
import { companyOptions, loadCompanyLinks } from '@/lib/school/companies'
import { companiesOf, matchesCompanies } from '@/lib/school/companies-core'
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
const VIEWS = [
  { id: 'days', label: 'Next two weeks' },
  { id: 'week', label: 'Every week' },
  { id: 'groups', label: 'Groups and students' },
  { id: 'add', label: '+ Add to schedule' },
] as const
type View = typeof VIEWS[number]['id']

// Built for a big school (owner, 2026-12-25: «100 groups»): one section at a
// time (tabs) and a filter — name, teacher, company — that scopes them all.
export default async function SchoolSchedulePage({ searchParams }: { searchParams: Promise<{ view?: string; q?: string; tutor?: string; company?: string }> }) {
  const me = await getCurrentProfile()
  if (!me || !canManageStudentGroups(me.role)) redirect('/school')
  const sp = await searchParams
  const view: View = (VIEWS.find(v => v.id === sp.view)?.id) ?? 'days'
  const q = (sp.q ?? '').trim().toLowerCase()
  const tutorF = sp.tutor ?? 'all'
  const companyF = sp.company ?? 'all'
  const [allSlots, groups, { data: students }, companies] = await Promise.all([
    loadSlots({ all: true }),
    loadAllGroups(),
    createAdminClient().from('profiles').select('id, full_name, email, student_status').eq('role', 'student').order('full_name').limit(2000),
    companyOptions(),
  ])
  const links = await loadCompanyLinks(groups)
  const groupCompany = new Map(groups.map(g => [g.id, g.companyId ?? null]))
  // A group matches by its own company, else by its members'; a student by theirs.
  const companyMatch = (ids: string[], groupId?: string | null) => {
    const gc = groupId ? groupCompany.get(groupId) : null
    return matchesCompanies(gc ? [gc] : [...new Set(ids.flatMap(id => companiesOf(links, id)))], companyF)
  }
  const filtering = !!q || tutorF !== 'all' || companyF !== 'all'
  const slots = allSlots && allSlots.filter(s =>
    (!q || `${s.target} ${s.tutorName ?? ''}`.toLowerCase().includes(q)) &&
    (tutorF === 'all' || (tutorF === 'none' ? !s.tutorId : s.tutorId === tutorF)) &&
    companyMatch(s.groupId ? s.memberIds : s.studentId ? [s.studentId] : [], s.groupId))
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
  for (const t of (await loadTrialLessons({})).filter(t => (!q || `${t.studentName} ${t.tutorName ?? ''}`.toLowerCase().includes(q)) && (tutorF === 'all' || t.tutorId === tutorF) && companyMatch([t.studentId]))) {
    dates.push({ slotId: `trial-${t.id}`, date: '', at: t.start, end: t.end, when: when(t.start), name: t.studentName, group: false, tutor: t.tutorName, plannedId: null, programNext: null, trial: true })
  }
  dates.sort((a, b) => a.at.localeCompare(b.at))
  const tutors = await staffList([...(allSlots ?? []).map(s => s.tutorId), ...groups.map(g => g.tutorId)])
  const href = (v: View) => `/school/schedule?${new URLSearchParams({ view: v, ...(sp.q ? { q: sp.q } : {}), ...(tutorF !== 'all' ? { tutor: tutorF } : {}), ...(companyF !== 'all' ? { company: companyF } : {}) })}`
  const field = 'rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm'
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-black tracking-tight text-slate-900">Schedule</h1>
        <p className="text-sm text-slate-500 mt-1">
          Weekly lessons or one-off lessons for a group or a student, Kyiv time. The teacher starts them from their Schedule; the group or student is invited at once.
        </p>
      </div>
      <NotHeld staff collapse rows={notHeld.map(o => {
        const sl = byId.get(o.slotId)!
        return { slotId: o.slotId, date: o.date, when: when(o.start), name: sl.target.replace(/^Group «(.*)»$/, '$1'), group: !!sl.groupId, tutor: sl.tutorName }
      })} />
      {allSlots === null ? (
        <p className="text-sm text-slate-500">Available once migration 146 has been run.</p>
      ) : (
        <>
          <div className="sticky top-14 z-20 -mx-1 space-y-3 rounded-2xl bg-slate-50/90 px-1 py-2 backdrop-blur md:top-0">
            <nav className="flex gap-1 overflow-x-auto rounded-full bg-white p-1 ring-1 ring-slate-200/80 text-sm w-fit max-w-full">
              {VIEWS.map(v => (
                <a key={v.id} href={href(v.id)} className={`whitespace-nowrap rounded-full px-3.5 py-1.5 font-medium ${view === v.id ? 'bg-violet-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'}`}>{v.label}</a>
              ))}
            </nav>
            {view !== 'add' && (
              <form method="get" className="flex flex-wrap items-center gap-2">
                <input type="hidden" name="view" value={view} />
                <input type="search" name="q" defaultValue={sp.q ?? ''} placeholder="Group, student or teacher" className={`${field} w-64`} />
                <select name="tutor" defaultValue={tutorF} aria-label="Teacher" className={field}>
                  <option value="all">All teachers</option>
                  {tutors.filter(t => t.school).map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
                {companies.length > 0 && (
                  <select name="company" defaultValue={companyF} aria-label="Company" className={field}>
                    <option value="all">All companies</option>
                    <option value="none">Private clients</option>
                    {companies.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                )}
                <button type="submit" className="rounded-xl bg-slate-800 px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-900">Show</button>
                {filtering && <a href={`/school/schedule?view=${view}`} className="text-sm text-slate-500 hover:text-slate-800">Reset</a>}
                <span className="text-sm text-slate-400">{targets.length} group{targets.length === 1 ? '' : 's'} / student{targets.length === 1 ? '' : 's'}</span>
              </form>
            )}
          </div>
          {(view === 'add' || view === 'week') && (
            <ScheduleManager
              part={view}
              slots={slots ?? []}
              groups={groups.map(g => ({ id: g.id, name: g.name, tutorId: g.tutorId, members: g.members.length }))}
              students={(students ?? []).filter(s => s.student_status !== 'left').map(s => ({ id: s.id as string, name: (s.full_name as string | null) || (s.email as string | null) || 'Student' }))}
              tutors={tutors.filter(t => t.school).map(t => ({ id: t.id, name: t.name }))}
            />
          )}
          {(view === 'days' || view === 'groups') && (
            <SchedulePlans part={view} targets={targets} dates={dates} programs={programs.map(p => ({ id: p.id, title: `${p.title} (${p.lessonCount})` }))} lessons={lessons} />
          )}
        </>
      )}
    </div>
  )
}
