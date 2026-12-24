import Link from 'next/link'
import { requireRole } from '@/lib/auth/current-profile'
import { canUseSchoolCabinet } from '@/lib/auth/roles'
import { loadSchoolStudents } from '@/lib/school/students'
import { filterStudents, MAP_STATES, type StudentListRow } from '@/lib/school/students-core'
import { isTrialStatus, STATUS_LABELS_EN } from '@/lib/trial/types'
import type { MapState } from '@/lib/map/engine'
import { AddStudent, ResendInviteButton } from '@/components/school/add-student'
import { inviteStatus } from '@/lib/school/add-student-core'

export const dynamic = 'force-dynamic'

// Staff UI, English. Colours match the student map (STATE_META).
const STATE_EN: Record<MapState, { label: string; bar: string }> = {
  knows: { label: 'Knows', bar: 'bg-emerald-500' },
  passive: { label: 'Passive', bar: 'bg-sky-500' },
  border: { label: 'Border', bar: 'bg-amber-500' },
  fog: { label: 'Fog', bar: 'bg-slate-300' },
  fading: { label: 'Fading', bar: 'bg-rose-500' },
}

const fmtDate = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—')

/** Students the school added: who, invitation, signed in yet. */
function AddedBy({ row }: { row: StudentListRow }) {
  const school = row.school
  if (!school) return <span className="text-slate-400">—</span>
  const status = inviteStatus(school.lastSignInAt)
  return (
    <div className="space-y-1 min-w-44">
      <div className="text-slate-600">
        {school.addedBy ?? 'Staff'} <span className="text-xs text-slate-400">· {fmtDate(school.addedAt)}</span>
      </div>
      {status.kind === 'signed_in' ? (
        <div className="text-xs text-emerald-700">Signed in {fmtDate(status.at)}</div>
      ) : (
        <>
          <div className="text-xs text-amber-700">Invited, not signed in yet</div>
          <div className="text-xs text-slate-500">
            {school.inviteSentAt ? <>Invitation sent {fmtDate(school.inviteSentAt)}</> : 'Invitation email not sent'}
          </div>
          <ResendInviteButton studentId={row.id} compact />
        </>
      )}
    </div>
  )
}

function MapBar({ row }: { row: StudentListRow }) {
  if (!row.counts) return <span className="text-xs text-slate-400">No map yet</span>
  const counts = row.counts
  const total = MAP_STATES.reduce((n, s) => n + counts[s], 0) || 1
  const title = MAP_STATES.filter(s => counts[s] > 0).map(s => `${STATE_EN[s].label}: ${counts[s]}`).join(' · ')
  return (
    <div className="space-y-1 min-w-40" title={title}>
      <div className="flex h-2.5 w-40 overflow-hidden rounded-full bg-slate-100">
        {MAP_STATES.filter(s => counts[s] > 0).map(s => (
          <span key={s} className={STATE_EN[s].bar} style={{ width: `${(counts[s] / total) * 100}%` }} />
        ))}
      </div>
      <p className="text-xs text-slate-500">
        {counts.knows} knows · {counts.border} border{row.provisional > 0 && <> · {row.provisional} provisional</>}
      </p>
    </div>
  )
}

export default async function SchoolStudentsPage({ searchParams }: { searchParams: Promise<{ q?: string; map?: string }> }) {
  await requireRole(canUseSchoolCabinet)
  const { q = '', map } = await searchParams
  const withMapOnly = map === '1'
  const all = await loadSchoolStudents()
  const rows = filterStudents(all, q, withMapOnly)
  const withMap = all.filter(r => r.counts).length

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 className="text-xl font-semibold text-slate-800">Students</h1>
        <p className="text-sm text-slate-500 mt-1">
          {all.length} student{all.length === 1 ? '' : 's'}, {withMap} with a competency map. Open a student to see the full map,
          next steps, test answers and record a lesson.
        </p>
      </div>
      <AddStudent />
      </div>

      <form className="flex flex-wrap items-center gap-3 text-sm" method="get">
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder="Name or email"
          className="w-64 rounded-lg border border-slate-300 bg-white px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-violet-300"
        />
        <label className="inline-flex items-center gap-2 text-slate-600">
          <input type="checkbox" name="map" value="1" defaultChecked={withMapOnly} className="rounded border-slate-300" />
          With a map only
        </label>
        <button type="submit" className="rounded-lg bg-violet-600 px-3 py-1.5 font-medium text-white hover:bg-violet-700">Show</button>
        {(q || withMapOnly) && <Link href="/school/students" className="text-slate-500 hover:text-slate-800">Reset</Link>}
      </form>

      <div className="flex flex-wrap gap-3 text-xs text-slate-500">
        {MAP_STATES.map(s => (
          <span key={s} className="inline-flex items-center gap-1.5">
            <span className={`h-2.5 w-2.5 rounded-full ${STATE_EN[s].bar}`} />
            {STATE_EN[s].label}
          </span>
        ))}
      </div>

      {rows.length === 0 ? (
        <p className="text-sm text-slate-500 bg-white rounded-2xl border border-slate-200 p-6">
          {all.length === 0 ? 'No students yet.' : 'Nobody matches.'}
        </p>
      ) : (
        <div className="overflow-x-auto bg-white rounded-2xl border border-slate-200">
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase tracking-wide text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 font-medium">Student</th>
                <th className="px-4 py-3 font-medium">Map</th>
                <th className="px-4 py-3 font-medium">Test</th>
                <th className="px-4 py-3 font-medium">Trial lesson</th>
                <th className="px-4 py-3 font-medium">Tutor</th>
                <th className="px-4 py-3 font-medium">Registered</th>
                <th className="px-4 py-3 font-medium">Added by</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map(r => (
                <tr key={r.id} className="hover:bg-slate-50 align-top">
                  <td className="px-4 py-3">
                    <Link href={`/school/students/${r.id}`} className="font-medium text-violet-700 hover:underline">
                      {r.name || 'Student'}
                    </Link>
                    {r.email && <div className="text-xs text-slate-500">{r.email}</div>}
                  </td>
                  <td className="px-4 py-3"><MapBar row={r} /></td>
                  <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                    {r.test === 'finished' ? fmtDate(r.testFinishedAt) : r.test === 'in_progress' ? <span className="text-amber-600">In progress</span> : '—'}
                  </td>
                  <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                    {r.trialStatus ? (isTrialStatus(r.trialStatus) ? STATUS_LABELS_EN[r.trialStatus] : r.trialStatus) : '—'}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{r.tutor ?? '—'}</td>
                  <td className="px-4 py-3 text-slate-500 whitespace-nowrap">{fmtDate(r.registeredAt)}</td>
                  <td className="px-4 py-3"><AddedBy row={r} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
