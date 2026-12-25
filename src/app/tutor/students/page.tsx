import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getCurrentProfile } from '@/lib/auth/current-profile'
import { ExternalLink, Users, Video } from 'lucide-react'
import { canManageStudentGroups, canUseSchoolCabinet } from '@/lib/auth/roles'
import { loadTutorGroups } from '@/lib/student-groups/server'
import { assignedStudents } from '@/lib/tutor/access'
import { CallLinkField } from '@/components/tutor/call-link-field'
import { loadStudentCallLinks } from '@/lib/call-links-server'
import { callLinkLabel } from '@/lib/call-links'
import { STATUS_LABELS_EN, isTrialStatus } from '@/lib/trial/types'

export const dynamic = 'force-dynamic'

// Stage 6: students a coordinator assigned to this tutor (trial_requests.tutor_id),
// and the groups the school gave them (110, read only).
export default async function TutorStudentsPage() {
  const me = await getCurrentProfile()
  if (!me) redirect('/login')
  const [students, groups] = await Promise.all([
    assignedStudents(me.user.id),
    loadTutorGroups(me.user.id),
  ])
  const callLinks = await loadStudentCallLinks(students.map(s => s.studentId))

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Students</h1>
        <p className="text-sm text-slate-500 mt-1">
          Your students (you are their main tutor) and students whose trial lesson you teach. Open one to see their competency map and record the lesson.
          {canUseSchoolCabinet(me.role) && <> All students are in the <Link href="/school/students" className="text-violet-600 hover:underline">school cabinet</Link>.</>}
        </p>
      </div>
      {students.length === 0 ? (
        <p className="text-sm text-slate-500 bg-white rounded-2xl border border-slate-200 p-6">
          No students yet. A coordinator names you as a student’s tutor or in a trial lesson request.
        </p>
      ) : (
        <ul className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
          {students.map(s => (
            <li key={s.studentId} className="flex items-center hover:bg-slate-50">
              <Link href={`/tutor/students/${s.studentId}`} className="flex-1 flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3">
                <span className="font-medium text-slate-800 flex-1">{s.name ?? 'Student'}</span>
                {s.studentStatus === 'paused' && (
                  <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700">Paused</span>
                )}
                {s.main && <span className="rounded-full bg-violet-50 px-2 py-0.5 text-xs font-medium text-violet-700">Your student</span>}
                {s.status && (
                  <span className="text-xs text-slate-500">Trial: {isTrialStatus(s.status) ? STATUS_LABELS_EN[s.status] : s.status}</span>
                )}
                <span className="text-sm text-slate-600 w-48 text-right">
                  {!s.status ? '' : s.scheduledAt ? new Date(s.scheduledAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : '—'}
                </span>
              </Link>
              {callLinks.get(s.studentId) && (
                <a href={callLinks.get(s.studentId)} target="_blank" rel="noopener noreferrer"
                  title={`Open this student's call link (${callLinkLabel(callLinks.get(s.studentId)!)})`}
                  className="mr-4 shrink-0 inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-700 hover:border-sky-400">
                  <Video className="w-3.5 h-3.5" /> Call <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </li>
          ))}
        </ul>
      )}
      <section className="space-y-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-800">Your groups</h2>
          <p className="text-sm text-slate-500 mt-1">
            Groups the school assigned to you. Invite a whole group from a live lesson&apos;s waiting room.
            {canManageStudentGroups(me.role)
              ? <> Groups are set up in <Link href="/school/groups" className="text-violet-600 hover:underline">School → Groups</Link>.</>
              : <> A coordinator sets up groups and their students.</>}
          </p>
        </div>
        {groups.length === 0 ? (
          <p className="text-sm text-slate-500 bg-white rounded-2xl border border-slate-200 p-6">No groups yet.</p>
        ) : (
          <ul className="space-y-3">
            {groups.map(g => (
              <li key={g.id} className="bg-white rounded-2xl border border-slate-200 p-5">
                <p className="flex items-center gap-2 font-semibold text-slate-800">
                  <Users className="w-4 h-4 text-violet-500" />
                  {g.name}
                  <span className="text-xs font-normal text-slate-400">
                    {g.members.length} {g.members.length === 1 ? 'student' : 'students'}
                  </span>
                </p>
                {g.callLink !== undefined && (
                  <div className="mt-2"><CallLinkField kind="group" id={g.id} initial={g.callLink ?? null} compact /></div>
                )}
                {g.members.length > 0 && (
                  <ul className="flex flex-wrap gap-2 mt-3">
                    {g.members.map(m => (
                      <li key={m.id}>
                        <Link href={`/tutor/students/${m.id}`} className="inline-block px-3 py-1 rounded-full bg-slate-100 hover:bg-violet-50 text-sm text-slate-700">
                          {m.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
