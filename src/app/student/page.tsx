import Link from 'next/link'
import { redirect } from 'next/navigation'
import { requireRole } from '@/lib/auth/current-profile'
import { GOAL_LABELS } from '@/lib/auth/roles'
import { createAdminClient } from '@/lib/supabase/admin'
import { loadStudentMap } from '@/lib/map/student-map'
import { MapStrip } from '@/components/student/competency-map'
import { TrialRequestStatus } from '@/components/student/trial-request'
import { loadOwnTrialRequest } from '@/lib/trial/server'
import { SetPasswordCard } from '@/components/student/set-password'
import { LiveLessons } from '@/components/student/live-lessons'
import { loadLiveInvites } from '@/lib/session-invites/server'
import { loadStudentLessons } from '@/lib/live-results/student'
import { MyLessonsList } from '@/components/student/my-lessons'
import { countMyWords } from '@/lib/my-words'
import { latestResultRow } from '@/lib/trial/result-server'
import { nextAction } from '@/lib/student/next-action'
import { loadMyHomework } from '@/lib/homework/server'
import { NextActionCard } from '@/components/student/next-action-card'

interface Props {
  searchParams: Promise<{ email?: string; test?: string }>
}

export default async function StudentHomePage({ searchParams }: Props) {
  const profile = await requireRole((r) => r === 'student', '/start/login')
  // Anonymous session that never filled in the form → back to it.
  if (!profile.fullName) redirect('/start')

  const { email: emailNotice, test: testNotice } = await searchParams
  const emailLinked = !profile.user.is_anonymous
  const [tests, map, trial, liveInvites, lessons, wordCount, result, homework] = await Promise.all([
    loadTests(profile.user.id),
    loadStudentMap(profile.user.id, profile.goals),
    loadOwnTrialRequest(profile.user.id),
    loadLiveInvites(profile.user.id),
    loadStudentLessons(profile.user.id, 6),
    countMyWords(profile.user.id),
    latestResultRow(profile.user.id),
    loadMyHomework(profile.user.id),
  ])

  const openHomework = (homework ?? []).filter(h => h.state !== 'done').sort((a, b) => (a.dueAt ?? '9').localeCompare(b.dueAt ?? '9'))
  const action = nextAction({
    homework: openHomework.map(h => ({ id: h.id, title: h.lessonTitle, dueAt: h.dueAt, started: h.state === 'started' })),
    liveLessons: liveInvites.length,
    result: result ? { viewed: !!result.first_viewed_at, answered: !!result.response } : null,
    tests,
    hasMap: !!map,
    firstStepSkill: map?.steps[0]?.skill ?? null,
    trial: trial ? { status: trial.status, scheduledAt: trial.scheduledAt } : null,
    now: Date.now(),
  })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Вітаємо, {profile.fullName}!</h1>
        <p className="text-slate-500 mt-1">
          {profile.goals.length > 0 ? (
            <>
              Мета:{' '}
              {profile.goals
                .map((g) => (g === 'other' && profile.goalNote ? profile.goalNote : GOAL_LABELS[g].toLowerCase()))
                .join(', ')}
              {' · '}
            </>
          ) : null}
          <Link href="/student/goals" className="text-violet-600 hover:underline">
            {profile.goals.length > 0 ? 'змінити' : 'Вказати, навіщо вам англійська'}
          </Link>
        </p>
      </div>

      <LiveLessons invites={liveInvites} />

      <NextActionCard action={action} />

      {result?.response && (
        <Link href="/student/result" className="block text-sm rounded-2xl border border-violet-200 bg-violet-50 px-4 py-3 text-violet-800 hover:bg-violet-100">
          Результат пробного уроку: ми отримали вашу відповідь. Переглянути →
        </Link>
      )}

      {!emailLinked && (
        <div className="text-sm rounded-2xl border px-4 py-3 bg-amber-50 border-amber-200 text-slate-700">
          {emailNotice === 'existing' ? (
            <>Цей email уже є в нас. Ми надіслали на <b>{profile.email}</b> лист для входу в ваш акаунт.</>
          ) : emailNotice === 'not_sent' ? (
            <>Не вдалося надіслати лист на <b>{profile.email}</b>. Ваші дані збережені на цьому пристрої — спробуйте пізніше.</>
          ) : (
            <>Ми надіслали лист на <b>{profile.email}</b>. Підтвердіть його, щоб повертатися до карти з будь-якого пристрою.</>
          )}
        </div>
      )}

      {testNotice === 'done' && !map && (
        <div className="text-sm rounded-2xl border px-4 py-3 bg-emerald-50 border-emerald-200 text-slate-700">
          Тест завершено, дякуємо! Відповіді збережені — ваша карта з’явиться тут.
        </div>
      )}

      {map && (
        <section className="bg-white rounded-3xl border border-violet-200 p-6 space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-800">My English Map</h2>
            {map.steps[0] && (
              <p className="text-slate-500 text-sm mt-1">
                Перший наступний крок: <span className="text-slate-700 font-medium">{map.steps[0].skill}</span>.
              </p>
            )}
          </div>
          <MapStrip map={map} />
          <div className="flex flex-wrap gap-3">
            <Link
              href="/student/map"
              className="inline-block text-center py-3 px-6 bg-violet-600 hover:bg-violet-700 text-white font-semibold rounded-xl transition-colors"
            >
              Відкрити карту
            </Link>
            {!trial && (
              <Link
                href="/student/map#trial"
                className="inline-block text-center py-3 px-6 border border-violet-200 text-violet-700 hover:bg-violet-50 font-semibold rounded-xl transition-colors"
              >
                Записатися на пробний урок
              </Link>
            )}
          </div>
          {trial && <div className="pt-2 border-t border-slate-100"><TrialRequestStatus request={trial} /></div>}
        </section>
      )}

      {tests.length === 0 ? (
        <section className="bg-white rounded-3xl border border-slate-200 p-6">
          <h2 className="text-lg font-semibold text-slate-800">My English Map</h2>
          <p className="text-slate-500 text-sm mt-1">Тут з’явиться тест і ваша перша карта.</p>
        </section>
      ) : (
        tests.map((t) => (
          <section key={t.slug} className="bg-white rounded-3xl border border-slate-200 p-6 flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="flex-1">
              <h2 className="text-lg font-semibold text-slate-800">{t.title}</h2>
              <p className="text-slate-500 text-sm mt-1">
                {t.state === 'finished'
                  ? (map ? 'Пройдено. Карта — вище.' : 'Пройдено. Карта з’явиться тут.')
                  : t.state === 'in_progress'
                    ? `Розпочато: ${t.answered} з ${t.total} завдань. Можна продовжити з того самого місця.`
                    : 'Короткий письмовий тест — відповіді зберігаються одразу, можна зробити паузу.'}
              </p>
            </div>
            {t.state !== 'finished' && (
              <Link
                href={`/test/${encodeURIComponent(t.slug)}/start`}
                className="shrink-0 text-center py-3 px-6 bg-violet-600 hover:bg-violet-700 text-white font-semibold rounded-xl transition-colors"
              >
                {t.state === 'in_progress' ? 'Продовжити тест' : 'Пройти тест'}
              </Link>
            )}
          </section>
        ))
      )}

      {lessons.length === 0 && map && (
        <section className="bg-white rounded-3xl border border-slate-200 p-6">
          <h2 className="text-lg font-semibold text-slate-800">Мої уроки</h2>
          <p className="text-slate-500 text-sm mt-1">Уроків ще не було. Коли викладач запросить вас на урок, угорі з’явиться кнопка «Увійти на урок».</p>
        </section>
      )}

      {lessons.length > 0 && (
        <section className="bg-white rounded-3xl border border-slate-200 px-6 pt-5 pb-3">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-lg font-semibold text-slate-800">Мої уроки</h2>
            {lessons.length > 5 && (
              <Link href="/student/lessons" className="text-sm text-violet-600 hover:underline">Усі уроки</Link>
            )}
          </div>
          <MyLessonsList lessons={lessons.slice(0, 5)} />
        </section>
      )}

      {homework && homework.length > 0 && (
        <section className="bg-white rounded-3xl border border-slate-200 p-6 flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="flex-1">
            <h2 className="text-lg font-semibold text-slate-800">Домашнє</h2>
            <p className="text-slate-500 text-sm mt-1">
              {openHomework.length > 0 ? `Чекає: ${openHomework.length}. Зроблено: ${homework.length - openHomework.length}.` : `Усе зроблено (${homework.length}).`}
            </p>
          </div>
          <Link href="/student/homework" className="shrink-0 text-center py-3 px-6 border border-violet-200 text-violet-700 hover:bg-violet-50 font-semibold rounded-xl transition-colors">
            Відкрити домашнє
          </Link>
        </section>
      )}

      {wordCount && (
        <section className="bg-white rounded-3xl border border-slate-200 p-6 flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="flex-1">
            <h2 className="text-lg font-semibold text-slate-800">My Vocabulary</h2>
            <p className="text-slate-500 text-sm mt-1">
              {wordCount.total === 0
                ? 'Зберігайте слова з уроків і додавайте свої.'
                : `Слів: ${wordCount.total} · знаю: ${wordCount.known}`}
            </p>
          </div>
          <Link href="/student/words" className="shrink-0 text-center py-3 px-6 border border-violet-200 text-violet-700 hover:bg-violet-50 font-semibold rounded-xl transition-colors">
            Відкрити словник
          </Link>
        </section>
      )}

      {emailLinked && <SetPasswordCard hasPassword={profile.user.user_metadata?.has_password === true} />}
    </div>
  )
}

interface TestCard {
  slug: string
  title: string
  state: 'new' | 'in_progress' | 'finished'
  answered: number
  total: number
}

/** Self-serve tests (087) and this student's progress in each. */
async function loadTests(studentId: string): Promise<TestCard[]> {
  const admin = createAdminClient()
  const { data: lessons } = await admin
    .from('lessons')
    .select('id, slug, title, lesson_activities(content_sets(content_items(id)))')
    .eq('self_serve', true)
    .not('slug', 'is', null)
    .order('created_at', { ascending: true })
  if (!lessons || lessons.length === 0) return []

  const { data: sessions } = await admin
    .from('sessions')
    .select('id, lesson_id, status')
    .eq('student_id', studentId)
    .in('lesson_id', lessons.map((l) => l.id))

  const openIds = (sessions ?? []).filter((s) => s.status !== 'finished').map((s) => s.id)
  const { data: responses } = openIds.length
    ? await admin.from('item_responses').select('session_id').in('session_id', openIds)
    : { data: [] as { session_id: string }[] }

  type L = { id: string; slug: string; title: string; lesson_activities: { content_sets: { content_items: { id: string }[] } | null }[] }
  return (lessons as unknown as L[]).map((l) => {
    const mine = (sessions ?? []).filter((s) => s.lesson_id === l.id)
    const open = mine.find((s) => s.status !== 'finished')
    const total = l.lesson_activities.reduce((n, a) => n + (a.content_sets?.content_items.length ?? 0), 0)
    return {
      slug: l.slug,
      title: l.title,
      state: open ? 'in_progress' : mine.length > 0 ? 'finished' : 'new',
      answered: open ? (responses ?? []).filter((r) => r.session_id === open.id).length : 0,
      total,
    }
  })
}
