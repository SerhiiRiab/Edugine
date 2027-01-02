import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ArrowRight, CheckCircle2, FileQuestion, MailWarning, Tag, UserPlus } from 'lucide-react'
import { getCurrentProfile } from '@/lib/auth/current-profile'
import { canManageSchoolTutors } from '@/lib/auth/roles'
import { createAdminClient } from '@/lib/supabase/admin'
import { loadMapCoverage } from '@/lib/map/coverage-server'
import { loadReport } from '@/lib/map/report'
import { loadTeachers } from '@/lib/school/teachers'
import { ukCount, UK } from '@/lib/ui/plural-uk'

export const dynamic = 'force-dynamic'

const fmt = (iso: string) => new Date(iso).toLocaleDateString('uk-UA', { day: 'numeric', month: 'short', timeZone: 'Europe/Kyiv' })

// The admin's Control room (owner, 2026-12-25): only what an admin has to do
// now — no link tiles, nothing that repeats the menu. A section shows only
// when it has something in it; with nothing to do the page says so.
export default async function SchoolAdminPage() {
  const me = await getCurrentProfile()
  if (!me || !canManageSchoolTutors(me.role)) redirect('/school')
  const twoWeeks = new Date(Date.now() - 14 * 86400000).toISOString()
  const [{ data: tutors }, teachers, coverage, report] = await Promise.all([
    createAdminClient().from('profiles').select('id, full_name, email, created_at').eq('role', 'tutor')
      .or('school_tutor.is.null,school_tutor.eq.false').gte('created_at', twoWeeks).order('created_at', { ascending: false }).limit(20),
    loadTeachers(),
    loadMapCoverage(),
    loadReport(),
  ])
  const newTutors = tutors ?? []
  const notSignedIn = teachers.filter(t => t.school && t.role === 'tutor' && t.addedAt && !t.lastSignInAt && !t.blocked)
  const uncoded = coverage?.lessonsWithoutCodes ?? []
  const toReview = (report?.items ?? []).filter(i => i.wrongTyped.length > 0).sort((a, b) => b.wrongTyped.length - a.wrongTyped.length)
  const nothing = !newTutors.length && !notSignedIn.length && !uncoded.length && !toReview.length

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Пульт адміна</h1>
        <p className="text-sm text-slate-500 mt-1">Що зараз потребує адміна. Порожні розділи сховано.</p>
      </div>

      {nothing && (
        <div className="flex items-center gap-3 rounded-3xl bg-emerald-50 p-6 text-emerald-800 ring-1 ring-emerald-200">
          <CheckCircle2 className="w-6 h-6" />
          <p className="font-medium">Усе чисто — нічого не чекає.</p>
        </div>
      )}

      {newTutors.length > 0 && (
        <Block icon={UserPlus} title="Нові викладачі на перевірку" count={newTutors.length}
          note="Зареєструвалися за останні 2 тижні, без позначки «Englobal». Якщо це викладач школи, позначте його в «Усіх акаунтах»; решта лишаються у звичайному продукті для викладачів."
          action={{ href: '/school/students?tab=accounts', label: 'Відкрити «Усі акаунти»' }}>
          {newTutors.map(t => (
            <Row key={t.id as string} main={(t.full_name as string | null) || (t.email as string | null) || 'Викладач'} sub={(t.email as string | null) ?? ''} side={fmt(t.created_at as string)} />
          ))}
        </Block>
      )}

      {notSignedIn.length > 0 && (
        <Block icon={MailWarning} title="Викладачі, які не входили" count={notSignedIn.length}
          note="Додані школою, але жодного разу не входили. Перевірте адресу або надішліть запрошення ще раз на сторінці «Викладачі»."
          action={{ href: '/school/teachers', label: 'Відкрити «Викладачі»' }}>
          {notSignedIn.map(t => <Row key={t.id} main={t.name} sub={t.email ?? ''} side={t.addedAt ? `додано ${fmt(t.addedAt)}` : ''} />)}
        </Block>
      )}

      {uncoded.length > 0 && (
        <Block icon={Tag} title="Уроки без кодів карти" count={uncoded.length}
          note="Уроки школи без кодів карти не потрапляють у карти студентів і рекомендації."
          action={{ href: '/school/map-coverage', label: 'Покриття карти' }}>
          {uncoded.slice(0, 6).map(l => (
            <Row key={l.id} main={l.title} sub={l.level ?? 'Без рівня'} side={<Link href={`/tutor/lessons/${l.id}/edit`} className="font-medium text-brand-700 hover:underline">Редагувати →</Link>} />
          ))}
          {uncoded.length > 6 && <p className="pt-2 text-xs text-slate-400">і ще {uncoded.length - 6} у «Покритті карти»</p>}
        </Block>
      )}

      {toReview.length > 0 && (
        <Block icon={FileQuestion} title="Відповіді тесту на перевірку" count={toReview.length}
          note="Введені відповіді, позначені неправильними — деякі можуть бути правильними."
          action={{ href: '/school/report', label: 'Відкрити звіт' }}>
          {toReview.slice(0, 5).map(i => (
            <Row key={i.itemCode} main={`${i.itemCode} · ${i.clusterCode}`} sub={i.wrongTyped.slice(0, 3).map(w => `«${w.text}»`).join(', ')} side={ukCount(i.wrongTyped.length, UK.answer)} />
          ))}
          {toReview.length > 5 && <p className="pt-2 text-xs text-slate-400">і ще {toReview.length - 5} завдань у звіті</p>}
        </Block>
      )}
    </div>
  )
}

function Block({ icon: Icon, title, count, note, action, children }: {
  icon: typeof UserPlus; title: string; count: number; note: string; action: { href: string; label: string }; children: React.ReactNode
}) {
  return (
    <section className="rounded-3xl bg-white p-5 ring-1 ring-slate-200/80 shadow-sm">
      <div className="flex flex-wrap items-start gap-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-brand-100 text-brand-700"><Icon className="w-4.5 h-4.5" /></span>
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold text-slate-800">{title} <span className="ml-1 rounded-full bg-brand-600 px-2 py-0.5 text-xs font-semibold text-white">{count}</span></h2>
          <p className="text-xs text-slate-500">{note}</p>
        </div>
        <Link href={action.href} className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline">{action.label}<ArrowRight className="w-4 h-4" /></Link>
      </div>
      <div className="mt-3 divide-y divide-slate-100">{children}</div>
    </section>
  )
}

function Row({ main, sub, side }: { main: string; sub: string; side: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 py-2">
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-slate-800">{main}</span>
        {sub && <span className="block truncate text-xs text-slate-500">{sub}</span>}
      </span>
      <span className="shrink-0 text-xs text-slate-500">{side}</span>
    </div>
  )
}
