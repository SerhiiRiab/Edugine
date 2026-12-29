import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { createAdminClient } from '@/lib/supabase/admin'
import { getCurrentProfile } from '@/lib/auth/current-profile'
import { homePathForRole } from '@/lib/auth/roles'
import { StudentStartForm } from '@/components/student/student-start-form'
import { TestPageBeacon } from '@/components/student/test-page-beacon'
import { EnGlobalMark } from '@/components/brand/englobal-mark'

interface Props {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ error?: string }>
}

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'My English Map — EnGlobal',
  robots: { index: false, follow: false },
}

// Public link of a self-serve lesson (087), e.g. /test/karta-diagnostyka.
// Not registered → the /start form, then the goals step, then the test.
// Registered student → straight into their (new or unfinished) session.
export default async function PublicTestPage({ params, searchParams }: Props) {
  const { slug } = await params
  const { error } = await searchParams

  const { data: lesson } = await createAdminClient()
    .from('lessons')
    .select('id, title, description')
    .eq('slug', slug)
    .eq('self_serve', true)
    .maybeSingle()
  if (!lesson) notFound()

  const startPath = `/test/${encodeURIComponent(slug)}/start`
  const profile = await getCurrentProfile()
  if (profile?.role === 'student' && profile.fullName && !error) redirect(startPath)
  const isStaff = !!profile && profile.role !== 'student'

  return (
    <main className="min-h-screen bg-gradient-to-br from-violet-500 via-purple-600 to-indigo-700 flex items-center justify-center p-4">
      <TestPageBeacon slug={slug} />
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <span className="inline-flex items-center gap-2">
            <EnGlobalMark tile className="w-10 h-10" />
            <span className="text-2xl font-extrabold text-white tracking-tight">EnGlobal</span>
          </span>
        </div>

        <div className="bg-white rounded-3xl shadow-2xl shadow-violet-900/30 p-8">
          <h1 className="text-2xl font-bold text-slate-800 mb-1">{lesson.title}</h1>
          <p className="text-slate-500 text-sm mb-6">
            {lesson.description || 'Короткий письмовий тест — і одразу побачите, що вже вмієте і куди рухатися далі.'}
          </p>

          {error && (
            <p className="text-sm text-red-500 bg-red-50 px-3 py-2 rounded-lg mb-4">
              Не вдалося почати тест. Спробуйте ще раз за хвилину.{' '}
              <Link href={startPath} className="underline">Спробувати</Link>
            </p>
          )}

          {isStaff ? (
            <div className="space-y-4">
              <p className="text-sm text-slate-700 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
                Це посилання для студентів. Ви увійшли як {profile!.role === 'tutor' ? 'викладач' : 'координатор'} —
                щоб пройти тест як студент, відкрийте посилання в іншому браузері.
              </p>
              <Link
                href={homePathForRole(profile!.role)}
                className="block text-center w-full py-3 px-6 bg-violet-600 hover:bg-violet-700 text-white font-semibold rounded-xl transition-colors"
              >
                До мого кабінету
              </Link>
            </div>
          ) : (
            <StudentStartForm next={startPath} />
          )}
        </div>

        <p className="text-center text-sm text-violet-100 mt-6">
          Уже проходили тест?{' '}
          <Link href="/start/login" className="font-semibold text-white hover:underline">Повернутися до карти</Link>
        </p>
      </div>
    </main>
  )
}
