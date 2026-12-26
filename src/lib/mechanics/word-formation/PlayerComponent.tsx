'use client'

import { useEffect, useState } from 'react'
import { Check, X } from 'lucide-react'
import { displayAnswer, isFillTheGapBlankCorrect } from '@/lib/self-test/grading'
import { QuizHeader, useIndividualQuiz, type IndividualQuizPanelProps } from '@/lib/mechanics/individual-quiz'
import { Stats } from '@/lib/mechanics/sentence-builder/PlayerComponent'
import { GapSentence } from './gap-sentence'

/** One gap item, shared by Word Formation (base) and Rephrase (original + keyword). */
export interface GapLiveItem {
  id: string
  sentence: string
  answer: string
  base?: string
  original?: string
  keyword?: string
}

function GapPanel(props: IndividualQuizPanelProps<GapLiveItem> & { kind: 'word_formation' | 'rephrase' }) {
  const { items, kind } = props
  const quiz = useIndividualQuiz(props)
  const item = items[quiz.currentIndex]
  const [typed, setTyped] = useState('')
  useEffect(() => { setTyped('') }, [quiz.currentIndex])
  const checked = quiz.lastResult !== null

  function check() {
    if (!item || checked || !typed.trim()) return
    quiz.answer(isFillTheGapBlankCorrect(typed, item.answer), { text: typed })
  }

  return (
    <div className="flex-1 flex flex-col">
      <QuizHeader {...props} score={quiz.score} currentIndex={quiz.currentIndex} total={items.length} />
      <div className="flex-1 flex flex-col px-4 py-4 gap-5 overflow-y-auto">
        {item && (
          <>
            <p className="text-sm text-slate-400">
              {kind === 'word_formation'
                ? 'Write the right form of the word in capitals.'
                : 'Complete the second sentence so it means the same as the first. Use the word in capitals (don\'t change it).'}
            </p>
            {kind === 'rephrase' && item.original && (
              <p className="rounded-2xl border border-slate-700 bg-slate-800/60 px-4 py-3 text-base text-slate-200">{item.original}</p>
            )}
            <div className="flex justify-center">
              <span className="rounded-xl bg-amber-400 px-3 py-1 text-sm font-black tracking-wider text-slate-900">
                {kind === 'word_formation' ? item.base : item.keyword}
              </span>
            </div>
            <GapSentence sentence={item.sentence} value={typed} onChange={setTyped} onEnter={check} disabled={checked}
              state={checked ? quiz.lastResult : null} wide={kind === 'rephrase'} />
            {!checked && (
              <button type="button" disabled={!typed.trim()} onClick={check}
                className="w-full py-3.5 rounded-2xl font-bold text-sm bg-violet-600 hover:bg-violet-500 disabled:opacity-40 disabled:cursor-not-allowed text-white">
                Check
              </button>
            )}
            {checked && (
              <div className="flex items-start gap-2 text-sm">
                {quiz.lastResult
                  ? <><Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" /><span className="text-emerald-300">Correct! <span className="font-semibold">{displayAnswer(item.answer)}</span></span></>
                  : <><X className="w-4 h-4 text-red-400 shrink-0 mt-0.5" /><span className="text-red-300">Answer: <span className="font-semibold">{displayAnswer(item.answer)}</span></span></>}
              </div>
            )}
          </>
        )}
        <Stats correct={quiz.correctCount} score={quiz.score} left={Math.max(0, items.length - quiz.currentIndex - (checked ? 1 : 0))} />
      </div>
    </div>
  )
}

export function WordFormationPlayerPanel(props: IndividualQuizPanelProps<GapLiveItem>) {
  return <GapPanel {...props} kind="word_formation" />
}
export function RephrasePlayerPanel(props: IndividualQuizPanelProps<GapLiveItem>) {
  return <GapPanel {...props} kind="rephrase" />
}
