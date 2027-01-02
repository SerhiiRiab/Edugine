import { redirect } from 'next/navigation'
import { getCurrentProfile } from '@/lib/auth/current-profile'
import { canUseTutorCabinet } from '@/lib/auth/roles'
import { loadNotHeld, loadOccurrences, loadSlots, scheduleLessonOptions } from '@/lib/schedule/server'
import { NotHeld } from '@/components/schedule/not-held'
import { studentNames } from '@/lib/student-groups/server'
import { loadPlans, occKey, targetKey } from '@/lib/schedule/plan'
import { loadTrialLessons } from '@/lib/schedule/trials'
import type { SlotView } from '@/lib/schedule/server'
import { kyivDate } from '@/lib/schedule/core'
import { myMoveRequests } from '@/lib/schedule/move-requests'
import { ScheduleLessonCard, type ScheduleCardData } from '@/components/tutor/schedule-lesson-card'

export const dynamic = 'force-dynamic'

// The teacher's timetable (146): their lessons of the next two weeks, set by
// the school. «Start» opens the lesson with the group / student invited.
export default async function TutorSchedulePage() {
  const me = await getCurrentProfile()
  if (!me || !canUseTutorCabinet(me.role)) redirect('/login')
  const now = new Date()
  const [realSlots, trials] = await Promise.all([loadSlots({ tutorId: me.user.id }), loadTrialLessons({ tutorId: me.user.id }, now)])
  // Trial lessons ride along as one-off pseudo slots (id «trial-…»): same
  // card, suggestions from the student's map; Start = startTrialLesson.
  const trialSlots: SlotView[] = trials.map(t => ({
    id: `trial-${t.id}`, weekday: 0, startTime: '', endTime: '', startsOn: null, endsOn: null,
    groupId: null, studentId: t.studentId, tutorId: me.user.id, target: t.studentName, tutorName: null, memberIds: [t.studentId], pause: null,
  }))
  const slots = realSlots === null && !trials.length ? null : [...(realSlots ?? []), ...trialSlots]
  const list = [
    ...(realSlots ? await loadOccurrences(realSlots, now) : []),
    ...trials.map(t => ({ slotId: `trial-${t.id}`, date: kyivDate(new Date(t.start)), start: t.start, end: t.end })),
  ].sort((a, b) => a.start.localeCompare(b.start))
  const [options, names, { plans, planned, info }, notHeld, asked] = await Promise.all([
    list.length ? scheduleLessonOptions(me) : Promise.resolve([]),
    studentNames([...new Set((slots ?? []).flatMap(s => s.memberIds))]),
    loadPlans(slots ?? [], list, { viewerId: me.user.id }),
    realSlots ? loadNotHeld(realSlots, now) : Promise.resolve([]),
    myMoveRequests(me.user.id, kyivDate(now)),
  ])
  const byId = new Map((slots ?? []).map(s => [s.id, s]))
  const cards: ScheduleCardData[] = list.map(o => {
    const s = byId.get(o.slotId)!
    const trialId = o.slotId.startsWith('trial-') ? o.slotId.slice(6) : null
    const plan = plans.get(targetKey(s)) ?? null
    return { ...o, trialId, target: s.target, group: !!s.groupId, members: s.memberIds.map(id => names.get(id)?.name ?? 'Student'), plan: plan && trialId ? { ...plan, program: null } : plan, planned: planned.get(occKey(o.slotId, o.date)) ?? null, info: Object.fromEntries(info), moveStatus: asked.get(`${o.slotId}:${o.date}`) ?? null }
  })
  const days = new Map<string, ScheduleCardData[]>()
  for (const c of cards) { const d = kyivDate(new Date(c.start)); days.set(d, [...(days.get(d) ?? []), c]) }
  const dayLabel = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Schedule</h1>
        <p className="text-sm text-slate-500 mt-1">Your lessons for the next two weeks (Kyiv time). The school sets the timetable. Pick a lesson and press Start — the students are invited at once.</p>
      </div>
      <NotHeld staff={false} rows={notHeld.map(o => {
        const sl = (realSlots ?? []).find(x => x.id === o.slotId)!
        return { slotId: o.slotId, date: o.date, when: new Date(o.start).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Kyiv' }), name: sl.target, group: !!sl.groupId, tutor: null }
      })} />
      {slots === null ? (
        <p className="text-sm text-slate-500">The schedule isn’t set up yet.</p>
      ) : cards.length === 0 ? (
        <div className="rounded-3xl bg-white p-8 text-center ring-1 ring-slate-200/80">
          <p className="font-semibold text-slate-800">No lessons in your schedule</p>
          <p className="text-sm text-slate-500 mt-1">When the school adds your lessons, they appear here.</p>
        </div>
      ) : (
        [...days].map(([d, list]) => (
          <section key={d} className="space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">{dayLabel(d)}</h2>
            {list.map(c => <ScheduleLessonCard key={`${c.slotId}-${c.date}-${c.start}-${c.cancelled ? 'x' : ''}-${c.plan?.program?.step.nextId ?? ''}-${c.planned?.id ?? ''}`} card={c} options={options} />)}
          </section>
        ))
      )}
    </div>
  )
}
