import Link from 'next/link'
import { requireRole } from '@/lib/auth/current-profile'
import { canManageTeachers, ROLE_LABELS } from '@/lib/auth/roles'
import { loadTeachers } from '@/lib/school/teachers'
import { canDisableTeacher, toReview, type TeacherRow } from '@/lib/school/teachers-core'
import { AddTeacher, BlockAllOthers, TeacherActions } from '@/components/school/teachers-manager'

export const dynamic = 'force-dynamic'

// Stage 1c: the school's teachers; coordinators too since 15д (owner,
// 2027-01-02). Old tutor accounts: review («This is our teacher»), then
// «Block all others»; «Restore access» any time, data kept.

const fmtDate = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : null)

function Students({ t }: { t: TeacherRow }) {
  const parts = [
    t.mainStudents > 0 && `${t.mainStudents} main`,
    t.trialStudents > 0 && `${t.trialStudents} trial`,
    t.groups > 0 && `${t.groups} group${t.groups === 1 ? '' : 's'} (${t.groupStudents})`,
  ].filter(Boolean)
  return <span className="text-slate-600">{parts.length ? parts.join(' · ') : '—'}</span>
}

function Table({ rows, meId, others }: { rows: TeacherRow[]; meId: string; others: { id: string; name: string }[] }) {
  return (
    <div className="overflow-x-auto bg-white rounded-2xl border border-slate-200">
      <table className="w-full text-sm">
        <thead className="text-left text-xs uppercase tracking-wide text-slate-500 border-b border-slate-200">
          <tr>
            <th className="px-4 py-3 font-medium">Teacher</th>
            <th className="px-4 py-3 font-medium">Role</th>
            <th className="px-4 py-3 font-medium">Students</th>
            <th className="px-4 py-3 font-medium">Last sign-in</th>
            <th className="px-4 py-3 font-medium">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map(t => (
            <tr key={t.id} className="align-top">
              <td className="px-4 py-3">
                <Link href={`/school/teachers/${t.id}`} className="font-medium text-slate-800 hover:text-brand-700">{t.name}</Link>
                {t.email && <div className="text-xs text-slate-500">{t.email}</div>}
                {t.addedAt && <div className="text-xs text-slate-400">Added by the school {fmtDate(t.addedAt)}</div>}
              </td>
              <td className="px-4 py-3 whitespace-nowrap">
                {ROLE_LABELS[t.role]}
                {t.blocked && <span className="ml-2 rounded-full bg-rose-50 px-2 py-0.5 text-xs font-medium text-rose-700">Blocked</span>}
              </td>
              <td className="px-4 py-3"><Students t={t} /></td>
              <td className="px-4 py-3 whitespace-nowrap">
                {t.lastSignInAt ? <span className="text-slate-600">{fmtDate(t.lastSignInAt)}</span> : <span className="text-amber-700">Not signed in yet</span>}
              </td>
              <td className="px-4 py-3">
                {t.role === 'tutor' ? (
                  <TeacherActions
                    id={t.id}
                    name={t.name}
                    school={t.school}
                    canDisable={canDisableTeacher(t, meId)}
                    blocked={t.blocked}
                    hasEmail={!!t.email}
                    mainStudents={t.mainStudents}
                    groups={t.groups}
                    others={others.filter(o => o.id !== t.id)}
                  />
                ) : (
                  <span className="text-xs text-slate-400">Role is changed in Students → All accounts</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default async function SchoolTeachersPage() {
  const me = await requireRole(canManageTeachers)
  const all = await loadTeachers({ everyTutor: true })
  const school = all.filter(t => t.school)
  const review = toReview(all)
  const blocked = all.filter(t => !t.school && t.blocked)
  const others = school.map(t => ({ id: t.id, name: t.name }))

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Teachers</h1>
          <p className="text-sm text-slate-500 mt-1 max-w-2xl">
            The school&apos;s staff: coordinators, admins and our tutors. Open a teacher for their week, groups and students.
            «Disable access» hands their students over first.
          </p>
        </div>
        <AddTeacher />
      </div>

      {school.length === 0 ? (
        <p className="text-sm text-slate-500 bg-white rounded-2xl border border-slate-200 p-6">No teachers yet.</p>
      ) : (
        <Table rows={school} meId={me.user.id} others={others} />
      )}

      {review.length > 0 && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-slate-800">Old accounts to review <span className="text-sm font-normal text-slate-400">{review.length}</span></h2>
              <p className="text-sm text-slate-500 max-w-2xl">
                Tutor accounts from before sign-up was closed. Press «This is our teacher» for ours, then block the rest.
                Blocking keeps all their data; «Restore access» gives it back any time.
              </p>
            </div>
            <BlockAllOthers count={review.length} />
          </div>
          <Table rows={review} meId={me.user.id} others={others} />
        </section>
      )}

      {blocked.length > 0 && (
        <details className="space-y-3">
          <summary className="cursor-pointer text-lg font-semibold text-slate-800">Blocked <span className="text-sm font-normal text-slate-400">{blocked.length}</span></summary>
          <p className="mt-2 text-sm text-slate-500">They can&apos;t sign in. Nothing was deleted: «Restore access», then «This is our teacher» if they teach for us.</p>
          <div className="mt-3"><Table rows={blocked} meId={me.user.id} others={others} /></div>
        </details>
      )}
    </div>
  )
}
