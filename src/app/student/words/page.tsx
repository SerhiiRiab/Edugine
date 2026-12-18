import Link from 'next/link'
import { requireRole } from '@/lib/auth/current-profile'
import { loadMyWords } from '@/lib/my-words'
import { MyWordsManager } from '@/components/student/my-words'

export const metadata = { title: 'Мій словник — Edugine' }

export default async function MyWordsPage() {
  const profile = await requireRole((r) => r === 'student', '/start/login')
  const words = await loadMyWords(profile.user.id)
  return (
    <div className="space-y-4">
      <Link href="/student" className="text-sm text-violet-600 hover:underline">← До кабінету</Link>
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Мій словник</h1>
        <p className="text-slate-500 text-sm mt-1">Ваші слова: з уроків і ті, що ви додали самі. Позначайте «Знаю», коли слово вже ваше.</p>
      </div>
      <MyWordsManager words={words} />
    </div>
  )
}
