import Link from 'next/link'
import { redirect } from 'next/navigation'
import { requireRole } from '@/lib/auth/current-profile'
import { GOAL_LABELS } from '@/lib/auth/roles'

interface Props {
  searchParams: Promise<{ email?: string }>
}

export default async function StudentHomePage({ searchParams }: Props) {
  const profile = await requireRole((r) => r === 'student', '/start/login')
  // Anonymous session that never filled in the form → back to it.
  if (!profile.fullName) redirect('/start')

  const { email: emailNotice } = await searchParams
  const emailLinked = !profile.user.is_anonymous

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

      {!emailLinked && (
        <div className="text-sm rounded-2xl border px-4 py-3 bg-amber-50 border-amber-200 text-slate-700">
          {emailNotice === 'existing' ? (
            <>Цей email уже є в нас. Ми надіслали на <b>{profile.email}</b> посилання для входу в ваш акаунт.</>
          ) : emailNotice === 'not_sent' ? (
            <>Не вдалося надіслати лист на <b>{profile.email}</b>. Ваші дані збережені на цьому пристрої — спробуйте пізніше.</>
          ) : (
            <>Ми надіслали лист на <b>{profile.email}</b>. Підтвердіть його, щоб повертатися до карти з будь-якого пристрою.</>
          )}
        </div>
      )}

      <section className="bg-white rounded-3xl border border-slate-200 p-6">
        <h2 className="text-lg font-semibold text-slate-800">Карта англійської</h2>
        <p className="text-slate-500 text-sm mt-1">
          Тут з’явиться тест і ваша перша карта. Ми саме його готуємо.
        </p>
      </section>
    </div>
  )
}
