'use client'

import { CheckCircle2, StopCircle, Users } from 'lucide-react'
import { avatarBg } from '@/lib/avatar-colors'

interface HostParticipant { id: string; nickname: string; online: boolean; cardIndex: number; correctCount: number; wcViewIndex?: number }
interface HostCard { id: string; word: string; task: string }

export interface UseTheWordHostPanelProps {
  participants: HostParticipant[]
  items: HostCard[]
  isLastActivity: boolean
  isAdvancing: boolean
  isLesson: boolean
  onNextActivity: () => void
  onEndLesson: () => void
  onEndGame: () => void
}

/** Live Use the Word for the host: per student the card on their screen
 *  (word + task) and how many they have done — listen in, move on when most
 *  are done. */
export function UseTheWordHostPanel({ participants, items, isLastActivity, isAdvancing, isLesson, onNextActivity, onEndLesson, onEndGame }: UseTheWordHostPanelProps) {
  const total = items.length
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {participants.map((p, i) => {
          const doneCount = p.correctCount
          const finished = total > 0 && doneCount >= total
          const view = items[p.wcViewIndex ?? p.cardIndex]
          return (
            <div key={p.id} className={`bg-white rounded-2xl border p-4 space-y-3 ${finished ? 'border-emerald-200 bg-emerald-50/50' : 'border-slate-200'}`}>
              <div className="flex items-center gap-3">
                <div className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-sm text-white shrink-0 ${avatarBg(i)}`}>{p.nickname[0]?.toUpperCase()}</div>
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-slate-800 truncate text-sm">{p.nickname}</p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {finished ? <span className="text-emerald-600 font-semibold flex items-center gap-1"><CheckCircle2 className="w-3 h-3" />Done</span> : `${doneCount}/${total} done`}
                  </p>
                </div>
              </div>
              {!finished && view && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wide">Student sees</p>
                    <span className="text-[10px] font-bold uppercase tracking-wide text-sky-500">Card {(p.wcViewIndex ?? p.cardIndex) + 1}/{total}</span>
                  </div>
                  <div className="bg-slate-900 rounded-xl border border-slate-700 px-4 py-3 text-center space-y-1">
                    <p className="text-sm font-bold text-amber-300">{view.word}</p>
                    <p className="text-xs text-slate-100 leading-snug">{view.task}</p>
                  </div>
                </div>
              )}
              {total > 0 && (
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div className={`h-full rounded-full transition-all ${finished ? 'bg-emerald-500' : 'bg-sky-500'}`} style={{ width: `${Math.min(100, (doneCount / total) * 100)}%` }} />
                </div>
              )}
              <div className="flex items-center gap-1.5">
                <span className={`w-2 h-2 rounded-full shrink-0 ${p.online ? 'bg-emerald-400' : 'bg-slate-300'}`} />
                <span className="text-xs text-slate-400">{p.online ? 'Live' : ''}</span>
              </div>
            </div>
          )
        })}
        {participants.length === 0 && (
          <div className="sm:col-span-2 bg-white rounded-2xl border border-slate-200 p-8 flex flex-col items-center gap-3">
            <Users className="w-8 h-8 text-slate-300" />
            <p className="text-slate-400 text-sm">No participants yet</p>
          </div>
        )}
      </div>
      <div className="flex gap-3">
        {isLesson ? (
          <>
            <button onClick={onEndLesson} disabled={isAdvancing}
              className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl border border-slate-200 bg-white hover:bg-red-50 hover:border-red-200 hover:text-red-600 text-slate-400 text-sm font-semibold disabled:opacity-50">
              <StopCircle className="w-4 h-4" />End lesson
            </button>
            <button onClick={isLastActivity ? onEndLesson : onNextActivity} disabled={isAdvancing}
              className={`flex-1 flex items-center justify-center gap-2 disabled:opacity-50 text-white font-bold py-3 rounded-xl text-sm shadow-sm ${isLastActivity ? 'bg-emerald-500 hover:bg-emerald-600' : 'bg-violet-600 hover:bg-violet-700'}`}>
              {isAdvancing ? 'Loading...' : isLastActivity ? 'Finish lesson!' : 'Next activity →'}
            </button>
          </>
        ) : (
          <button onClick={onEndGame} disabled={isAdvancing}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl border border-slate-200 bg-white hover:bg-red-50 hover:border-red-200 hover:text-red-600 text-slate-400 text-sm font-semibold disabled:opacity-50">
            <StopCircle className="w-4 h-4" />End game
          </button>
        )}
      </div>
    </div>
  )
}
