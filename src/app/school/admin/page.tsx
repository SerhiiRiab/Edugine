import Link from 'next/link'
import { redirect } from 'next/navigation'
import {
  ArrowRight, BarChart3, Briefcase, FileUp, KeyRound, LayoutDashboard, Library, Map as MapIcon, Package, Settings2, ShieldCheck, Sparkles, UserCog, UserPlus, Wand2,
} from 'lucide-react'
import { getCurrentProfile } from '@/lib/auth/current-profile'
import { canManageSchoolTutors } from '@/lib/auth/roles'
import { isPlatformOwner } from '@/lib/auth/owner'
import { createAdminClient } from '@/lib/supabase/admin'

export const dynamic = 'force-dynamic'

type Tile = { href: string; title: string; text: string; icon: typeof Briefcase; badge?: string; external?: boolean }

// The admin's cabinet (owner, 2026-12-25): every page only an admin can open,
// in one place, with what needs a look. Admins only; the platform pages
// (/admin, the lesson generator, Studio) only for the owner's account.
export default async function SchoolAdminPage() {
  const me = await getCurrentProfile()
  if (!me || !canManageSchoolTutors(me.role)) redirect('/school')
  const owner = isPlatformOwner(me.email)
  const admin = createAdminClient()
  const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString()
  const count = async (q: PromiseLike<{ count: number | null; error: unknown }>) => { const r = await q; return r.error ? null : r.count ?? 0 }
  const [students, englobal, coordinators, newTutors, keys, packages] = await Promise.all([
    count(admin.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'student')),
    count(admin.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'tutor').eq('school_tutor', true)),
    count(admin.from('profiles').select('id', { count: 'exact', head: true }).in('role', ['coordinator', 'admin'])),
    count(admin.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'tutor').or('school_tutor.is.null,school_tutor.eq.false').gte('created_at', weekAgo)),
    count(admin.from('tutor_api_keys').select('id', { count: 'exact', head: true }).eq('owner_id', me.user.id).is('revoked_at', null)),
    count(admin.from('school_packages').select('id', { count: 'exact', head: true })),
  ])

  const school: Tile[] = [
    { href: '/school/teachers', title: 'Teachers', text: 'Add a teacher, see their students, disable access or block sign-in.', icon: Briefcase, badge: englobal !== null ? `${englobal} Englobal` : undefined },
    { href: '/school/users', title: 'Users & roles', text: 'Every account. Change roles, mark tutors «Englobal».', icon: UserCog, badge: newTutors ? `${newTutors} new tutor${newTutors === 1 ? '' : 's'} this week` : undefined },
    { href: '/school/packages', title: 'Packages', text: 'Lesson packages offered after a trial lesson.', icon: Package, badge: packages !== null ? `${packages}` : undefined },
    { href: '/school/map-coverage', title: 'Map coverage', text: 'Which skills have lessons per level; lessons with no map codes.', icon: MapIcon },
    { href: '/school/report', title: 'Map report', text: 'Per topic and per test item: states, contradictions, answers to review.', icon: BarChart3 },
  ]
  const content: Tile[] = [
    { href: '/tutor/settings#api-keys', title: 'API keys', text: 'Keys for importing and editing lessons by script or an assistant.', icon: KeyRound, badge: keys !== null ? `${keys} active` : undefined },
    { href: '/tutor/dashboard', title: 'Dashboard', text: 'The teacher cabinet: start a live lesson, recent lessons, programs.', icon: LayoutDashboard },
    { href: '/tutor/content-sets', title: 'Activities', text: 'Every activity set: open, edit, reuse in lessons.', icon: Library },
    { href: '/tutor/lessons', title: 'Import a lesson', text: '«Import lesson (JSON)» on My Lessons: checked first, saved as a private draft.', icon: FileUp },
    { href: '/tutor/lessons', title: 'Student tests & map codes', text: 'In the lesson editor: the Student test switch, Map codes, «+ map» on activities.', icon: Settings2 },
  ]
  const platform: Tile[] = owner ? [
    { href: '/admin', title: 'Platform analytics', text: 'Every account on Edugine, sign-ups, sessions, the funnel, notes.', icon: ShieldCheck },
    { href: '/admin/lesson-generator', title: 'Lesson generator', text: 'Draft a lesson with AI.', icon: Wand2 },
    { href: '/studio', title: 'Studio', text: 'Content studio tools.', icon: Sparkles },
  ] : []

  const stats = [
    { label: 'Students', value: students },
    { label: 'Englobal teachers', value: englobal },
    { label: 'Coordinators & admins', value: coordinators },
    { label: 'New tutors this week', value: newTutors, href: '/school/users' },
  ]

  return (
    <div className="space-y-8">
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-violet-950 to-indigo-950 p-6 text-white shadow-xl md:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-fuchsia-500/20 blur-3xl" />
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-300">Admin</p>
        <h1 className="mt-1 text-3xl font-black tracking-tight md:text-4xl">Control room</h1>
        <p className="mt-1 max-w-xl text-sm text-violet-200/80">Pages only an admin can open: people and access, content tools{owner ? ', and the platform' : ''}.</p>
        <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {stats.map(s => {
            const body = (
              <>
                <p className="text-3xl font-black tabular-nums">{s.value ?? '—'}</p>
                <p className="text-xs text-violet-200/80">{s.label}</p>
              </>
            )
            return s.href
              ? <Link key={s.label} href={s.href} className={`rounded-2xl p-4 ring-1 transition hover:bg-white/10 ${s.value ? 'bg-fuchsia-500/15 ring-fuchsia-400/40' : 'bg-white/5 ring-white/10'}`}>{body}</Link>
              : <div key={s.label} className="rounded-2xl bg-white/5 p-4 ring-1 ring-white/10">{body}</div>
          })}
        </div>
      </div>

      {!!newTutors && (
        <Link href="/school/users" className="flex items-center gap-3 rounded-2xl bg-fuchsia-50 px-4 py-3 text-sm ring-1 ring-fuchsia-200 hover:bg-fuchsia-100">
          <UserPlus className="w-4 h-4 text-fuchsia-600" />
          <span className="flex-1 text-fuchsia-900"><b>{newTutors}</b> tutor{newTutors === 1 ? '' : 's'} signed up this week. If one is the school&apos;s teacher, mark them «Englobal» in Users.</span>
          <ArrowRight className="w-4 h-4 text-fuchsia-600" />
        </Link>
      )}

      <Section title="School" tiles={school} />
      <Section title="Content" tiles={content} />
      {owner && <Section title="Platform" note="Your account only" tiles={platform} />}
    </div>
  )
}

function Section({ title, note, tiles }: { title: string; note?: string; tiles: Tile[] }) {
  return (
    <section>
      <h2 className="mb-3 flex items-baseline gap-2 text-sm font-semibold uppercase tracking-[0.14em] text-slate-500">{title}{note && <span className="text-[11px] font-medium normal-case tracking-normal text-slate-400">· {note}</span>}</h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {tiles.map(t => (
          <Link key={t.title} href={t.href} className="group flex gap-4 rounded-3xl bg-white p-5 ring-1 ring-slate-200/80 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md hover:ring-violet-200">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white shadow-md shadow-violet-200"><t.icon className="w-5 h-5" /></span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-2">
                <span className="font-semibold text-slate-800 group-hover:text-violet-700">{t.title}</span>
                <ArrowRight className="w-4 h-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-violet-500" />
              </span>
              <span className="mt-0.5 block text-sm text-slate-500">{t.text}</span>
              {t.badge && <span className="mt-2 inline-block rounded-full bg-violet-50 px-2 py-0.5 text-[11px] font-semibold text-violet-700">{t.badge}</span>}
            </span>
          </Link>
        ))}
      </div>
    </section>
  )
}
