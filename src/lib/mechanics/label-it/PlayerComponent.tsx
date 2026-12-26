'use client'

import { useEffect, useMemo, useState } from 'react'
import { Check, X } from 'lucide-react'
import { displayAnswer, isListenTypeCorrect } from '@/lib/self-test/grading'
import { QuizHeader, shuffled, useIndividualQuiz, type IndividualQuizPanelProps } from '@/lib/mechanics/individual-quiz'
import { Stats } from '@/lib/mechanics/sentence-builder/PlayerComponent'
import { pointOf } from './core'
import { LabelPicture } from './picture'

export interface LabelItLiveItem {
  id: string
  text: string
  x: number
  y: number
  new_picture?: boolean
  image_url?: string
  type?: boolean
  extras?: string[]
}

/** Live Label It: the picture with the current point pulsing → pick its
 *  word from the bank (or type it), check. Graded like Listen & Type. */
export function LabelItPlayerPanel(props: IndividualQuizPanelProps<LabelItLiveItem>) {
  const { items } = props
  const quiz = useIndividualQuiz(props)
  const [results, setResults] = useState<Record<number, boolean>>({})
  const at = pointOf(items, quiz.currentIndex)
  const picture = at?.picture
  const bank = useMemo(
    () => (picture ? shuffled(picture.bank, `${props.participantId}:${picture.start}`) : []),
    [picture, props.participantId],
  )
  const [picked, setPicked] = useState<string | null>(null)
  const [typed, setTyped] = useState('')
  useEffect(() => { setPicked(null); setTyped('') }, [quiz.currentIndex])

  const item = items[quiz.currentIndex]
  const text = picture?.type ? typed : picked ?? ''
  const checked = quiz.lastResult !== null

  function check() {
    if (!item || !text.trim()) return
    const ok = isListenTypeCorrect(text, item.text)
    setResults(r => ({ ...r, [quiz.currentIndex]: ok }))
    quiz.answer(ok, { text })
  }

  const marks: Record<number, boolean | undefined> = {}
  picture?.points.forEach((idx, k) => { marks[k] = results[idx] })

  return (
    <div className="flex-1 flex flex-col">
      <QuizHeader {...props} score={quiz.score} currentIndex={quiz.currentIndex} total={items.length} />
      <div className="flex-1 flex flex-col px-4 py-4 gap-4 overflow-y-auto">
        {item && picture && at && (
          <>
            <p className="text-sm text-slate-400">
              {picture.type ? 'Type the word for the pulsing number.' : 'Pick the word for the pulsing number.'}
            </p>
            <LabelPicture imageUrl={picture.image_url} points={picture.items} current={at.number - 1} marks={marks} />
            <p className="text-lg font-bold text-white">What is number {at.number}?</p>

            {picture.type ? (
              <input
                value={typed}
                onChange={e => setTyped(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter' && !checked) { e.preventDefault(); check() } }}
                disabled={checked}
                maxLength={100}
                autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false}
                placeholder="Type the word…"
                aria-label={`Word for number ${at.number}`}
                className={`w-full rounded-2xl border px-4 py-3 text-base text-white bg-slate-800 focus:outline-none ${
                  checked ? (quiz.lastResult ? 'border-emerald-500' : 'border-red-500') : 'border-slate-700 focus:border-violet-500'
                }`}
              />
            ) : (
              <div className="flex flex-wrap gap-2">
                {bank.map(w => (
                  <button key={w} type="button" disabled={checked} onClick={() => setPicked(w)}
                    className={`px-3 py-1.5 rounded-xl border font-semibold text-base transition-all ${
                      picked === w
                        ? checked ? (quiz.lastResult ? 'border-emerald-500 bg-emerald-600 text-white' : 'border-red-500 bg-red-600 text-white') : 'border-violet-400 bg-violet-600 text-white'
                        : 'border-slate-600 bg-slate-700/60 text-slate-100 hover:border-violet-500'
                    }`}>
                    {w}
                  </button>
                ))}
              </div>
            )}

            {!checked && (
              <button type="button" disabled={!text.trim()} onClick={check}
                className="w-full py-3.5 rounded-2xl font-bold text-sm bg-violet-600 hover:bg-violet-500 disabled:opacity-40 disabled:cursor-not-allowed text-white">
                Check
              </button>
            )}
            {checked && (
              <div className="flex items-start gap-2 text-sm">
                {quiz.lastResult
                  ? <><Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" /><span className="text-emerald-300">Correct! <span className="font-semibold">{displayAnswer(item.text)}</span></span></>
                  : <><X className="w-4 h-4 text-red-400 shrink-0 mt-0.5" /><span className="text-red-300">Answer: <span className="font-semibold">{displayAnswer(item.text)}</span></span></>}
              </div>
            )}
          </>
        )}
        <Stats correct={quiz.correctCount} score={quiz.score} left={Math.max(0, items.length - quiz.currentIndex - (checked ? 1 : 0))} />
      </div>
    </div>
  )
}
