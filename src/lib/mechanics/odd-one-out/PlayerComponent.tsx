'use client'

import { useEffect, useMemo, useState } from 'react'
import { Check, X } from 'lucide-react'
import { QuizHeader, shuffled, useIndividualQuiz, type IndividualQuizPanelProps } from '@/lib/mechanics/individual-quiz'
import { Stats } from '@/lib/mechanics/sentence-builder/PlayerComponent'

export interface OddOneOutLiveItem { id: string; options: string[]; correctIndex: number; explanation?: string }

/** Live Odd One Out: tap the word that doesn't belong; why is shown after. */
export function OddOneOutPlayerPanel(props: IndividualQuizPanelProps<OddOneOutLiveItem>) {
  const { items } = props
  const quiz = useIndividualQuiz(props)
  const item = items[quiz.currentIndex]
  const [picked, setPicked] = useState<number | null>(null)
  useEffect(() => { setPicked(null) }, [quiz.currentIndex])
  const order = useMemo(
    () => (item ? shuffled(item.options.map((_, i) => i), `${props.participantId}:${item.id}`) : []),
    [item, props.participantId],
  )
  const checked = quiz.lastResult !== null

  function choose(i: number) {
    if (!item || checked) return
    setPicked(i)
    quiz.answer(i === item.correctIndex, { choice: i, text: item.options[i] })
  }

  return (
    <div className="flex-1 flex flex-col">
      <QuizHeader {...props} score={quiz.score} currentIndex={quiz.currentIndex} total={items.length} />
      <div className="flex-1 flex flex-col px-4 py-4 gap-5 overflow-y-auto">
        {item && (
          <>
            <p className="text-sm text-slate-400">Which one doesn&apos;t belong? Be ready to say why.</p>
            <div className="grid grid-cols-2 gap-3">
              {order.map(i => (
                <button key={i} type="button" disabled={checked} onClick={() => choose(i)}
                  className={`rounded-2xl border-2 px-3 py-5 text-lg font-bold transition-colors ${
                    checked && i === item.correctIndex ? 'border-emerald-500 bg-emerald-900/30 text-white'
                    : checked && i === picked ? 'border-red-500 bg-red-900/30 text-white line-through'
                    : 'border-slate-700 bg-slate-800 hover:border-violet-500 text-slate-100'
                  }`}>
                  {item.options[i]}
                </button>
              ))}
            </div>
            {checked && (
              <div className="flex items-start gap-2 text-sm">
                {quiz.lastResult
                  ? <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  : <X className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />}
                <span className={quiz.lastResult ? 'text-emerald-300' : 'text-red-300'}>
                  {quiz.lastResult ? 'Right! ' : <>The odd one: <span className="font-semibold">{item.options[item.correctIndex]}</span>. </>}
                  {item.explanation && <span className="text-slate-300">{item.explanation}</span>}
                </span>
              </div>
            )}
          </>
        )}
        <Stats correct={quiz.correctCount} score={quiz.score} left={Math.max(0, items.length - quiz.currentIndex - (checked ? 1 : 0))} />
      </div>
    </div>
  )
}
