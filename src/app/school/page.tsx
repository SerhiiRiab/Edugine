import Link from 'next/link'
import { ArrowRight, CalendarDays, CalendarClock, AlertTriangle, Sparkles, PhoneCall, User, UserPlus, Users } from 'lucide-react'
import { requireRole } from '@/lib/auth/current-profile'
import { createAdminClient } from '@/lib/supabase/admin'
import { canManageSchoolTutors, canUseSchoolCabinet } from '@/lib/auth/roles'
import { loadStudentFunnel } from '@/lib/analytics/student-funnel'
import { loadTrialRequests } from '@/lib/trial/server'
import { loadSchoolResults } from '@/lib/trial/result-server'
import { loadNotHeld, loadOccurrences, loadSlots } from '@/lib/schedule/server'
import { loadOpenMoveRequests } from '@/lib/schedule/move-requests'
import { MoveRequestsInbox, type MoveInboxRow } from '@/components/school/move-requests-inbox'
import { loadTrialLessons } from '@/lib/schedule/trials'
import { kyivDate, kyivToUtc } from '@/lib/schedule/core'
import { NotHeld } from '@/components/schedule/not-held'
import { StudentFunnel } from './student-funnel'

export const dynamic = 'force-dynamic'

const PERIODS = [7, 30, 0] as const
const time = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Kyiv' })
const when = (iso: string) => new Date(iso).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Kyiv' })

// «Today», the coordinator's inbox (stage 15а, owner 2027-01-02): trial
// lessons first — new requests, who waits for a call, trials today — with a
// button to the full trials page (no menu item of its own); then lessons
// that didn't take place, today's lessons of the school, the funnel.
// Requests to move a lesson (15є) come right after the trial lessons.
export default async function SchoolHomePage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const daysParam = Number((await searchParams).days ?? 30)
  const days = (PERIODS as readonly number[]).includes(daysParam) ? daysParam : 30
  const me = await requireRole(canUseSchoolCabinet)
  const now = new Date()
  const today = kyivDate(now)

  const [slots, trials, results, funnel, trialLessons, moveReqs] = await Promise.all([
    loadSlots({ all: true }),
    loadTrialRequests(),
    loadSchoolResults(),
    loadStudentFunnel(days || null),
    loadTrialLessons({}, now, 1),
    loadOpenMoveRequests(),
  ])
  const [occ, notHeld] = await Promise.all([
    slots ? loadOccurrences(slots, now, 1) : Promise.resolve([]),
    slots ? loadNotHeld(slots, now) : Promise.resolve([]),
  ])
  const byId = new Map((slots ?? []).map(s => [s.id, s]))
  // Admins: tutors who signed up this week and aren't marked «Englobal» yet.
  const newTutors = canManageSchoolTutors(me.role)
    ? (await createAdminClient().from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'tutor')
        .or('school_tutor.is.null,school_tutor.eq.false').gte('created_at', new Date(now.getTime() - 7 * 86400000).toISOString())).count ?? 0
    : 0
  const todayLessons = [
    ...occ.filter(o => kyivDate(new Date(o.start)) === today).map(o => {
      const s = byId.get(o.slotId)!
      return { key: `${o.slotId}-${o.date}`, start: o.start, end: o.end, name: s.target.replace(/^Group «(.*)»$/, '$1'), group: !!s.groupId, tutor: s.tutorName, moved: !!o.cancelled, trial: false }
    }),
    ...trialLessons.filter(t => kyivDate(new Date(t.start)) === today).map(t => ({ key: `trial-${t.id}`, start: t.start, end: t.end, name: t.studentName, group: false, tutor: t.tutorName, moved: false, trial: true })),
  ].sort((a, b) => a.start.localeCompare(b.start))
  const newTrials = (trials ?? []).filter(t => t.status === 'new').length
  const waiting = (results ?? []).filter(r => r.stage === 'call' || r.stage === 'enroll').length
  const hour = Number(now.toLocaleString('en-GB', { hour: 'numeric', hour12: false, timeZone: 'Europe/Kyiv' }))
  const greeting = hour < 5 ? 'Good night' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
  const name = (me.fullName ?? '').trim().split(/\s+/)[0] || 'there'

  const moveRows: MoveInboxRow[] = moveReqs.flatMap(r => {
    const s = byId.get(r.slotId)
    if (!s) return []
    const start = kyivToUtc(r.date, s.startTime.slice(0, 5))
    return [{
      id: r.id, who: r.name, byRole: r.byRole, lesson: s.target, teacher: s.tutorName,
      when: `${start.toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Kyiv' })}`,
      reason: r.reason, wish: r.wish, asked: new Date(r.createdAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Kyiv' }),
      card: s.groupId ? `/school/groups/${s.groupId}` : s.studentId ? `/school/groups/student/${s.studentId}` : null,
    }]
  })
  const todayTrials = trialLessons.filter(t => kyivDate(new Date(t.start)) === today).sort((a, b) => a.start.localeCompare(b.start))
  const waitingRows = (results ?? []).filter(r => r.stage === 'call' || r.stage === 'enroll')

  // The inbox (stage 15а): what needs the coordinator's action. Lesson
  // counts live in the list below, not in a tile.
  const stats = [
    { href: '/school/trials', label: 'New trial requests', value: newTrials, icon: Sparkles, tone: newTrials ? 'bg-lilac-100 text-lilac-700' : 'bg-slate-100 text-slate-500' },
    { href: '/school/trials', label: 'Waiting for a call', value: waiting, icon: PhoneCall, tone: waiting ? 'bg-rose-100 text-rose-700' : 'bg-slate-100 text-slate-500' },
    { href: '/school/trials', label: 'Trial lessons today', value: todayTrials.length, icon: CalendarDays, tone: todayTrials.length ? 'bg-brand-100 text-brand-700' : 'bg-slate-100 text-slate-500' },
    { href: '#move-requests', label: 'Move requests', value: moveRows.length, icon: CalendarClock, tone: moveRows.length ? 'bg-sun-100 text-sun-700' : 'bg-slate-100 text-slate-500' },
    { href: '#not-held', label: 'Didn’t take place', value: notHeld.length, icon: AlertTriangle, tone: notHeld.length ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-500' },
  ]

  return (
    <div className="space-y-8">
      <div>
        <p className="text-sm font-medium text-brand-600">{greeting}</p>
        <h1 className="text-3xl md:text-4xl font-bold text-slate-900">{name}</h1>
        <p className="text-sm text-slate-500 mt-1">{now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Kyiv' })} · What needs your attention today</p>
      </div>

      {!!newTutors && (
        <Link href="/school/admin" className="flex items-center gap-3 rounded-2xl bg-lilac-50 px-4 py-3 text-sm ring-1 ring-lilac-200 hover:bg-lilac-100">
          <UserPlus className="w-4 h-4 text-lilac-600" />
          <span className="flex-1 text-lilac-900"><b>{newTutors}</b> new tutor{newTutors === 1 ? '' : 's'} this week. Check them in the Control room.</span>
          <ArrowRight className="w-4 h-4 text-lilac-600" />
        </Link>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {stats.map(s => (
          <Link key={s.label} href={s.href} className="group rounded-3xl bg-white p-4 ring-1 ring-slate-200/80 shadow-sm hover:shadow-md hover:ring-brand-200 transition-all">
            <span className={`flex h-9 w-9 items-center justify-center rounded-2xl ${s.tone}`}><s.icon className="w-4.5 h-4.5" /></span>
            <p className="mt-3 text-3xl font-bold tabular-nums tracking-tight text-slate-900">{s.value}</p>
            <p className="text-sm text-slate-500">{s.label}</p>
          </Link>
        ))}
      </div>

      <section className="rounded-3xl bg-white p-5 ring-1 ring-slate-200/80 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 font-semibold text-slate-800"><Sparkles className="w-4 h-4 text-lilac-500" />Trial lessons</h2>
          <Link href="/school/trials" className="inline-flex items-center gap-1.5 rounded-full bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-brand-700">
            Manage trial lessons <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
        {trials === null ? (
          <p className="mt-3 text-sm text-slate-500">Not available yet: apply migrations 091_trial_requests.sql and 093_trial_tutor.sql in Supabase.</p>
        ) : !newTrials && !waitingRows.length && !todayTrials.length ? (
          <p className="mt-3 text-sm text-slate-500">Nothing to do: no new requests, nobody waiting for a call, no trial lessons today.</p>
        ) : (
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">New requests · {newTrials}</p>
              <ul className="mt-2 space-y-1.5">
                {(trials ?? []).filter(t => t.status === 'new').slice(0, 5).map(t => (
                  <li key={t.id}><Link href="/school/trials" className="flex items-center gap-2 rounded-xl bg-lilac-50 px-3 py-2 text-sm hover:bg-lilac-100">
                    <span className="min-w-0 flex-1 truncate font-medium text-slate-800">{t.studentName || t.studentEmail || 'Student'}</span>
                    <span className="shrink-0 text-xs text-slate-500">{when(t.createdAt)}</span>
                  </Link></li>
                ))}
                {!newTrials && <li className="text-sm text-slate-400">None</li>}
              </ul>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Waiting for a call · {waiting}</p>
              <ul className="mt-2 space-y-1.5">
                {waitingRows.slice(0, 5).map(r => (
                  <li key={r.id}><Link href={`/school/students/${r.studentId}`} className="flex items-center gap-2 rounded-xl bg-rose-50 px-3 py-2 text-sm hover:bg-rose-100">
                    <PhoneCall className="w-3.5 h-3.5 shrink-0 text-rose-500" />
                    <span className="min-w-0 flex-1 truncate font-medium text-slate-800">{r.studentName}</span>
                    <span className="shrink-0 text-xs text-slate-500">{r.stage === 'call' ? 'Wants a call' : 'Wants to enroll'}</span>
                  </Link></li>
                ))}
                {!waiting && <li className="text-sm text-slate-400">Nobody</li>}
              </ul>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Trial lessons today · {todayTrials.length}</p>
              <ul className="mt-2 space-y-1.5">
                {todayTrials.map(t => (
                  <li key={t.id}><Link href={`/school/students/${t.studentId}`} className="flex items-center gap-2 rounded-xl bg-brand-50 px-3 py-2 text-sm hover:bg-brand-100">
                    <span className="shrink-0 font-semibold tabular-nums text-brand-800">{time(t.start)}</span>
                    <span className="min-w-0 flex-1 truncate font-medium text-slate-800">{t.studentName}</span>
                    <span className="shrink-0 truncate text-xs text-slate-500">{t.tutorName ?? 'No teacher'}</span>
                  </Link></li>
                ))}
                {!todayTrials.length && <li className="text-sm text-slate-400">None</li>}
              </ul>
            </div>
          </div>
        )}
      </section>

      <MoveRequestsInbox rows={moveRows} />

      <div id="not-held" className="scroll-mt-6">
        <NotHeld staff collapse rows={notHeld.map(o => {
          const s = byId.get(o.slotId)!
          return { slotId: o.slotId, date: o.date, when: when(o.start), name: s.target.replace(/^Group «(.*)»$/, '$1'), group: !!s.groupId, tutor: s.tutorName }
        })} />
      </div>

      <section className="rounded-3xl bg-white p-5 ring-1 ring-slate-200/80 shadow-sm">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-slate-800">Lessons today</h2>
          <Link href="/school/schedule" className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline">Schedule <ArrowRight className="w-4 h-4" /></Link>
        </div>
        {slots === null ? (
          <p className="mt-3 text-sm text-slate-500">The schedule is available once migration 146 has been run.</p>
        ) : todayLessons.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">No lessons today.</p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100">
            {todayLessons.slice(0, 8).map(l => (
              <li key={l.key} className={`flex items-center gap-3 py-2.5 ${l.moved ? 'opacity-50' : ''}`}>
                <span className={`w-24 shrink-0 text-sm font-semibold tabular-nums ${l.moved ? 'line-through text-slate-400' : 'text-brand-800'}`}>{time(l.start)}–{time(l.end)}</span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5 truncate text-sm font-medium text-slate-800">
                    {l.group ? <Users className="w-3.5 h-3.5 text-slate-400" /> : <User className="w-3.5 h-3.5 text-slate-400" />}{l.name}
                    {l.trial && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">Trial</span>}
                    {l.moved && <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-600">Moved</span>}
                  </span>
                  <span className="block truncate text-xs text-slate-500">{l.tutor ?? 'No teacher'}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
        {todayLessons.length > 8 && (
          <Link href="/school/schedule" className="mt-2 block rounded-xl bg-slate-50 py-2 text-center text-sm font-medium text-brand-700 hover:bg-brand-50">All {todayLessons.length} lessons today →</Link>
        )}
      </section>


      <section className="rounded-3xl bg-white p-5 ring-1 ring-slate-200/80 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold text-slate-800">Student funnel</h2>
          <div className="flex gap-1 rounded-full bg-slate-100 p-1 text-sm">
            {PERIODS.map(p => (
              <a key={p} href={`/school?days=${p}`} className={`rounded-full px-3 py-1 font-medium ${p === days ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}>
                {p ? `${p} days` : 'All time'}
              </a>
            ))}
          </div>
        </div>
        {funnel === null ? (
          <p className="text-sm text-slate-500">Not available yet: apply migration 092_student_funnel_events.sql in Supabase.</p>
        ) : (
          <StudentFunnel steps={funnel} />
        )}
        <p className="text-xs text-slate-400">Distinct people per step (test link: by browser). Our own accounts flagged exclude_from_analytics are not counted.</p>
      </section>
    </div>
  )
}
