import { requireRole } from '@/lib/auth/current-profile'
import { canManageSchoolTutors, ROLE_LABELS } from '@/lib/auth/roles'
import { loadTeachers } from '@/lib/school/teachers'
import { canDisableTeacher, type TeacherRow } from '@/lib/school/teachers-core'
import { AddTeacher, TeacherActions } from '@/components/school/teachers-manager'

export const dynamic = 'force-dynamic'

// Stage 1c: the school's teachers. Admins only (like the Englobal mark, 113).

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
                <div className="font-medium text-slate-800">{t.name}</div>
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
                  <span className="text-xs text-slate-400">Role is changed in Users</span>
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
  const me = await requireRole(canManageSchoolTutors)
  const all = await loadTeachers()
  const school = all.filter(t => t.school)
  const former = all.filter(t => !t.school)
  const others = school.map(t => ({ id: t.id, name: t.name }))

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-800">Teachers</h1>
          <p className="text-sm text-slate-500 mt-1 max-w-2xl">
            The school&apos;s staff: coordinators, admins and Englobal tutors. Englobal tutors can be a student&apos;s main tutor, teach
            groups and trial lessons and see school programs. «Disable access» hands their students over and removes all of that.
          </p>
        </div>
        <AddTeacher />
      </div>

      {school.length === 0 ? (
        <p className="text-sm text-slate-500 bg-white rounded-2xl border border-slate-200 p-6">No teachers yet.</p>
      ) : (
        <Table rows={school} meId={me.user.id} others={others} />
      )}

      {former.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-semibold text-slate-800">Not Englobal</h2>
          <p className="text-sm text-slate-500 max-w-2xl">
            Tutors who were switched off or never marked, but were added by the school or are still named on school students,
            groups or trial requests. They don&apos;t see school students. Mark them Englobal to give access back.
          </p>
          <Table rows={former} meId={me.user.id} others={others} />
        </section>
      )}
    </div>
  )
}
