'use client'

import { useState, useTransition } from 'react'
import { toast } from 'sonner'
import { Check, Plus, Trash2 } from 'lucide-react'
import { addOwnWord, deleteMyWord, setWordKnown } from '@/lib/actions/my-words'
import { vocabDisplay } from '@/lib/lesson-vocabulary'
import type { MyWord } from '@/lib/my-words'

/** «Мій словник» (112): add a word, mark «знаю», delete. The page re-renders after each change. */
export function MyWordsManager({ words }: { words: MyWord[] }) {
  const [word, setWord] = useState('')
  const [translation, setTranslation] = useState('')
  const [example, setExample] = useState('')
  const [pending, start] = useTransition()
  const learning = words.filter(w => !w.known).length

  function add(e: React.FormEvent) {
    e.preventDefault()
    start(async () => {
      const res = await addOwnWord({ word, translation, example })
      if (!res.ok) { toast.error(res.error); return }
      setWord(''); setTranslation(''); setExample('')
    })
  }

  const input = 'w-full rounded-xl border border-slate-200 focus:border-violet-400 outline-none px-3 py-2 text-sm'

  return (
    <div className="space-y-4">
      <form onSubmit={add} className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
        <p className="text-sm font-semibold text-slate-700">Додати слово</p>
        <div className="grid sm:grid-cols-2 gap-2">
          <input value={word} onChange={e => setWord(e.target.value)} maxLength={80} placeholder="Слово англійською" aria-label="Слово" className={input} />
          <input value={translation} onChange={e => setTranslation(e.target.value)} maxLength={200} placeholder="Переклад чи пояснення" aria-label="Переклад" className={input} />
        </div>
        <input value={example} onChange={e => setExample(e.target.value)} maxLength={300} placeholder="Приклад (необов’язково)" aria-label="Приклад" className={input} />
        <button type="submit" disabled={pending || !word.trim() || !translation.trim()}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold disabled:opacity-50">
          <Plus className="w-4 h-4" /> Додати
        </button>
      </form>

      {words.length === 0 ? (
        <p className="text-sm text-slate-500 px-1">
          Тут поки порожньо. Додайте слово вище або натисніть «У мій словник» біля слова, коли викладач показує слова уроку.
        </p>
      ) : (
        <section className="bg-white rounded-3xl border border-slate-200 px-5 py-2">
          <p className="text-xs text-slate-400 pt-3">Вчу: {learning} · Знаю: {words.length - learning}</p>
          <ul className="divide-y divide-slate-100">
            {words.map(w => <WordRow key={w.id} w={w} />)}
          </ul>
        </section>
      )}
    </div>
  )
}

function WordRow({ w }: { w: MyWord }) {
  const [pending, start] = useTransition()
  const d = vocabDisplay(w)
  return (
    <li className={`py-3 flex items-start gap-3 ${w.known ? 'opacity-60' : ''}`}>
      <div className="flex-1 min-w-0 grid sm:grid-cols-[minmax(7rem,12rem)_1fr] gap-x-4">
        <p className="font-semibold text-violet-700 break-words">{w.word}</p>
        <div className="min-w-0 text-sm">
          <p className="text-slate-800">{d.main}</p>
          {d.note && <p className="text-slate-500">{d.note}</p>}
          {w.example && <p className="italic text-slate-500">{w.example}</p>}
        </div>
      </div>
      <button
        type="button"
        disabled={pending}
        onClick={() => start(async () => { if (!(await setWordKnown(w.id, !w.known)).ok) toast.error('Не вдалося зберегти') })}
        className={`shrink-0 inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-lg border ${
          w.known ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-slate-200 text-slate-500 hover:border-emerald-300 hover:text-emerald-700'
        }`}
        aria-pressed={w.known}
      >
        <Check className="w-3.5 h-3.5" /> Знаю
      </button>
      <button
        type="button"
        disabled={pending}
        onClick={() => start(async () => { if (!(await deleteMyWord(w.id)).ok) toast.error('Не вдалося видалити') })}
        className="shrink-0 p-1.5 rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-500"
        aria-label={`Видалити ${w.word}`}
      >
        <Trash2 className="w-4 h-4" />
      </button>
    </li>
  )
}
