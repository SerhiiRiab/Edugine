import Link from 'next/link'
import { after } from 'next/server'
import { trackEvent } from '@/lib/analytics/track'
import { redirect } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { requireRole } from '@/lib/auth/current-profile'
import { loadStudentMap } from '@/lib/map/student-map'
import { loadRecommendedLessons } from '@/lib/map/recommend-server'
import { topicCheckRemaining } from '@/lib/map/topic-check-server'
import { createAdminClient } from '@/lib/supabase/admin'
import { loadOpenWishes, wishModeFor } from '@/lib/wishes/server'
import { CompetencyMap, MapLegend, NextSteps } from '@/components/student/competency-map'
import { StarMap } from '@/components/student/star-map'
import { TrialRequestCard } from '@/components/student/trial-request'
import { loadOwnTrialRequest } from '@/lib/trial/server'

export default async function StudentMapPage() {
  const profile = await requireRole((r) => r === 'student', '/start/login')
  if (!profile.fullName) redirect('/start')

  const [map, trial] = await Promise.all([loadStudentMap(profile.user.id, profile.goals), loadOwnTrialRequest(profile.user.id)])
  if (!map) redirect('/student')
  const [lessons, openWishes, wishMode, checks] = await Promise.all([
    loadRecommendedLessons(map), loadOpenWishes(profile.user.id), wishModeFor(profile.user.id),
    topicCheckRemaining(createAdminClient(), profile.user.id),
  ])
  const studentId = profile.user.id
  after(() => trackEvent(studentId, 'map_viewed'))

  const updated = map.updatedAt
    ? new Date(map.updatedAt).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', year: 'numeric' })
    : null

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <Link href="/student" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
          <ArrowLeft className="w-4 h-4" /> Кабінет
        </Link>
        <h1 className="text-2xl font-bold text-slate-800">My English Map</h1>
        <p className="text-slate-500 text-sm">
          Ваша карта англійської: не оцінка і не рівень, а те, що ви вже вмієте, і куди рухатися далі.
          {updated && <> Оновлено {updated}.</>}
        </p>
        {/* Stage 1: the last step of the student's path — the trial lesson, below the map */}
        {!trial && (
          <a href="#trial"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-violet-700 bg-violet-50 border border-violet-200 hover:bg-violet-100 rounded-xl px-3.5 py-2 transition-colors">
            Записатися на безкоштовний пробний урок ↓
          </a>
        )}
      </div>

      {/* The student pages are narrow (max-w-3xl): the map takes more room. */}
      <div className="mx-[calc(50%_-_min(36rem,50vw_-_1.5rem))]">
        <StarMap map={map} lessons={lessons} wishes={{ mode: wishMode, codes: openWishes.codes, lessonIds: openWishes.lessonIds, hasTrialRequest: !!trial }} checks={checks} />
      </div>

      <section className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
        <h2 className="text-lg font-semibold text-slate-800">Три наступні кроки</h2>
        <NextSteps steps={map.steps} />
      </section>

      <TrialRequestCard request={trial} defaultEmail={profile.email} />

      <details className="group">
        <summary className="cursor-pointer text-sm font-medium text-violet-700 hover:underline">Показати всі теми списком</summary>
        <div className="mt-4 space-y-6">
          <MapLegend />
          <CompetencyMap map={map} />
        </div>
      </details>
    </div>
  )
}
