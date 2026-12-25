import { redirect } from 'next/navigation'
import { getCurrentProfile } from '@/lib/auth/current-profile'
import { canUseTutorCabinet } from '@/lib/auth/roles'
import { loadSlots, scheduleLessonOptions } from '@/lib/schedule/server'
import { upcoming } from '@/lib/schedule/core'
import { studentNames } from '@/lib/student-groups/server'
import { loadPlans, occKey, targetKey } from '@/lib/schedule/plan'
import { ScheduleLessonCard, type ScheduleCardData } from '@/components/tutor/schedule-lesson-card'

export const dynamic = 'force-dynamic'

// The teacher's timetable (146): their lessons of the next two weeks, set by
// the school. «Start» opens the lesson with the group / student invited.
export default async function TutorSchedulePage() {
  const me = await getCurrentProfile()
  if (!me || !canUseTutorCabinet(me.role)) redirect('/login')
  const slots = await loadSlots({ tutorId: me.user.id })
  const now = new Date()
  const list = slots ? upcoming(slots, now, 14) : []
  const [options, names, { plans, planned, info }] = await Promise.all([
    list.length ? scheduleLessonOptions(me) : Promise.resolve([]),
    studentNames([...new Set((slots ?? []).flatMap(s => s.memberIds))]),
    loadPlans(slots ?? [], list, { viewerId: me.user.id }),
  ])
  const byId = new Map((slots ?? []).map(s => [s.id, s]))
  const cards: ScheduleCardData[] = list.map(o => {
    const s = byId.get(o.slotId)!
    return { ...o, target: s.target, group: !!s.groupId, members: s.memberIds.map(id => names.get(id)?.name ?? 'Student'), plan: plans.get(targetKey(s)) ?? null, planned: planned.get(occKey(o.slotId, o.date)) ?? null, info: Object.fromEntries(info) }
  })
  const days = new Map<string, ScheduleCardData[]>()
  for (const c of cards) days.set(c.date, [...(days.get(c.date) ?? []), c])
  const dayLabel = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-black tracking-tight text-slate-900">Schedule</h1>
        <p className="text-sm text-slate-500 mt-1">Your lessons for the next two weeks (Kyiv time). The school sets the timetable. Pick a lesson and press Start — the students are invited at once.</p>
      </div>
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
            {list.map(c => <ScheduleLessonCard key={`${c.slotId}-${c.date}-${c.plan?.program?.step.nextId ?? ''}-${c.planned?.id ?? ''}`} card={c} options={options} />)}
          </section>
        ))
      )}
    </div>
  )
}
