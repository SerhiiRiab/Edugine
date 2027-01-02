import { ResendInviteButton } from '@/components/school/add-student'
import { inviteStatus } from '@/lib/school/add-student-core'
import { MAP_STATES, type StudentListRow } from '@/lib/school/students-core'
import type { MapState } from '@/lib/map/engine'

// Cells shared by «Студенти» and «Воронка»: the map summary and who added
// the student. Colours match the student map (STATE_META).
export const STATE_EN: Record<MapState, { label: string; bar: string }> = {
  knows: { label: 'Знаєте', bar: 'bg-emerald-500' },
  passive: { label: 'Впізнаєте', bar: 'bg-sky-500' },
  border: { label: 'Ростете', bar: 'bg-amber-500' },
  fog: { label: 'Не перевірено', bar: 'bg-slate-300' },
  fading: { label: 'Забувається', bar: 'bg-rose-500' },
}

export const fmtDate = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('uk-UA', { day: 'numeric', month: 'short', year: 'numeric' }) : '—')

/** Students the school added: who, invitation, signed in yet. */
export function AddedBy({ row }: { row: StudentListRow }) {
  const school = row.school
  if (!school) return <span className="text-slate-400">—</span>
  const status = inviteStatus(school.lastSignInAt)
  return (
    <div className="space-y-1 min-w-44">
      <div className="text-slate-600">
        {school.addedBy ?? 'Школа'} <span className="text-xs text-slate-400">· {fmtDate(school.addedAt)}</span>
      </div>
      {status.kind === 'signed_in' ? (
        <div className="text-xs text-emerald-700">Входив(-ла) {fmtDate(status.at)}</div>
      ) : (
        <>
          <div className="text-xs text-amber-700">Запрошено, ще не входив(-ла)</div>
          <div className="text-xs text-slate-500">
            {school.inviteSentAt ? <>Запрошення надіслано {fmtDate(school.inviteSentAt)}</> : 'Лист-запрошення не надіслано'}
          </div>
          <ResendInviteButton studentId={row.id} compact />
        </>
      )}
    </div>
  )
}

export function MapBar({ row }: { row: StudentListRow }) {
  if (!row.counts) return <span className="text-xs text-slate-400">Карти ще немає</span>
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
        {counts.knows} знаєте · {counts.border} ростете{row.provisional > 0 && <> · {row.provisional} попередньо</>}
      </p>
    </div>
  )
}

