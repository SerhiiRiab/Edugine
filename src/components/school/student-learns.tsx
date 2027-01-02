import Link from 'next/link'
import { Building2, CalendarDays, ChevronRight, User, Users } from 'lucide-react'
import { createAdminClient } from '@/lib/supabase/admin'
import { loadAllGroups, studentNames } from '@/lib/student-groups/server'
import { loadOccurrences, loadSlots, type SlotView } from '@/lib/schedule/server'
import { WEEKDAYS, isOneOff } from '@/lib/schedule/core'
import { companyOptions } from '@/lib/school/companies'

// «Learns» on the school's student page (stage 15ґ, owner 2027-01-02): where
// the student learns — each group (company, teacher, course, days) and their
// one-to-one lessons — with links to those cards, and the next lesson.

const days = (slots: SlotView[]) => slots.filter(s => !isOneOff(s)).sort((a, b) => a.weekday - b.weekday).map(s => `${WEEKDAYS[s.weekday - 1]} ${s.startTime}–${s.endTime}`).join(' · ')
const when = (iso: string) => new Date(iso).toLocaleString('en-GB', { weekday: 'long', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Kyiv' })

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
    return pid ? ((titles ?? []).find(t => t.id === pid)?.title as string | undefined) ?? 'Course' : null
  }
  const people = await studentNames([...new Set([...mine.map(g => g.tutorId), tutorId, ...own.map(s => s.tutorId)].filter((x): x is string => !!x))])
  const next = slots?.length ? (await loadOccurrences(slots)).find(o => !o.cancelled) : undefined
  const nextSlot = next ? slots?.find(s => s.id === next.slotId) : undefined
  const company = (id: string | null | undefined) => (id ? companies.find(c => c.id === id)?.name ?? null : null)
  const ownTutor = own[0]?.tutorId ?? tutorId

  const row = 'flex items-center gap-3 rounded-2xl px-4 py-3 ring-1 ring-slate-200 hover:bg-slate-50 hover:ring-brand-200'
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 text-sm">
      <h2 className="font-semibold text-slate-800">Learns</h2>
      {next && nextSlot && (
        <p className="flex items-center gap-2 rounded-xl bg-brand-50 px-3 py-2 text-brand-800"><CalendarDays className="w-4 h-4" />Next lesson: <b>{when(next.start)}</b> · {nextSlot.groupId ? nextSlot.target.replace(/^Group «(.*)»$/, '$1') : 'one to one'}</p>
      )}
      <div className="space-y-2">
        {mine.map(g => (
          <Link key={g.id} href={`/school/groups/${g.id}`} className={row}>
            <Users className="w-4 h-4 shrink-0 text-brand-500" />
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-2 font-medium text-slate-800">Group «{g.name}»
                {company(g.companyId) && <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700"><Building2 className="w-3 h-3" />{company(g.companyId)}</span>}
              </span>
              <span className="block text-xs text-slate-500">
                {g.tutorId ? people.get(g.tutorId)?.name ?? 'Teacher' : 'No teacher'} · {course('group_id', g.id) ?? 'No course'} · {days((slots ?? []).filter(s => s.groupId === g.id)) || 'no schedule'}
              </span>
            </span>
            <ChevronRight className="w-4 h-4 text-slate-400" />
          </Link>
        ))}
        <Link href={`/school/groups/student/${studentId}`} className={row}>
          <User className="w-4 h-4 shrink-0 text-brand-500" />
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-2 font-medium text-slate-800">{own.length ? 'One to one' : 'One-to-one lessons'}
              {own.length > 0 && company(companyId) && <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700"><Building2 className="w-3 h-3" />{company(companyId)}</span>}
            </span>
            <span className="block text-xs text-slate-500">
              {own.length ? `${ownTutor ? people.get(ownTutor)?.name ?? 'Teacher' : 'No teacher'} · ${course('student_id', studentId) ?? 'No course'} · ${days(own) || 'one-off lessons'}` : 'Not set up · open to add a schedule, course, rate and price'}
            </span>
          </span>
          <ChevronRight className="w-4 h-4 text-slate-400" />
        </Link>
      </div>
      {!mine.length && !own.length && <p className="text-xs text-slate-500">Not in a group and no one-to-one lessons yet. Add them to a group on its card, or set up one-to-one lessons above.</p>}
    </section>
  )
}
