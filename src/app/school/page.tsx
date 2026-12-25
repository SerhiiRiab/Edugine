import Link from 'next/link'
import { ArrowRight, CalendarDays, AlertTriangle, Sparkles, PhoneCall, User, UserPlus, Users } from 'lucide-react'
import { requireRole } from '@/lib/auth/current-profile'
import { createAdminClient } from '@/lib/supabase/admin'
import { canManageSchoolTutors, canUseSchoolCabinet } from '@/lib/auth/roles'
import { loadStudentFunnel } from '@/lib/analytics/student-funnel'
import { loadTrialRequests } from '@/lib/trial/server'
import { loadSchoolResults } from '@/lib/trial/result-server'
import { loadNotHeld, loadOccurrences, loadSlots } from '@/lib/schedule/server'
import { loadTrialLessons } from '@/lib/schedule/trials'
import { kyivDate } from '@/lib/schedule/core'
import { NotHeld } from '@/components/schedule/not-held'
import { StudentFunnel } from './student-funnel'

export const dynamic = 'force-dynamic'

const PERIODS = [7, 30, 0] as const
const time = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Kyiv' })
const when = (iso: string) => new Date(iso).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Kyiv' })

// The coordinator's home (2026-12-25 redesign, owner: intuitive, stylish,
// modern): what needs doing today on top — today's lessons, lessons that
// didn't take place, new trial requests, students waiting for a call —
// then the student funnel. Trial tables → /school/trials, users → /school/users.
export default async function SchoolHomePage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const daysParam = Number((await searchParams).days ?? 30)
  const days = (PERIODS as readonly number[]).includes(daysParam) ? daysParam : 30
  const me = await requireRole(canUseSchoolCabinet)
  const now = new Date()
  const today = kyivDate(now)

  const [slots, trials, results, funnel, trialLessons] = await Promise.all([
    loadSlots({ all: true }),
    loadTrialRequests(),
    loadSchoolResults(),
    loadStudentFunnel(days || null),
    loadTrialLessons({}, now, 1),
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

  const stats = [
    { href: '/school/schedule', label: 'Lessons today', value: todayLessons.filter(l => !l.moved).length, icon: CalendarDays, tone: 'bg-violet-100 text-violet-700' },
    { href: '/school/schedule', label: 'Didn’t take place', value: notHeld.length, icon: AlertTriangle, tone: notHeld.length ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-500' },
    { href: '/school/trials', label: 'New trial requests', value: newTrials, icon: Sparkles, tone: newTrials ? 'bg-fuchsia-100 text-fuchsia-700' : 'bg-slate-100 text-slate-500' },
    { href: '/school/trials', label: 'Waiting for a call', value: waiting, icon: PhoneCall, tone: waiting ? 'bg-rose-100 text-rose-700' : 'bg-slate-100 text-slate-500' },
  ]

  return (
    <div className="space-y-8">
      <div>
        <p className="text-sm font-medium text-violet-600">{greeting}</p>
        <h1 className="text-3xl md:text-4xl font-black tracking-tight text-slate-900">{name}</h1>
        <p className="text-sm text-slate-500 mt-1">{now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Kyiv' })} · EnGlobal</p>
      </div>

      {!!newTutors && (
        <Link href="/school/users" className="flex items-center gap-3 rounded-2xl bg-fuchsia-50 px-4 py-3 text-sm ring-1 ring-fuchsia-200 hover:bg-fuchsia-100">
          <UserPlus className="w-4 h-4 text-fuchsia-600" />
          <span className="flex-1 text-fuchsia-900"><b>{newTutors}</b> new tutor{newTutors === 1 ? '' : 's'} this week. If one is the school&apos;s teacher, mark them «Englobal» in Users.</span>
          <ArrowRight className="w-4 h-4 text-fuchsia-600" />
        </Link>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(s => (
          <Link key={s.label} href={s.href} className="group rounded-3xl bg-white p-4 ring-1 ring-slate-200/80 shadow-sm hover:shadow-md hover:ring-violet-200 transition-all">
            <span className={`flex h-9 w-9 items-center justify-center rounded-2xl ${s.tone}`}><s.icon className="w-4.5 h-4.5" /></span>
            <p className="mt-3 text-3xl font-black tabular-nums tracking-tight text-slate-900">{s.value}</p>
            <p className="text-sm text-slate-500">{s.label}</p>
          </Link>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <section className="lg:col-span-3 rounded-3xl bg-white p-5 ring-1 ring-slate-200/80 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-slate-800">Today</h2>
            <Link href="/school/schedule" className="inline-flex items-center gap-1 text-sm font-semibold text-violet-700 hover:underline">Schedule <ArrowRight className="w-4 h-4" /></Link>
          </div>
          {slots === null ? (
            <p className="mt-3 text-sm text-slate-500">The schedule is available once migration 146 has been run.</p>
          ) : todayLessons.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">No lessons today.</p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100">
              {todayLessons.slice(0, 8).map(l => (
                <li key={l.key} className={`flex items-center gap-3 py-2.5 ${l.moved ? 'opacity-50' : ''}`}>
                  <span className={`w-24 shrink-0 text-sm font-semibold tabular-nums ${l.moved ? 'line-through text-slate-400' : 'text-violet-800'}`}>{time(l.start)}–{time(l.end)}</span>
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
            <Link href="/school/schedule" className="mt-2 block rounded-xl bg-slate-50 py-2 text-center text-sm font-medium text-violet-700 hover:bg-violet-50">All {todayLessons.length} lessons today →</Link>
          )}
        </section>

        <section className="lg:col-span-2 space-y-3">
          <Link href="/school/trials" className="group block rounded-3xl bg-gradient-to-br from-violet-600 via-indigo-600 to-fuchsia-600 p-5 text-white shadow-xl shadow-violet-200/60">
            <p className="text-xs font-semibold uppercase tracking-wider text-white/70">Trial lessons</p>
            <p className="mt-1 text-lg font-bold">{newTrials ? `${newTrials} new request${newTrials === 1 ? '' : 's'}` : 'No new requests'}</p>
            <p className="text-sm text-white/75">{waiting ? `${waiting} student${waiting === 1 ? '' : 's'} want a call or to enroll` : 'Nobody is waiting for a call'}</p>
            <p className="mt-3 inline-flex items-center gap-1 text-sm font-semibold">Open <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" /></p>
          </Link>
          {(trials ?? []).filter(t => t.status === 'new').slice(0, 3).map(t => (
            <Link key={t.id} href={`/school/students/${t.studentId}`} className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3 ring-1 ring-slate-200/80 hover:ring-violet-200">
              <Sparkles className="w-4 h-4 text-fuchsia-500" />
              <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-800">{t.studentName || t.studentEmail || 'Student'}</span>
              <span className="text-xs text-slate-400">{when(t.createdAt)}</span>
            </Link>
          ))}
        </section>
      </div>

      <NotHeld staff collapse rows={notHeld.map(o => {
        const s = byId.get(o.slotId)!
        return { slotId: o.slotId, date: o.date, when: when(o.start), name: s.target.replace(/^Group «(.*)»$/, '$1'), group: !!s.groupId, tutor: s.tutorName }
      })} />

      <section className="rounded-3xl bg-white p-5 ring-1 ring-slate-200/80 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold text-slate-800">Student funnel</h2>
          <div className="flex gap-1 rounded-full bg-slate-100 p-1 text-sm">
            {PERIODS.map(p => (
              <a key={p} href={`/school?days=${p}`} className={`rounded-full px-3 py-1 font-medium ${p === days ? 'bg-white text-violet-700 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}>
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
