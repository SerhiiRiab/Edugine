'use client'

import { useEffect, useState } from 'react'
import { SpeakButton } from '@/components/vocab/speak-button'
import { addLessonWords, myWordsAmong } from '@/lib/actions/my-words'
import { isPhrase, vocabDisplay, type VocabEntry } from '@/lib/lesson-vocabulary'

// The lesson's words in «Матеріали уроку», with «＋ Add to My Vocabulary».
export function LessonWordsList({ words, lessonId }: { words: VocabEntry[]; lessonId: string }) {
  const [saved, setSaved] = useState<Set<string>>(new Set())
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    myWordsAmong(words.map(w => w.word)).then(have => setSaved(new Set(have.map(w => w.toLowerCase())))).catch(() => {})
  }, [words])
  // Shown as saved at once (owner, 2027-01-01: the button reacted slowly); taken
  // back if the server refuses.
  const save = (list: VocabEntry[]) => {
    const keys = list.map(w => w.word.toLowerCase())
    setError(null)
    setSaved(prev => new Set([...prev, ...keys]))
    const undo = (msg: string) => {
      setSaved(prev => { const n = new Set(prev); keys.forEach(k => n.delete(k)); return n })
      setError(msg)
    }
    addLessonWords(list, lessonId)
      .then(r => { if (!r.ok) undo(r.error) })
      .catch(() => undo('Не вдалося зберегти. Спробуйте ще раз.'))
  }
  const unsaved = words.filter(w => !saved.has(w.word.toLowerCase()))
  const phrases = words.filter(isPhrase)
  const groups = [
    { key: 'w', title: phrases.length ? 'Слова' : '', list: words.filter(w => !isPhrase(w)) },
    { key: 'p', title: 'Корисні фрази', list: phrases },
  ]
  const row = (w: VocabEntry) => {
          const d = vocabDisplay(w)
          const isSaved = saved.has(w.word.toLowerCase())
          return (
            <li key={w.word} className="py-2 flex items-start gap-2">
              <SpeakButton word={w.word} audioUrl={w.audio_url} size="sm" className="-ml-1" />
              <div className="flex-1 min-w-0">
                <p className="text-sm"><span className="font-semibold text-slate-800">{w.word}</span> <span className="text-slate-600">— {d.main}</span></p>
                {w.example && <p className="text-xs text-slate-500 mt-0.5 italic">{w.example}</p>}
              </div>
              <button type="button" disabled={isSaved} onClick={() => save([w])} className={`shrink-0 text-xs font-medium rounded-lg px-2 py-1 ${isSaved ? 'text-emerald-700' : 'text-brand-700 hover:bg-brand-50'}`}>
                {isSaved ? '✓ In My Vocabulary' : '＋ Add to My Vocabulary'}
              </button>
            </li>
          )
  }
  return (
    <div className="space-y-2">
      {groups.map(g => g.list.length > 0 && (
        <div key={g.key}>
          {g.title && <p className="pt-2 text-xs font-bold uppercase tracking-wider text-slate-400">{g.title}</p>}
          <ul className="divide-y divide-slate-100">
            {g.list.map(w => row(w))}
          </ul>
        </div>
      ))}
      {unsaved.length > 1 && (
        <button type="button" onClick={() => save(unsaved)} className="rounded-lg bg-brand-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60">
          Add all to My Vocabulary
        </button>
      )}
      {error && <p className="text-sm text-rose-600">{error}</p>}
    </div>
  )
}
