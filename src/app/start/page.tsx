import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getCurrentProfile } from '@/lib/auth/current-profile'
import { homePathForRole } from '@/lib/auth/roles'
import { StudentStartForm } from '@/components/student/student-start-form'
import { TestPageBeacon } from '@/components/student/test-page-beacon'
import { loadMainTestSlug, startNextPath } from '@/lib/student/main-test'
import { EnGlobalMark } from '@/components/brand/englobal-mark'

export const metadata: Metadata = {
  title: 'My English Map — EnGlobal',
  description: 'Пройдіть короткий тест і одразу отримайте свою карту англійської.',
  robots: { index: false, follow: false },
}

export const dynamic = 'force-dynamic'

export default async function StartPage() {
  const profile = await getCurrentProfile()

  // Already registered student → their cabinet. Staff see a notice instead
  // of the form, so their own profile is never turned into a student one.
  if (profile?.role === 'student' && profile.fullName) redirect('/student')
  const isStaff = !!profile && profile.role !== 'student'
  // Stage 1 («Шлях учня»): after the goals step, straight into the map test.
  const testSlug = await loadMainTestSlug()

  return (
    <main className="min-h-screen bg-gradient-to-br from-violet-500 via-purple-600 to-indigo-700 flex items-center justify-center p-4">
      {testSlug && !isStaff && <TestPageBeacon slug={testSlug} />}
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex items-center gap-2">
            <EnGlobalMark tile className="w-10 h-10" />
            <span className="text-2xl font-extrabold text-white tracking-tight">EnGlobal</span>
          </Link>
        </div>

        <div className="bg-white rounded-3xl shadow-2xl shadow-violet-900/30 p-8">
          <h1 className="text-2xl font-bold text-slate-800 mb-1">Build your English Map</h1>
          <p className="text-slate-500 text-sm mb-6">
            Короткий письмовий тест — і одразу побачите, що вже вмієте і куди рухатися далі.
          </p>

          {isStaff ? (
            <div className="space-y-4">
              <p className="text-sm text-slate-700 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
                Ви увійшли як {profile!.role === 'tutor' ? 'викладач' : 'координатор'}. Щоб пройти тест як студент,
                вийдіть з акаунта або відкрийте посилання в іншому браузері.
              </p>
              <Link
                href={homePathForRole(profile!.role)}
                className="block text-center w-full py-3 px-6 bg-violet-600 hover:bg-violet-700 text-white font-semibold rounded-xl transition-colors"
              >
                До мого кабінету
              </Link>
            </div>
          ) : (
            <StudentStartForm next={startNextPath(testSlug)} />
          )}
        </div>

        <p className="text-center text-sm text-violet-100 mt-6">
          Уже проходили тест?{' '}
          <Link href="/start/login" className="font-semibold text-white hover:underline">
            Повернутися до карти
          </Link>
        </p>
      </div>
    </main>
  )
}
