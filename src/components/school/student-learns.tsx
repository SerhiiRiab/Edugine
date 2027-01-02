import Link from 'next/link'
import { Building2, CalendarDays, ChevronRight, User, Users } from 'lucide-react'
import { createAdminClient } from '@/lib/supabase/admin'
import { loadAllGroups, studentNames } from '@/lib/student-groups/server'
import { loadOccurrences, loadSlots, type SlotView } from '@/lib/schedule/server'
import { WEEKDAYS_UK, isOneOff } from '@/lib/schedule/core'
import { companyOptions } from '@/lib/school/companies'

// «Як навчається» on the school's student page (15ґ; owner 2027-01-02: it
// must be clear at once): each group, highlighted («Група» + name, teacher,
// course, days, company) and «Індивідуальне навчання» when it is set up (own
// slots, a teacher or a company) — else a small «+ Індивідуальне навчання».
// The teacher, company and call link live in those cards, not here.

const days = (slots: SlotView[]) => slots.filter(s => !isOneOff(s)).sort((a, b) => a.weekday - b.weekday).map(s => `${WEEKDAYS_UK[s.weekday - 1]} ${s.startTime}–${s.endTime}`).join(' · ')
const when = (iso: string) => new Date(iso).toLocaleString('uk-UA', { weekday: 'long', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Kyiv' })

export async function StudentLearns({ studentId, companyId, tutorId }: { studentId: string; companyId: string | null | undefined; tutorId: string | null }) {
  const admin = createAdminClient()
  const [groups, slots, companies] = await Promise.all([loadAllGroups(), loadSlots({ studentId }), companyOptions()])
  const mine = groups.filter(g => g.members.some(m => m.id === studentId))
  const own = (slots ?? []).filter(s => s.studentId === studentId && !s.groupId)
  const { data: progs } = await admin.from('schedule_programs').select('group_id, student_id, program_id')
    .or([`student_id.eq.${studentId}`, ...(mine.length ? [`group_id.in.(${mine.map(g => g.id).join(',')})`] : [])].join(','))
  const progIds = [...new Set((progs ?? []).map(p => p.program_id as string))]
  const { data: titles } = progIds.length ? await admin.from('programs').select('id, title').in('id', progIds) : { data: [] }
  const course = (col: 'group_id' | 'student_id', id: string) => {
    const pid = (progs ?? []).find(p => p[col] === id)?.program_id
    return pid ? ((titles ?? []).find(t => t.id === pid)?.title as string | undefined) ?? 'Курс' : null
  }
  const people = await studentNames([...new Set([...mine.map(g => g.tutorId), tutorId, ...own.map(s => s.tutorId)].filter((x): x is string => !!x))])
  const next = slots?.length ? (await loadOccurrences(slots)).find(o => !o.cancelled) : undefined
  const nextSlot = next ? slots?.find(s => s.id === next.slotId) : undefined
  const company = (id: string | null | undefined) => (id ? companies.find(c => c.id === id)?.name ?? null : null)
  const ownTutor = own[0]?.tutorId ?? tutorId

  const individual = own.length > 0 || !!tutorId || !!companyId
  // Every company the student learns for: their own (one to one) and their groups'.
  const studentCompanies = companies.filter(c => c.id === companyId || mine.some(g => g.companyId === c.id))
  const card = 'flex items-center gap-3 rounded-2xl bg-brand-50/60 px-4 py-3 ring-1 ring-brand-200 hover:bg-brand-50 hover:ring-brand-300'
  const chip = (name: string | null) => name && <span className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-xs font-medium text-brand-700 ring-1 ring-brand-200"><Building2 className="w-3 h-3" />{name}</span>
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 text-sm">
      <h2 className="font-semibold text-slate-800">Як навчається</h2>
      <p className="flex flex-wrap items-center gap-2 text-slate-600">
        <Building2 className="w-4 h-4 text-slate-400" />Компанія:
        {studentCompanies.length
          ? studentCompanies.map(c => <Link key={c.id} href={`/school/companies/${c.id}`} className="rounded-full bg-brand-50 px-2.5 py-0.5 text-sm font-semibold text-brand-800 ring-1 ring-brand-200 hover:bg-brand-100">{c.name}</Link>)
          : <span className="font-medium text-slate-700">приватний клієнт</span>}
      </p>
      {next && nextSlot && (
        <p className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-slate-700"><CalendarDays className="w-4 h-4 text-brand-600" />Наступний урок: <b>{when(next.start)}</b> · {nextSlot.groupId ? `група «${nextSlot.target.replace(/^Group «(.*)»$/, '$1')}»` : 'індивідуально'}</p>
      )}
      <div className="space-y-2">
        {mine.map(g => (
          <Link key={g.id} href={`/school/groups/${g.id}`} className={card}>
            <Users className="w-5 h-5 shrink-0 text-brand-600" />
            <span className="min-w-0 flex-1">
              <span className="block text-[11px] font-semibold uppercase tracking-wide text-brand-700">Група</span>
              <span className="flex flex-wrap items-center gap-2 text-base font-semibold text-slate-900">{g.name}{chip(company(g.companyId))}</span>
              <span className="block text-xs text-slate-600">
                Викладач: {g.tutorId ? people.get(g.tutorId)?.name ?? 'Викладач' : 'не призначено'} · {course('group_id', g.id) ?? 'без курсу'} · {days((slots ?? []).filter(s => s.groupId === g.id)) || 'без розкладу'}
              </span>
            </span>
            <ChevronRight className="w-4 h-4 text-brand-400" />
          </Link>
        ))}
        {individual && (
          <Link href={`/school/groups/student/${studentId}`} className={card}>
            <User className="w-5 h-5 shrink-0 text-brand-600" />
            <span className="min-w-0 flex-1">
              <span className="block text-[11px] font-semibold uppercase tracking-wide text-brand-700">Індивідуальне навчання</span>
              <span className="flex flex-wrap items-center gap-2 text-base font-semibold text-slate-900">Викладач: {ownTutor ? people.get(ownTutor)?.name ?? 'Викладач' : 'не призначено'}{chip(company(companyId)) || <span className="text-xs font-normal text-slate-500">приватний клієнт</span>}</span>
              <span className="block text-xs text-slate-600">{course('student_id', studentId) ?? 'без курсу'} · {days(own) || (own.length ? 'разові уроки' : 'без розкладу')}</span>
            </span>
            <ChevronRight className="w-4 h-4 text-brand-400" />
          </Link>
        )}
      </div>
      {!mine.length && !individual && <p className="text-sm text-slate-600">Ще не навчається: додайте студента в групу на її картці або налаштуйте індивідуальне навчання.</p>}
      {!individual && (
        <Link href={`/school/groups/student/${studentId}`} className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-slate-300 px-3 py-2 text-sm font-medium text-slate-600 hover:border-brand-300 hover:text-brand-700">
          <User className="w-4 h-4" />+ Індивідуальне навчання
        </Link>
      )}
    </section>
  )
}
