import Link from 'next/link'
import { requireRole } from '@/lib/auth/current-profile'
import { countDueWords, loadMyWords } from '@/lib/my-words'
import { MyWordsManager } from '@/components/student/my-words'

export const metadata = { title: 'My Vocabulary — EnGlobal' }

export default async function MyWordsPage() {
  const profile = await requireRole((r) => r === 'student', '/start/login')
  const [words, due] = await Promise.all([loadMyWords(profile.user.id), countDueWords(profile.user.id)])
  return (
    <div className="space-y-5">
      <Link href="/student" className="text-sm text-violet-600 hover:underline">← До кабінету</Link>
      <MyWordsManager words={words} due={due} />
    </div>
  )
}
