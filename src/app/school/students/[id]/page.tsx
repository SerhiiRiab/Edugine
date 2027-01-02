import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { requireRole } from '@/lib/auth/current-profile'
import { canUseSchoolCabinet, cleanGoals, GOAL_LABELS, toRole } from '@/lib/auth/roles'
import { createAdminClient } from '@/lib/supabase/admin'
import { loadStudentMap } from '@/lib/map/student-map'
import { ResendInviteButton } from '@/components/school/add-student'
import { loadRecommendedLessons } from '@/lib/map/recommend-server'
import { loadStudentWishes } from '@/lib/wishes/server'
import { StudentWishes } from '@/components/tutor/student-wishes'
import { typedAnswerText } from '@/lib/map/report-core'
import { CompetencyMap, MapLegend, NextSteps } from '@/components/student/competency-map'
import { StarMap } from '@/components/student/star-map'
import { LessonWorkspace } from '@/components/tutor/lesson-workspace'
import { TrialResultSection } from '@/components/tutor/trial-result-section'
import { StudentNotesSection } from '@/components/tutor/student-notes-section'
import { StudentHomeworkSection } from '@/components/tutor/student-homework-section'
import { StudentAssignment } from '@/components/school/student-assignment'
import { loadStudentAssignment } from '@/lib/school/assignment-server'
import { readStudentStatus } from '@/lib/school/student-status'
import { loadStudentCompany } from '@/lib/school/companies'
import { StudentLearns } from '@/components/school/student-learns'

export const dynamic = 'force-dynamic'

interface Props { params: Promise<{ id: string }> }

const RESULT: Record<string, { label: string; cls: string }> = {
  true: { label: 'correct', cls: 'text-emerald-600' },
  false: { label: 'wrong', cls: 'text-rose-600' },
  null: { label: 'skipped', cls: 'text-slate-400' },
}

/** How an answer reads for staff: typed text, or the raw choice. */
function answerLabel(mechanic: string | null, raw: unknown): string {
  const typed = typedAnswerText(mechanic, raw)
  if (typed) return typed
  if (!raw || typeof raw !== 'object') return ''
  const r = raw as Record<string, unknown>
  if (Array.isArray(r.selections)) return `вибір ${r.selections.map(x => (x === null ? '—' : Number(x) + 1)).join(', ')}`
  if (typeof r.word === 'number') return `слово №${r.word + 1}`
  if (typeof r.value === 'boolean') return r.value ? 'Правда' : 'Неправда'
  if (r.choice) return 'matched'
  return ''
}

// One student for coordinators: their map (as the student sees it), the
// next steps, and every test answer.
const fmtDay = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('uk-UA', { dateStyle: 'medium' }) : '—')

/** 132: who added this student, the invitation, the last sign-in. Null for
 *  students who signed up themselves (and before the migration). */
async function loadSchoolAdded(id: string) {
  const admin = createAdminClient()
  const { data, error } = await admin.from('profiles').select('added_by, added_at, invite_sent_at').eq('id', id).maybeSingle()
  if (error || !data || (!data.added_at && !data.added_by)) return null
  const [{ data: by }, { data: auth }] = await Promise.all([
    data.added_by ? admin.from('profiles').select('full_name, email').eq('id', data.added_by).maybeSingle() : Promise.resolve({ data: null }),
    admin.auth.admin.getUserById(id),
  ])
  return {
    addedBy: (by?.full_name as string | null) || (by?.email as string | null) || null,
    addedAt: (data.added_at as string | null) ?? null,
    inviteSentAt: (data.invite_sent_at as string | null) ?? null,
    lastSignInAt: auth?.user?.last_sign_in_at ?? null,
  }
}

export default async function SchoolStudentPage({ params }: Props) {
  await requireRole(canUseSchoolCabinet)
  const { id } = await params
  const admin = createAdminClient()

  const { data: p } = await admin.from('profiles').select('id, full_name, email, role, goals, goal_note, created_at').eq('id', id).maybeSingle()
  if (!p || toRole(p.role) !== 'student') notFound()
  const [school, assignment, companyId] = await Promise.all([loadSchoolAdded(id), loadStudentAssignment(id), loadStudentCompany(id)])
  const goals = cleanGoals(p.goals)

  const [map, { data: responses }] = await Promise.all([
    loadStudentMap(id, goals),
    admin
      .from('item_responses')
      .select('id, item_code, cluster_code, mechanic_id, answer_raw, auto_correct, answered_at, session_id')
      .eq('student_id', id)
      .order('answered_at', { ascending: true })
      .limit(1000),
  ])
  const [lessons, wishes] = await Promise.all([map ? loadRecommendedLessons(map) : Promise.resolve({}), loadStudentWishes(id)])

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <Link href="/school/students" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
          <ArrowLeft className="w-4 h-4" /> Студенти
        </Link>
        <h1 className="text-3xl font-bold text-slate-900">{p.full_name ?? 'Студент'}</h1>
        <p className="text-sm text-slate-500">
          {p.email}
          {goals.length > 0 && <> · Цілі: {goals.map(g => (g === 'other' && p.goal_note ? p.goal_note : GOAL_LABELS[g])).join(', ')}</>}
          {' · '}з нами з {new Date(p.created_at).toLocaleDateString('uk-UA', { dateStyle: 'medium' })}
        </p>
      </div>

      <StudentLearns studentId={id} companyId={companyId} tutorId={assignment?.tutorId ?? null} />

      <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 text-sm">
        <h2 className="font-semibold text-slate-800">Статус</h2>
        {!assignment ? (
          <p className="text-slate-500">Стане доступним після міграції 133.</p>
        ) : (
          <>
            <StudentAssignment show="status" studentId={id} tutorId={assignment.tutorId} status={readStudentStatus(assignment.status)} tutors={[]} />
            <p className="text-xs text-slate-500">
              «Пішов» ховає студента від викладачів; дані лишаються, і він може входити. Викладач, компанія й посилання на дзвінок — у картці групи чи індивідуального навчання.
            </p>
          </>
        )}
      </section>

      {school && (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2 text-sm">
          <h2 className="font-semibold text-slate-800">Додано школою</h2>
          <p className="text-slate-600">
            Додав(-ла): {school.addedBy ?? 'школа'} · {fmtDay(school.addedAt)} · запрошення{' '}
            {school.inviteSentAt ? <>надіслано {fmtDay(school.inviteSentAt)}</> : 'лист не надіслано'}
          </p>
          {school.lastSignInAt ? (
            <p className="text-emerald-700">Входив(-ла) {fmtDay(school.lastSignInAt)}</p>
          ) : (
            <p className="text-amber-700">Запрошено, ще не входив(-ла)</p>
          )}
          {p.email && <ResendInviteButton studentId={id} />}
        </section>
      )}

      {!map ? (
        <p className="text-sm text-slate-500">Карти ще немає: студент не завершив тест.</p>
      ) : (
        <>
        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-slate-800">My English Map (як бачить студент)</h2>
          <StarMap map={map} lessons={lessons} />
        </section>
        <div className="grid gap-8 lg:grid-cols-[1fr_1fr]">
          <div className="space-y-4">
            <h2 className="text-lg font-semibold text-slate-800">Наступні кроки (як бачить студент)</h2>
            <NextSteps steps={map.steps} />
            <MapLegend />
          </div>
          <div>
            <CompetencyMap map={map} />
          </div>
        </div>
        </>
      )}

      <StudentHomeworkSection studentId={id} studentName={p.full_name ?? 'Студент'} />
      <StudentNotesSection studentId={id} />
      <TrialResultSection studentId={id} map={map} />
      <StudentWishes wishes={wishes} />
      <LessonWorkspace studentId={id} />

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-slate-800">Відповіді тесту</h2>
        {!responses || responses.length === 0 ? (
          <p className="text-sm text-slate-500">Відповідей ще немає.</p>
        ) : (
          <div className="overflow-x-auto bg-white rounded-2xl border border-slate-200">
            <table className="w-full text-sm">
              <thead className="text-xs text-slate-500 bg-slate-50">
                <tr className="text-left">
                  <th className="px-3 py-2">Завдання</th>
                  <th className="px-2 py-2">Тема</th>
                  <th className="px-2 py-2">Вправа</th>
                  <th className="px-2 py-2">Відповідь</th>
                  <th className="px-3 py-2">Результат</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {responses.map(r => {
                  const res = RESULT[String(r.auto_correct)]
                  return (
                    <tr key={r.id}>
                      <td className="px-3 py-1.5 font-medium">{r.item_code ?? '—'}</td>
                      <td className="px-2 py-1.5">{r.cluster_code ?? '—'}</td>
                      <td className="px-2 py-1.5 text-slate-500">{r.mechanic_id}</td>
                      <td className="px-2 py-1.5 font-mono text-slate-700">{answerLabel(r.mechanic_id, r.answer_raw)}</td>
                      <td className={`px-3 py-1.5 font-semibold ${res.cls}`}>{res.label}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
