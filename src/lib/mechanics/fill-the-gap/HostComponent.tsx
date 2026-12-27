'use client'

import { useEffect, useRef, useState } from 'react'
import { StopCircle, Users, CheckCircle2, XCircle } from 'lucide-react'
import type { MechanicHostProps } from '@/lib/mechanics/types'
import type { FillTheGapState, FillTheGapBlank } from './types'
import { avatarBg } from '@/lib/avatar-colors'
import { displayAnswer } from '@/lib/self-test/grading'

export function FillTheGapHostComponent(_props: MechanicHostProps<FillTheGapState>) {
  return null
}

interface HostParticipant {
  id: string
  nickname: string
  online: boolean
  cardIndex: number
  score: number
  correctCount: number
  totalSwipes: number
}

export interface FillTheGapHostPanelProps {
  participants: HostParticipant[]
  totalItems: number
  isLastActivity: boolean
  isAdvancing: boolean
  isLesson: boolean
  onNextActivity: () => void
  onEndLesson: () => void
  onEndGame: () => void
}

export function FillTheGapHostPanel({
  participants,
  totalItems,
  isLastActivity,
  isAdvancing,
  isLesson,
  onNextActivity,
  onEndLesson,
  onEndGame,
}: FillTheGapHostPanelProps) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {participants.map((p, i) => {
          const answered = p.cardIndex
          const accuracy = p.totalSwipes > 0 ? Math.round((p.correctCount / p.totalSwipes) * 100) : null
          const done = answered >= totalItems

          return (
            <div
              key={p.id}
              className={`bg-white rounded-2xl border p-4 space-y-3 transition-all ${
                done ? 'border-emerald-200 bg-emerald-50/50' : 'border-slate-200'
              }`}
            >
              <div className="flex items-center gap-3">
                <div className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-sm text-white shrink-0 ${avatarBg(i)}`}>
                  {p.nickname[0].toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-slate-800 truncate text-sm">{p.nickname}</p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {done
                      ? <span className="text-emerald-600 font-semibold flex items-center gap-1"><CheckCircle2 className="w-3 h-3" />Done</span>
                      : `Q ${answered}/${totalItems}`}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-lg font-black text-violet-600 tabular-nums">{p.correctCount}<span className="text-sm text-slate-400 font-semibold">/{p.totalSwipes}</span></p>
                  <p className="text-xs text-slate-400">right</p>
                </div>
              </div>

              {totalItems > 0 && (
                <div className="space-y-1">
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${done ? 'bg-emerald-500' : 'bg-sky-500'}`}
                      style={{ width: `${Math.min(100, (answered / totalItems) * 100)}%` }}
                    />
                  </div>
                  {accuracy !== null && (
                    <div className="flex justify-between text-xs text-slate-400">
                      <span className="flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3 text-emerald-500" />{p.correctCount} correct
                      </span>
                      <span className="flex items-center gap-1">
                        <XCircle className="w-3 h-3 text-red-400" />{p.totalSwipes - p.correctCount} wrong
                      </span>
                      <span className="font-semibold text-slate-500">{accuracy}%</span>
                    </div>
                  )}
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
            <button
              onClick={onEndLesson}
              disabled={isAdvancing}
              className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl
                border border-slate-200 bg-white hover:bg-red-50 hover:border-red-200
                hover:text-red-600 text-slate-400 text-sm font-semibold
                disabled:opacity-50 transition-colors"
            >
              <StopCircle className="w-4 h-4" />End lesson
            </button>
            {!isLastActivity && (
              <button
                onClick={onNextActivity}
                disabled={isAdvancing}
                className="flex-1 flex items-center justify-center gap-2 bg-violet-600
                  hover:bg-violet-700 disabled:opacity-50 text-white font-bold
                  py-3 rounded-xl text-sm transition-colors shadow-sm"
              >
                {isAdvancing ? 'Loading...' : 'Next activity →'}
              </button>
            )}
            {isLastActivity && (
              <button
                onClick={onEndLesson}
                disabled={isAdvancing}
                className="flex-1 flex items-center justify-center gap-2 bg-emerald-500
                  hover:bg-emerald-600 disabled:opacity-50 text-white font-bold
                  py-3 rounded-xl text-sm transition-colors shadow-sm"
              >
                {isAdvancing ? 'Finishing...' : 'Finish lesson!'}
              </button>
            )}
          </>
        ) : (
          <button
            onClick={onEndGame}
            disabled={isAdvancing}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl
              border border-slate-200 bg-white hover:bg-red-50 hover:border-red-200
              hover:text-red-600 text-slate-400 text-sm font-semibold
              disabled:opacity-50 transition-colors"
          >
            <StopCircle className="w-4 h-4" />End game
          </button>
        )}
      </div>
    </div>
  )
}

// ── FillTheGapIndividualHostPanel ─────────────────────────────────────────────
// Fill the Gap only (Sentence Builder / Find the Mistake keep the panel above):
// the sentence each student is on with what they're typing / picking now, the
// correct answers, a flash of the result after «Check», and once they're done
// every sentence with their fills (green / red + correct). Correctness comes
// from the student's own check (`ftgResults`, alternatives like am/'m already
// counted by isFillTheGapBlankCorrect).

interface FTGHostItem { id: string; sentence: string; blanks: FillTheGapBlank[] }

interface FTGHostParticipant extends HostParticipant {
  ftgAnswers?: Record<number, { fills: (string | null)[]; results: boolean[] }>
  ftgLive?: { questionIndex: number; fills: (string | null)[] }
}

export interface FillTheGapIndividualHostPanelProps extends Omit<FillTheGapHostPanelProps, 'participants'> {
  participants: FTGHostParticipant[]
  items: FTGHostItem[]
}

/** How long the result of a check stays on the card (the student's screen waits 1.8 s). */
const FLASH_MS = 1800

export function FillTheGapIndividualHostPanel({
  participants, items, totalItems, isLastActivity, isAdvancing, isLesson,
  onNextActivity, onEndLesson, onEndGame,
}: FillTheGapIndividualHostPanelProps) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {participants.map((p, i) => (
          <FTGParticipantCard key={p.id} p={p} index={i} items={items} totalItems={totalItems} />
        ))}
        {participants.length === 0 && (
          <div className="sm:col-span-2 bg-white rounded-2xl border border-slate-200 p-8 flex flex-col items-center gap-3">
            <Users className="w-8 h-8 text-slate-300" />
            <p className="text-slate-400 text-sm">No participants yet</p>
          </div>
        )}
      </div>
      <Controls isLesson={isLesson} isLastActivity={isLastActivity} isAdvancing={isAdvancing}
        onNextActivity={onNextActivity} onEndLesson={onEndLesson} onEndGame={onEndGame} />
    </div>
  )
}

function FTGParticipantCard({ p, index, items, totalItems }: {
  p: FTGHostParticipant; index: number; items: FTGHostItem[]; totalItems: number
}) {
  const answered = p.cardIndex
  const done = answered >= totalItems
  const accuracy = p.totalSwipes > 0 ? Math.round((p.correctCount / p.totalSwipes) * 100) : null

  // Flash the sentence just checked, then move on to the next one.
  const [flashIndex, setFlashIndex] = useState<number | null>(null)
  const seen = useRef(answered)
  useEffect(() => {
    if (answered <= seen.current) { seen.current = answered; setFlashIndex(null); return }
    seen.current = answered
    const checked = answered - 1
    if (!p.ftgAnswers?.[checked]) { setFlashIndex(null); return }
    setFlashIndex(checked)
    const t = setTimeout(() => setFlashIndex(null), FLASH_MS)
    return () => clearTimeout(t)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answered])

  const showIndex = flashIndex ?? (!done ? answered : null)
  const shown = showIndex !== null ? items[showIndex] : undefined
  const checked = showIndex !== null ? p.ftgAnswers?.[showIndex] : undefined
  const isFlash = flashIndex !== null && checked !== undefined
  const live = !isFlash && p.ftgLive && p.ftgLive.questionIndex === showIndex ? p.ftgLive.fills : undefined

  return (
    <div className={`bg-white rounded-2xl border p-4 space-y-3 transition-all ${done && !isFlash ? 'border-emerald-200 bg-emerald-50/50' : 'border-slate-200'}`}>
      <div className="flex items-center gap-3">
        <div className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-sm text-white shrink-0 ${avatarBg(index)}`}>
          {p.nickname[0].toUpperCase()}
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-bold text-slate-800 truncate text-sm">{p.nickname}</p>
          <p className="text-xs text-slate-400 mt-0.5">
            {done
              ? <span className="text-emerald-600 font-semibold flex items-center gap-1"><CheckCircle2 className="w-3 h-3" />Done</span>
              : `Q ${answered}/${totalItems}`}
          </p>
        </div>
        <div className="text-right shrink-0">
          <p className="text-lg font-black text-violet-600 tabular-nums">{p.correctCount}<span className="text-sm text-slate-400 font-semibold">/{p.totalSwipes}</span></p>
          <p className="text-xs text-slate-400">right</p>
        </div>
      </div>

      {shown && (
        <div className="space-y-1.5">
          <div>
            <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wide mb-1">
              {isFlash ? `Checked · Q ${showIndex! + 1}` : 'Student sees'}
            </p>
            <div className={`rounded-xl border px-4 py-3 text-center transition-colors ${
              isFlash
                ? checked!.results.every(Boolean) ? 'bg-emerald-950 border-emerald-500' : 'bg-red-950 border-red-500'
                : 'bg-slate-900 border-slate-700'
            }`}>
              <p className="text-xs text-slate-100 leading-relaxed">
                <FilledSentence item={shown} fills={isFlash ? checked!.fills : live} results={isFlash ? checked!.results : undefined} dark />
              </p>
            </div>
          </div>
          <div className="bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-1.5 flex items-start gap-1.5">
            <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0 mt-0.5" />
            <p className="text-[10px] font-semibold text-emerald-700 leading-snug">
              Correct: {shown.blanks.map((b, bi) => shown.blanks.length > 1 ? `${bi + 1}. ${displayAnswer(b.answer)}` : displayAnswer(b.answer)).join('  ')}
            </p>
          </div>
        </div>
      )}

      {totalItems > 0 && (
        <div className="space-y-1">
          <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
            <div className={`h-full rounded-full transition-all ${done ? 'bg-emerald-500' : 'bg-sky-500'}`}
              style={{ width: `${Math.min(100, (answered / totalItems) * 100)}%` }} />
          </div>
          {accuracy !== null && (
            <div className="flex justify-between text-xs text-slate-400">
              <span className="flex items-center gap-1"><CheckCircle2 className="w-3 h-3 text-emerald-500" />{p.correctCount} correct</span>
              <span className="flex items-center gap-1"><XCircle className="w-3 h-3 text-red-400" />{p.totalSwipes - p.correctCount} wrong</span>
              <span className="font-semibold text-slate-500">{accuracy}%</span>
            </div>
          )}
        </div>
      )}

      {/* Breakdown once done: every sentence with this student's fills */}
      {done && !isFlash && items.length > 0 && (
        <div className="space-y-1.5 pt-1 border-t border-slate-100">
          {items.map((it, qi) => {
            const a = p.ftgAnswers?.[qi]
            return (
              <div key={it.id} className="text-xs rounded-lg px-2.5 py-1.5 bg-slate-50">
                <p className="text-slate-600 leading-snug">
                  <FilledSentence item={it} fills={a?.fills} results={a?.results} showCorrect />
                </p>
              </div>
            )
          })}
        </div>
      )}

      <div className="flex items-center gap-1.5">
        <span className={`w-2 h-2 rounded-full shrink-0 ${p.online ? 'bg-emerald-400' : 'bg-slate-300'}`} />
        <span className="text-xs text-slate-400">{p.online ? 'Live' : ''}</span>
      </div>
    </div>
  )
}

/** The sentence with each ___ replaced by the student's fill (empty → ___). */
function FilledSentence({ item, fills, results, dark = false, showCorrect = false }: {
  item: FTGHostItem
  fills?: (string | null)[]
  results?: boolean[]
  dark?: boolean
  showCorrect?: boolean
}) {
  const parts = item.sentence.split('___')
  return (
    <>
      {parts.map((part, bi) => {
        if (bi >= item.blanks.length) return <span key={bi}>{part}</span>
        const value = fills?.[bi]?.trim() ? fills[bi]! : null
        const r = results?.[bi]
        const cls = r === true
          ? (dark ? 'text-emerald-300' : 'text-emerald-600')
          : r === false
            ? (dark ? 'text-red-300' : 'text-red-500')
            : value !== null ? (dark ? 'text-sky-300' : 'text-slate-700') : (dark ? 'text-slate-500' : 'text-slate-300')
        return (
          <span key={bi}>
            {part}
            <span className={`font-semibold underline decoration-dotted underline-offset-2 ${cls}`}>{value ?? '___'}</span>
            {r === false && (showCorrect || dark) && (
              <span className={`${dark ? 'text-emerald-300' : 'text-emerald-600'} text-[10px] font-semibold`}> (correct: {displayAnswer(item.blanks[bi].answer)})</span>
            )}
          </span>
        )
      })}
    </>
  )
}

export function Controls({ isLesson, isLastActivity, isAdvancing, onNextActivity, onEndLesson, onEndGame }: {
  isLesson: boolean; isLastActivity: boolean; isAdvancing: boolean
  onNextActivity: () => void; onEndLesson: () => void; onEndGame: () => void
}) {
  return (
    <div className="flex gap-3">
      {isLesson ? (
        <>
          <button onClick={onEndLesson} disabled={isAdvancing}
            className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl
              border border-slate-200 bg-white hover:bg-red-50 hover:border-red-200
              hover:text-red-600 text-slate-400 text-sm font-semibold disabled:opacity-50 transition-colors"
          >
            <StopCircle className="w-4 h-4" />End lesson
          </button>
          {!isLastActivity && (
            <button onClick={onNextActivity} disabled={isAdvancing}
              className="flex-1 flex items-center justify-center gap-2 bg-violet-600
                hover:bg-violet-700 disabled:opacity-50 text-white font-bold py-3 rounded-xl text-sm transition-colors shadow-sm"
            >
              {isAdvancing ? 'Loading...' : 'Next activity →'}
            </button>
          )}
          {isLastActivity && (
            <button onClick={onEndLesson} disabled={isAdvancing}
              className="flex-1 flex items-center justify-center gap-2 bg-emerald-500
                hover:bg-emerald-600 disabled:opacity-50 text-white font-bold py-3 rounded-xl text-sm transition-colors shadow-sm"
            >
              {isAdvancing ? 'Finishing...' : 'Finish lesson!'}
            </button>
          )}
        </>
      ) : (
        <button onClick={onEndGame} disabled={isAdvancing}
          className="w-full flex items-center justify-center gap-2 py-3 rounded-xl
            border border-slate-200 bg-white hover:bg-red-50 hover:border-red-200
            hover:text-red-600 text-slate-400 text-sm font-semibold disabled:opacity-50 transition-colors"
        >
          <StopCircle className="w-4 h-4" />End game
        </button>
      )}
    </div>
  )
}
