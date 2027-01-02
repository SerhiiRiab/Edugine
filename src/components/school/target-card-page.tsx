import Link from 'next/link'
import { ArrowLeft, Building2, CalendarDays, User, Users, Wallet } from 'lucide-react'
import { createAdminClient } from '@/lib/supabase/admin'
import { loadOccurrences, loadSlots } from '@/lib/schedule/server'
import { loadPlans, targetKey } from '@/lib/schedule/plan'
import { loadSchoolProgramOptions } from '@/lib/trial/result-server'
import { kyivDate, pauseActive } from '@/lib/schedule/core'
import { loadRates } from '@/lib/school/rates'
import { MoveLesson } from '@/components/schedule/move-lesson'
import { ScheduleManager } from './schedule-manager'
import { RatesCard, TargetCourse, TargetSlots } from './target-card'

// The card of a group or an individual student (stage 15б, owner
// 2027-01-02): everything about their lessons in one place — who, company,
// teacher, course, timetable, pause, the next lessons, the teacher's rate
// and the client's price. The parts above «Course» come from the page
// (group: GroupCard; individual: tutor, company, call link).

const when = (iso: string) => new Date(iso).toLocaleString('uk-UA', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Kyiv' })
const time = (iso: string) => new Date(iso).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Kyiv' })

export function Section({ title, icon: Icon, children, note }: { title: string; icon: typeof Users; children: React.ReactNode; note?: string }) {
  return (
    <section className="rounded-3xl bg-white p-5 ring-1 ring-slate-200/80 shadow-sm space-y-3">
      <h2 className="flex items-center gap-2 font-semibold text-slate-800"><Icon className="w-4 h-4 text-brand-500" />{title}</h2>
      {note && <p className="-mt-1 text-sm text-slate-500">{note}</p>}
      {children}
    </section>
  )
}

export async function TargetCardPage({ target, id, name, company, tutorId, tutors, top }: {
  target: 'group' | 'student'; id: string; name: string; company: string | null; tutorId: string | null
  tutors: { id: string; name: string }[]
  /** Who and with whom: the group's card, or the individual's tutor / company / call link. */
  top: React.ReactNode
}) {
  const admin = createAdminClient()
  const col = target === 'group' ? 'group_id' : 'student_id'
  const today = kyivDate(new Date())
  const [all, programs, rates, { data: progRow }, { data: pauseRow }] = await Promise.all([
    loadSlots(target === 'group' ? { all: true } : { studentId: id }),
    loadSchoolProgramOptions(),
    loadRates(target, id),
    admin.from('schedule_programs').select('program_id').eq(col, id).maybeSingle(),
    admin.from('schedule_pauses').select('paused_from, paused_until').eq(col, id).maybeSingle(),
  ])
  const slots = (all ?? []).filter(s => (target === 'group' ? s.groupId === id : s.studentId === id && !s.groupId))
  const occ = slots.length ? await loadOccurrences(slots) : []
  const { plans } = await loadPlans(slots, occ, { suggestions: false })
  const p = slots.length ? plans.get(targetKey(slots[0]))?.program : undefined
  const progress = p ? (p.step.nextId ? `Далі: урок ${p.step.position} з ${p.step.total} — ${p.nextTitle ?? 'Урок'} · ${p.step.done} проведено${p.step.skipped ? ` · ${p.step.skipped} пропущено` : ''}` : `Усі ${p.step.total} уроків проведено`) : null
  const pause = pauseRow ? { from: pauseRow.paused_from as string, until: (pauseRow.paused_until as string | null) ?? null } : null
  const lengths = [...new Set(slots.map(s => {
    const [h1, m1] = s.startTime.split(':').map(Number); const [h2, m2] = s.endTime.split(':').map(Number)
    return h2 * 60 + m2 - (h1 * 60 + m1)
  }))]

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Link href="/school/groups" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800"><ArrowLeft className="w-4 h-4" /> Групи й індивідуали</Link>
        <h1 className="flex items-center gap-2 text-3xl font-bold text-slate-900">
          {target === 'group' ? <Users className="w-6 h-6 text-brand-500" /> : <User className="w-6 h-6 text-brand-500" />}{name}
        </h1>
        <p className="flex flex-wrap items-center gap-2 text-sm text-slate-500">
          <span>{target === 'group' ? 'Група' : 'Індивідуальне навчання'}</span>
          {company && <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700"><Building2 className="w-3 h-3" />{company}</span>}
          {lengths.length > 0 && <span>· {lengths.map(l => `${l} хв`).join(' / ')} на урок</span>}
          {target === 'student' && <Link href={`/school/students/${id}`} className="font-medium text-brand-700 hover:underline">Сторінка студента →</Link>}
        </p>
      </div>

      <section className="rounded-3xl bg-white p-5 ring-1 ring-slate-200/80 shadow-sm">{top}</section>

      <Section title="Курс і пауза" icon={CalendarDays} note="Викладач бачить наступний урок курсу; урок зараховується, коли відбувся. Пауза зупиняє уроки до відновлення або до дати.">
        <TargetCourse target={target} id={id} programId={(progRow?.program_id as string | null) ?? null} progress={progress}
          paused={pauseActive(pause, today)} pausedUntil={pause?.until ?? null}
          programs={programs.map(x => ({ id: x.id, title: `${x.title} (${x.lessonCount})` }))} />
      </Section>

      <Section title="Розклад" icon={CalendarDays} note="Київський час. Тривалість уроку — від початку до кінця.">
        {all === null ? <p className="text-sm text-slate-500">Стане доступним після міграції 146.</p> : (
          <>
            <TargetSlots slots={slots} />
            <details className="rounded-2xl ring-1 ring-slate-200 open:p-4 [&:not([open])]:px-4 [&:not([open])]:py-2.5">
              <summary className="cursor-pointer text-sm font-semibold text-brand-700">+ Додати уроки</summary>
              <div className="mt-3">
                <ScheduleManager part="add" slots={[]} groups={[]} students={[]} tutors={tutors} fixed={{ target, id, tutorId }} />
              </div>
            </details>
          </>
        )}
      </Section>

      {occ.length > 0 && (
        <Section title="Найближчі два тижні" icon={CalendarDays} note="«Перенесено» = цього разу урок не відбудеться; розклад іде як завжди.">
          <ul className="divide-y divide-slate-100">
            {occ.map(o => (
              <li key={`${o.slotId}-${o.date}`} className="flex flex-wrap items-center gap-3 py-2.5">
                <span className={`w-48 text-sm font-semibold tabular-nums ${o.cancelled ? 'text-slate-400 line-through' : 'text-brand-800'}`}>{when(o.start)}–{time(o.end)}</span>
                <span className="flex-1 text-xs text-slate-500">{slots.find(s => s.id === o.slotId)?.tutorName ?? 'Без викладача'}</span>
                <MoveLesson slotId={o.slotId} date={o.date} moved={!!o.cancelled} lang="uk" />
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section title="Ставка й ціна" icon={Wallet} note="Ставка викладача й ціна для клієнта за урок. Зміна діє з її дати; попередні уроки зберігають свої значення.">
        <RatesCard target={target} id={id} rows={rates} today={today} />
      </Section>
    </div>
  )
}
