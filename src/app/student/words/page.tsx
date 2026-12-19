import Link from 'next/link'
import { requireRole } from '@/lib/auth/current-profile'
import { loadMyWords } from '@/lib/my-words'
import { MyWordsManager } from '@/components/student/my-words'

export const metadata = { title: 'My Vocabulary — EnGlobal' }

export default async function MyWordsPage() {
  const profile = await requireRole((r) => r === 'student', '/start/login')
  const words = await loadMyWords(profile.user.id)
  return (
    <div className="space-y-5">
      <Link href="/student" className="text-sm text-violet-600 hover:underline">← До кабінету</Link>
      <MyWordsManager words={words} />
    </div>
  )
}
