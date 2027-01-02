import Link from 'next/link'
import { requireRole } from '@/lib/auth/current-profile'
import { canManageTeachers, ROLE_LABELS_UK } from '@/lib/auth/roles'
import { loadTeachers } from '@/lib/school/teachers'
import { canDisableTeacher, toReview, type TeacherRow } from '@/lib/school/teachers-core'
import { AddTeacher, BlockAllOthers, TeacherActions } from '@/components/school/teachers-manager'
import { ukCount, UK } from '@/lib/ui/plural-uk'

export const dynamic = 'force-dynamic'

// Stage 1c: the school's teachers; coordinators too since 15д (owner,
// 2027-01-02). Old tutor accounts: review («This is our teacher»), then
// «Block all others»; «Restore access» any time, data kept.

const fmtDate = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('uk-UA', { day: 'numeric', month: 'short', year: 'numeric' }) : null)

function Students({ t }: { t: TeacherRow }) {
  const parts = [
    t.mainStudents > 0 && `${t.mainStudents} основних`,
    t.trialStudents > 0 && `${t.trialStudents} пробних`,
    t.groups > 0 && `${ukCount(t.groups, UK.group)} (${t.groupStudents})`,
  ].filter(Boolean)
  return <span className="text-slate-600">{parts.length ? parts.join(' · ') : '—'}</span>
}

function Table({ rows, meId, others }: { rows: TeacherRow[]; meId: string; others: { id: string; name: string }[] }) {
  return (
    <div className="overflow-x-auto bg-white rounded-2xl border border-slate-200">
      <table className="w-full text-sm">
        <thead className="text-left text-xs uppercase tracking-wide text-slate-500 border-b border-slate-200">
          <tr>
            <th className="px-4 py-3 font-medium">Викладач</th>
            <th className="px-4 py-3 font-medium">Роль</th>
            <th className="px-4 py-3 font-medium">Студенти</th>
            <th className="px-4 py-3 font-medium">Останній вхід</th>
            <th className="px-4 py-3 font-medium">Дії</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map(t => (
            <tr key={t.id} className="align-top">
              <td className="px-4 py-3">
                <Link href={`/school/teachers/${t.id}`} className="font-medium text-slate-800 hover:text-brand-700">{t.name}</Link>
                {t.email && <div className="text-xs text-slate-500">{t.email}</div>}
                {t.addedAt && <div className="text-xs text-slate-400">Додано школою {fmtDate(t.addedAt)}</div>}
              </td>
              <td className="px-4 py-3 whitespace-nowrap">
                {ROLE_LABELS_UK[t.role]}
                {t.blocked && <span className="ml-2 rounded-full bg-rose-50 px-2 py-0.5 text-xs font-medium text-rose-700">Заблоковані</span>}
              </td>
              <td className="px-4 py-3"><Students t={t} /></td>
              <td className="px-4 py-3 whitespace-nowrap">
                {t.lastSignInAt ? <span className="text-slate-600">{fmtDate(t.lastSignInAt)}</span> : <span className="text-amber-700">Ще не входив(-ла)</span>}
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
                  <span className="text-xs text-slate-400">Роль змінюється в «Студенти → Усі акаунти»</span>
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
          <h1 className="text-3xl font-bold text-slate-900">Викладачі</h1>
          <p className="text-sm text-slate-500 mt-1 max-w-2xl">
            Працівники школи: координатори, адміни й наші викладачі. Відкрийте викладача, щоб побачити його тиждень, групи й студентів. «Вимкнути доступ» спершу передає його студентів.
          </p>
        </div>
        <AddTeacher />
      </div>

      {school.length === 0 ? (
        <p className="text-sm text-slate-500 bg-white rounded-2xl border border-slate-200 p-6">Викладачів ще немає.</p>
      ) : (
        <Table rows={school} meId={me.user.id} others={others} />
      )}

      {review.length > 0 && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-slate-800">Старі акаунти на перевірку <span className="text-sm font-normal text-slate-400">{review.length}</span></h2>
              <p className="text-sm text-slate-500 max-w-2xl">
                Акаунти викладачів з часів, коли реєстрація була відкрита. Для наших натисніть «Це наш викладач», решту заблокуйте. Блокування зберігає всі дані; «Відновити доступ» повертає вхід будь-коли.
              </p>
            </div>
            <BlockAllOthers count={review.length} />
          </div>
          <Table rows={review} meId={me.user.id} others={others} />
        </section>
      )}

      {blocked.length > 0 && (
        <details className="space-y-3">
          <summary className="cursor-pointer text-lg font-semibold text-slate-800">Заблоковані <span className="text-sm font-normal text-slate-400">{blocked.length}</span></summary>
          <p className="mt-2 text-sm text-slate-500">Вони не можуть увійти. Нічого не видалено: «Відновити доступ», потім «Це наш викладач», якщо людина викладає в нас.</p>
          <div className="mt-3"><Table rows={blocked} meId={me.user.id} others={others} /></div>
        </details>
      )}
    </div>
  )
}
