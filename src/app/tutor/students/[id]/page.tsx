import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { getCurrentProfile } from '@/lib/auth/current-profile'
import { cleanGoals, GOAL_LABELS_EN } from '@/lib/auth/roles'
import { createAdminClient } from '@/lib/supabase/admin'
import { canTeachStudent } from '@/lib/tutor/access'
import { loadStudentMap } from '@/lib/map/student-map'
import { loadRecommendedLessons } from '@/lib/map/recommend-server'
import { loadStudentWishes } from '@/lib/wishes/server'
import { StudentWishes } from '@/components/tutor/student-wishes'
import { CompetencyMap, MapLegend, NextSteps } from '@/components/student/competency-map'
import { StarMap } from '@/components/student/star-map'
import { LessonWorkspace } from '@/components/tutor/lesson-workspace'
import { TrialResultSection } from '@/components/tutor/trial-result-section'
import { StudentNotesSection } from '@/components/tutor/student-notes-section'
import { StudentHomeworkSection } from '@/components/tutor/student-homework-section'
import { CallLinkField } from '@/components/tutor/call-link-field'
import { loadStudentCallLink } from '@/lib/call-links-server'
import { CONTACT_LABELS, TIME_LABELS_EN, cleanTimes, isContactMethod } from '@/lib/trial/types'

export const dynamic = 'force-dynamic'

interface Props { params: Promise<{ id: string }> }

// Stage 6: one student for their tutor — the trial request, the map and the
// lesson form. Access: assigned tutor, or a coordinator / admin.
export default async function TutorStudentPage({ params }: Props) {
  const me = await getCurrentProfile()
  if (!me) redirect('/login')
  const { id } = await params
  if (!(await canTeachStudent(me, id))) notFound()

  const admin = createAdminClient()
  const { data: p } = await admin.from('profiles').select('full_name, role, goals, goal_note').eq('id', id).maybeSingle()
  if (!p || p.role !== 'student') notFound()
  const goals = cleanGoals(p.goals)

  const [map, { data: trial }] = await Promise.all([
    loadStudentMap(id, goals),
    admin.from('trial_requests')
      .select('contact_method, contact, preferred_times, note, scheduled_at, status')
      .eq('student_id', id).order('created_at', { ascending: false }).limit(1).maybeSingle(),
  ])
  const [lessons, wishes, callLink] = await Promise.all([
    map ? loadRecommendedLessons(map) : Promise.resolve({}),
    loadStudentWishes(id),
    loadStudentCallLink(id),
  ])

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-8">
      <div className="space-y-2">
        <Link href="/tutor/students" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
          <ArrowLeft className="w-4 h-4" /> Students
        </Link>
        <h1 className="text-2xl font-bold text-slate-800">{p.full_name ?? 'Student'}</h1>
        <div className="text-sm text-slate-500 flex flex-wrap gap-x-4 gap-y-1">
          {goals.length > 0 && <span>Goals: {goals.map(g => (g === 'other' && p.goal_note ? p.goal_note : GOAL_LABELS_EN[g])).join(', ')}</span>}
          {trial && isContactMethod(trial.contact_method) && <span>{CONTACT_LABELS[trial.contact_method]}: <b className="text-slate-700 select-all">{trial.contact}</b></span>}
          {trial?.scheduled_at && <span>Trial lesson: <b className="text-slate-700">{new Date(trial.scheduled_at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</b></span>}
          {trial && cleanTimes(trial.preferred_times).length > 0 && <span>Prefers: {cleanTimes(trial.preferred_times).map(t => TIME_LABELS_EN[t]).join(', ')}</span>}
        </div>
        {trial?.note && <p className="text-sm text-slate-600 italic">“{trial.note}”</p>}
        {callLink !== undefined && <CallLinkField kind="student" id={id} initial={callLink} />}
      </div>

      {map && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-slate-800">My English Map (as the student sees it)</h2>
          <StarMap map={map} lessons={lessons} />
        </section>
      )}

      <div className="grid gap-8 lg:grid-cols-[1.1fr_1fr]">
        <div className="space-y-6">
          <StudentHomeworkSection studentId={id} studentName={p.full_name ?? 'Student'} />
          <StudentNotesSection studentId={id} />
          <TrialResultSection studentId={id} map={map} />
          <StudentWishes wishes={wishes} />
          <LessonWorkspace studentId={id} />
        </div>
        <div className="space-y-4">
          {!map ? (
            <p className="text-sm text-slate-500 bg-white rounded-2xl border border-slate-200 p-5">
              No test map yet. You can still record speaking and set clusters from the lesson.
            </p>
          ) : (
            <>
              <h2 className="text-lg font-semibold text-slate-800">Next steps (as the student sees them)</h2>
              <NextSteps steps={map.steps} />
              <MapLegend />
              <CompetencyMap map={map} />
            </>
          )}
        </div>
      </div>
    </div>
  )
}
