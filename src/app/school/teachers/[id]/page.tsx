import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, CalendarDays, ChevronRight, Mail, User, Users } from 'lucide-react'
import { requireRole } from '@/lib/auth/current-profile'
import { canManageTeachers, ROLE_LABELS_UK } from '@/lib/auth/roles'
import { createAdminClient } from '@/lib/supabase/admin'
import { loadTeachers } from '@/lib/school/teachers'
import { canDisableTeacher, weeklyLoad } from '@/lib/school/teachers-core'
import { loadAllGroups } from '@/lib/student-groups/server'
import { loadSlots, loadOccurrences, type SlotView } from '@/lib/schedule/server'
import { WEEKDAYS_UK, isOneOff, kyivDate, ukTarget } from '@/lib/schedule/core'
import { loadRates } from '@/lib/school/rates'
import { money, rateOn } from '@/lib/school/rates-core'
import { TeacherActions } from '@/components/school/teachers-manager'
import { ukCount, UK } from '@/lib/ui/plural-uk'

export const dynamic = 'force-dynamic'

// A teacher's card (15д, owner 2027-01-02): their regular week with the
// rate per lesson, the next lessons, groups and students, and the same
// actions as the list. Coordinators and admins.

const hm = (t: string) => t.slice(0, 5)
const fmt = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('uk-UA', { day: 'numeric', month: 'short', year: 'numeric' }) : null)
const when = (iso: string) => new Date(iso).toLocaleString('uk-UA', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Kyiv' })
const cardHref = (s: SlotView) => (s.groupId ? `/school/groups/${s.groupId}` : s.studentId ? `/school/groups/student/${s.studentId}` : null)

export default async function TeacherCardPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireRole(canManageTeachers)
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound()
  const all = await loadTeachers({ everyTutor: true })
  const t = all.find(r => r.id === id)
  if (!t) notFound()
  const today = kyivDate(new Date())

  const [slots, groups, mainsRes] = await Promise.all([
    loadSlots({ tutorId: id }),
    loadAllGroups(),
    createAdminClient().from('profiles').select('id, full_name, email, student_status').eq('tutor_id', id).limit(500),
  ])
  const mine = slots ?? []
  const weekly = mine.filter(s => !isOneOff(s) && (!s.endsOn || s.endsOn >= today)).sort((a, b) => a.weekday - b.weekday || a.startTime.localeCompare(b.startTime))
  const load = weeklyLoad(mine, today)
  const next = (mine.length ? await loadOccurrences(mine) : []).filter(o => !o.cancelled).slice(0, 6)
  const myGroups = groups.filter(g => g.tutorId === id)
  const mains = (mainsRes.data ?? []).filter(p => p.student_status !== 'left')

  // Rate per lesson now, per group / individual in the week.
  const targets = [...new Map(weekly.map(s => [s.groupId ?? s.studentId ?? '', s])).values()].filter(s => s.groupId || s.studentId)
  const rates = new Map<string, string>()
  await Promise.all(targets.map(async s => {
    const rows = await loadRates(s.groupId ? 'group' : 'student', (s.groupId ?? s.studentId)!)
    const r = rows ? rateOn(rows, today) : null
    if (r && r.teacherRate != null) rates.set((s.groupId ?? s.studentId)!, money(r.teacherRate, r.currency))
  }))
  const others = all.filter(o => o.school && o.id !== id).map(o => ({ id: o.id, name: o.name }))
  const card = 'rounded-3xl bg-white p-5 ring-1 ring-slate-200/80 shadow-sm'

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Link href="/school/teachers" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800"><ArrowLeft className="w-4 h-4" />Викладачі</Link>
        <div className="flex flex-wrap items-start gap-4">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-lilac-500 text-lg font-bold text-white shadow-md">{t.name.slice(0, 1).toUpperCase()}</span>
          <div className="min-w-0 flex-1">
            <h1 className="flex flex-wrap items-center gap-2 text-3xl font-bold text-slate-900">{t.name}
              {t.school ? <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-700">Наш викладач</span> : <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">Не наші</span>}
              {t.blocked && <span className="rounded-full bg-rose-50 px-2 py-0.5 text-xs font-semibold text-rose-700">Заблоковані</span>}
            </h1>
            <p className="flex flex-wrap gap-x-4 text-sm text-slate-500">
              <span>{ROLE_LABELS_UK[t.role]}</span>
              {t.email && <a href={`mailto:${t.email}`} className="inline-flex items-center gap-1 hover:text-brand-700"><Mail className="w-3.5 h-3.5" />{t.email}</a>}
              <span>{t.lastSignInAt ? `Останній вхід ${fmt(t.lastSignInAt)}` : 'Ще не входив(-ла)'}</span>
            </p>
          </div>
          {t.role === 'tutor' && (
            <TeacherActions id={t.id} name={t.name} school={t.school} canDisable={canDisableTeacher(t, me.user.id)} blocked={t.blocked}
              hasEmail={!!t.email} mainStudents={t.mainStudents} groups={t.groups} others={others} />
          )}
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:max-w-2xl">
          {([['Уроків на тиждень', load.lessons], ['Годин на тиждень', Math.round(load.minutes / 6) / 10], ['Групи', myGroups.length], ['Своїх студентів', mains.length]] as const).map(([l, v]) => (
            <div key={l} className="rounded-2xl bg-white p-3 ring-1 ring-slate-200/80"><p className="text-2xl font-bold tabular-nums text-slate-900">{v}</p><p className="text-xs text-slate-500">{l}</p></div>
          ))}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className={card}>
          <h2 className="mb-3 flex items-center gap-2 font-semibold text-slate-800"><CalendarDays className="w-4 h-4 text-brand-500" />Щотижня</h2>
          <ul className="divide-y divide-slate-100">
            {weekly.map(s => {
              const href = cardHref(s)
              const rate = rates.get(s.groupId ?? s.studentId ?? '')
              const paused = !!s.pause && (!s.pause.until || s.pause.until >= today) && s.pause.from <= today
              const body = (
                <>
                  <span className="w-24 shrink-0 text-sm font-semibold tabular-nums text-slate-700">{WEEKDAYS_UK[s.weekday - 1]} {hm(s.startTime)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm text-slate-800">{ukTarget(s.target)}</span>
                    <span className="block text-xs text-slate-500">{hm(s.startTime)}–{hm(s.endTime)}{paused ? ' · пауза' : ''}{rate ? ` · ставка ${rate}` : ''}</span>
                  </span>
                  {href && <ChevronRight className="w-4 h-4 text-slate-400" />}
                </>
              )
              return (
                <li key={s.id} className={paused ? 'opacity-50' : ''}>
                  {href ? <Link href={href} className="flex items-center gap-3 rounded-xl px-2 py-2.5 hover:bg-slate-50">{body}</Link> : <div className="flex items-center gap-3 px-2 py-2.5">{body}</div>}
                </li>
              )
            })}
            {weekly.length === 0 && <li className="py-2 text-sm text-slate-400">Регулярних уроків немає. Дайте групу або індивідуальні уроки на її картці.</li>}
          </ul>
          {next.length > 0 && (
            <>
              <h3 className="mt-4 mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">Найближчі уроки</h3>
              <ul className="space-y-1 text-sm">
                {next.map(o => <li key={o.slotId + o.date} className="flex gap-3"><span className="w-36 shrink-0 tabular-nums text-slate-600">{when(o.start)}</span><span className="truncate text-slate-800">{ukTarget(mine.find(s => s.id === o.slotId)?.target ?? '')}</span></li>)}
              </ul>
            </>
          )}
        </section>

        <div className="space-y-6">
          <section className={card}>
            <h2 className="mb-3 flex items-center gap-2 font-semibold text-slate-800"><Users className="w-4 h-4 text-brand-500" />Групи <span className="text-sm font-normal text-slate-400">{myGroups.length}</span></h2>
            <ul className="divide-y divide-slate-100">
              {myGroups.map(g => (
                <li key={g.id}><Link href={`/school/groups/${g.id}`} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-slate-50">
                  <span className="min-w-0 flex-1 truncate text-sm text-slate-800">{g.name}</span>
                  <span className="text-xs text-slate-500">{ukCount(g.members.length, UK.student)}</span>
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </Link></li>
              ))}
              {myGroups.length === 0 && <li className="py-2 text-sm text-slate-400">Груп немає.</li>}
            </ul>
          </section>
          <section className={card}>
            <h2 className="mb-3 flex items-center gap-2 font-semibold text-slate-800"><User className="w-4 h-4 text-brand-500" />Своїх студентів <span className="text-sm font-normal text-slate-400">{mains.length}</span></h2>
            <p className="mb-2 text-xs text-slate-500">Студенти, для яких це основний викладач.</p>
            <ul className="divide-y divide-slate-100">
              {mains.map(p => (
                <li key={p.id}><Link href={`/school/students/${p.id}`} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-slate-50">
                  <span className="min-w-0 flex-1 truncate text-sm text-slate-800">{(p.full_name as string | null) || (p.email as string | null) || 'Студент'}</span>
                  {p.student_status === 'paused' && <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs text-amber-700">Пауза</span>}
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </Link></li>
              ))}
              {mains.length === 0 && <li className="py-2 text-sm text-slate-400">Немає.</li>}
            </ul>
          </section>
        </div>
      </div>
    </div>
  )
}
