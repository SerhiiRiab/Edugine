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
import { countDueWords, countMyWords } from '@/lib/my-words'
import { latestResultRow } from '@/lib/trial/result-server'
import { nextAction } from '@/lib/student/next-action'
import { loadMyHomework } from '@/lib/homework/server'
import { NextActionCard } from '@/components/student/next-action-card'
import { NextScheduledLesson } from '@/components/student/next-scheduled-lesson'
import { loadOccurrences, loadSlots } from '@/lib/schedule/server'
import { canStartNow } from '@/lib/schedule/core'
import { HomeworkTile, MapTileFrame, WordsTile } from '@/components/student/cabinet-tiles'

interface Props {
  searchParams: Promise<{ email?: string; test?: string }>
}

export default async function StudentHomePage({ searchParams }: Props) {
  const profile = await requireRole((r) => r === 'student', '/start/login')
  // Anonymous session that never filled in the form → back to it.
  if (!profile.fullName) redirect('/start')

  const { email: emailNotice, test: testNotice } = await searchParams
  const emailLinked = !profile.user.is_anonymous
  const [tests, map, trial, liveInvites, lessons, wordCount, result, homework, slots, dueWords] = await Promise.all([
    loadTests(profile.user.id),
    loadStudentMap(profile.user.id, profile.goals),
    loadOwnTrialRequest(profile.user.id),
    loadLiveInvites(profile.user.id),
    loadStudentLessons(profile.user.id, 6),
    countMyWords(profile.user.id),
    latestResultRow(profile.user.id),
    loadMyHomework(profile.user.id),
    loadSlots({ studentId: profile.user.id }),
    countDueWords(profile.user.id),
  ])
  const nextLesson = slots ? (await loadOccurrences(slots)).find(o => !o.cancelled) : undefined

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

  const doneHomework = (homework ?? []).length - openHomework.length
  const openTests = tests.filter(t => t.state !== 'finished')
  const hour = Number(new Date().toLocaleString('en-GB', { hour: 'numeric', hour12: false, timeZone: 'Europe/Kyiv' }))
  const hello = hour < 5 ? 'Доброї ночі' : hour < 12 ? 'Доброго ранку' : hour < 18 ? 'Добрий день' : 'Добрий вечір'
  const firstName = (profile.fullName ?? '').split(/\s+/)[0]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-black tracking-tight text-slate-900">{hello}, {firstName}!</h1>
        <p className="text-slate-500 mt-1 text-sm">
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

      {nextLesson && liveInvites.length === 0 && <NextScheduledLesson next={nextLesson} soon={canStartNow(nextLesson, new Date())} />}

      <NextActionCard action={action} />

      {result?.response && (
        <Link href="/student/result" className="block text-sm rounded-2xl bg-violet-50 ring-1 ring-violet-200 px-4 py-3 text-violet-800 hover:bg-violet-100">
          Результат пробного уроку: ми отримали вашу відповідь. Переглянути →
        </Link>
      )}

      {!emailLinked && (
        <div className="text-sm rounded-2xl ring-1 px-4 py-3 bg-amber-50 ring-amber-200 text-slate-700">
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
        <div className="text-sm rounded-2xl ring-1 px-4 py-3 bg-emerald-50 ring-emerald-200 text-slate-700">
          Тест завершено, дякуємо! Відповіді збережені — ваша карта з’явиться тут.
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {map ? (
          <div className="sm:col-span-2">
            <MapTileFrame nextSkill={map.steps[0]?.skill ?? null}><MapStrip map={map} /></MapTileFrame>
          </div>
        ) : openTests.length === 0 && (
          <section className="sm:col-span-2 rounded-3xl bg-white p-5 ring-1 ring-slate-200/80">
            <h2 className="font-semibold text-slate-800">My English Map</h2>
            <p className="text-slate-500 text-sm mt-1">Тут з’явиться тест і ваша перша карта.</p>
          </section>
        )}
        {openTests.map((t) => (
          <section key={t.slug} className="sm:col-span-2 rounded-3xl bg-white p-5 ring-1 ring-slate-200/80 flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="flex-1">
              <h2 className="font-semibold text-slate-800">{t.title}</h2>
              <p className="text-slate-500 text-sm mt-1">
                {t.state === 'in_progress'
                  ? `Розпочато: ${t.answered} з ${t.total} завдань. Можна продовжити з того самого місця.`
                  : 'Короткий письмовий тест — відповіді зберігаються одразу, можна зробити паузу.'}
              </p>
            </div>
            <Link
              href={`/test/${encodeURIComponent(t.slug)}/start`}
              className="shrink-0 text-center py-3 px-6 bg-violet-600 hover:bg-violet-700 text-white font-semibold rounded-2xl transition-colors"
            >
              {t.state === 'in_progress' ? 'Продовжити тест' : 'Пройти тест'}
            </Link>
          </section>
        ))}
        <HomeworkTile open={openHomework.length} done={doneHomework} />
        {wordCount && <WordsTile total={wordCount.total} known={wordCount.known} due={dueWords ?? 0} />}
      </div>

      {trial && (
        <section className="rounded-3xl bg-white p-5 ring-1 ring-slate-200/80"><TrialRequestStatus request={trial} /></section>
      )}

      <section className="rounded-3xl bg-white px-5 pt-5 pb-2 ring-1 ring-slate-200/80">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-semibold text-slate-800">Мої уроки</h2>
          {lessons.length > 5 && (
            <Link href="/student/lessons" className="text-sm font-medium text-violet-600 hover:underline">Усі уроки</Link>
          )}
        </div>
        {lessons.length > 0
          ? <MyLessonsList lessons={lessons.slice(0, 5)} />
          : <p className="text-slate-500 text-sm py-3">Уроків ще не було. Коли викладач запросить вас на урок, угорі з’явиться кнопка «Увійти на урок».</p>}
      </section>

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
