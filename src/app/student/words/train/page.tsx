import Link from 'next/link'
import { requireRole } from '@/lib/auth/current-profile'
import { loadDueWords, loadMyWords } from '@/lib/my-words'
import { WordTrainer } from '@/components/student/word-trainer'
import { SESSION_SIZE, type TrainWord } from '@/lib/word-training'

export const metadata = { title: 'Тренування слів — EnGlobal' }
export const dynamic = 'force-dynamic'

export default async function TrainWordsPage() {
  const profile = await requireRole((r) => r === 'student', '/start/login')
  const [due, all] = await Promise.all([loadDueWords(profile.user.id, SESSION_SIZE), loadMyWords(profile.user.id)])
  const words: TrainWord[] = (due?.words ?? []).map(w => ({ ...w }))
  // Other meanings to choose from: a sample of the whole list.
  const pool: TrainWord[] = all.slice(0, 80).map(w => ({ id: w.id, word: w.word, meaning: w.meaning, translations: w.translations, step: 0 }))
  return (
    <div className="space-y-5">
      <Link href="/student/words" className="text-sm text-violet-600 hover:underline">← До словника</Link>
      <WordTrainer words={words} pool={[...words, ...pool.filter(p => !words.some(w => w.id === p.id))]} dueTotal={due?.due ?? 0} />
    </div>
  )
}
