import Link from 'next/link'
import { requireRole } from '@/lib/auth/current-profile'
import { loadStudentLessons } from '@/lib/live-results/student'
import { MyLessonsList } from '@/components/student/my-lessons'
import { StudentSchedule } from '@/components/student/student-schedule'
import { loadStudentSchedule } from '@/lib/schedule/student'

export const metadata = { title: 'Мої уроки — EnGlobal' }

export default async function StudentLessonsPage() {
  const profile = await requireRole((r) => r === 'student', '/start/login')
  const [lessons, schedule] = await Promise.all([loadStudentLessons(profile.user.id), loadStudentSchedule(profile.user.id)])
  return (
    <div className="space-y-4">
      <Link href="/student" className="text-sm text-violet-600 hover:underline">← До кабінету</Link>
      {schedule && <StudentSchedule weekly={schedule.weekly} items={schedule.items} />}
      <h1 className="text-2xl font-bold text-slate-800">Мої уроки</h1>
      <section className="bg-white rounded-3xl border border-slate-200 px-6 py-2">
        {lessons.length === 0
          ? <p className="py-4 text-slate-500 text-sm">Тут з’являться уроки з викладачем, у яких ви брали участь.</p>
          : <MyLessonsList lessons={lessons} />}
      </section>
    </div>
  )
}
