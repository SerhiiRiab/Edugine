'use client'

import { ChevronRight, Mic } from 'lucide-react'
import { avatarBg } from '@/lib/avatar-colors'

/**
 * The students of a turn-taking activity as buttons (owner, 2026-12-27:
 * «надписи студентів зробити кнопками»): the speaker is marked, the next one
 * says "next", a click on anyone else gives them the turn.
 */
export function TurnPicker({ turnOrder, currentIndex, participants, onPick, disabled, busyLabel = 'speaking', scores, title = 'Pass the turn to:' }: {
  turnOrder: string[]
  currentIndex: number
  participants: { id: string; nickname: string }[]
  onPick?: (participantId: string) => void
  disabled?: boolean
  busyLabel?: string
  /** Optional score per student (Taboo). */
  scores?: Record<string, number>
  title?: string
}) {
  const n = turnOrder.length
  if (n === 0) return null
  const nextId = n > 1 ? turnOrder[(currentIndex + 1) % n] : null
  return (
    <div>
      <p className="text-xs font-semibold text-slate-400 mb-2">{onPick ? title : 'Turn order'}</p>
      <div className="flex flex-wrap gap-2">
        {turnOrder.map((pid, i) => {
          const p = participants.find(x => x.id === pid)
          const pIdx = participants.findIndex(x => x.id === pid)
          const name = p?.nickname ?? '???'
          const score = scores ? <span className="text-xs font-bold tabular-nums text-slate-500 bg-slate-100 rounded-md px-1.5">{scores[pid] ?? 0}</span> : null
          const avatar = (
            <span className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold text-white shrink-0 ${avatarBg(pIdx >= 0 ? pIdx : i)}`}>
              {name[0]?.toUpperCase()}
            </span>
          )
          if (i === currentIndex) {
            return (
              <span key={pid} title={busyLabel} className="flex items-center gap-2 pl-1.5 pr-3 py-1.5 rounded-xl border-2 border-emerald-400 bg-emerald-50">
                {avatar}<span className="text-sm font-semibold text-emerald-700">{name}</span>
                <Mic className="w-3.5 h-3.5 text-emerald-600" />{score}
              </span>
            )
          }
          if (!onPick) {
            return (
              <span key={pid} className="flex items-center gap-2 pl-1.5 pr-3 py-1.5 rounded-xl border border-slate-200 bg-white">
                {avatar}<span className="text-sm font-semibold text-slate-600">{name}</span>
                {pid === nextId && <span className="text-[10px] font-bold uppercase tracking-wide text-violet-500">next</span>}{score}
              </span>
            )
          }
          return (
            <button key={pid} type="button" disabled={disabled} onClick={() => onPick(pid)}
              title={`Give the turn to ${name}`}
              className="group flex items-center gap-2 pl-1.5 pr-2.5 py-1.5 rounded-xl border border-slate-300 bg-white shadow-sm hover:border-violet-400 hover:bg-violet-50 hover:shadow active:scale-95 disabled:opacity-50 transition-all">
              {avatar}<span className="text-sm font-semibold text-slate-700 group-hover:text-violet-700">{name}</span>
              {pid === nextId && <span className="text-[10px] font-bold uppercase tracking-wide text-violet-500">next</span>}
              {score}
              <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-violet-600" />
            </button>
          )
        })}
      </div>
    </div>
  )
}
