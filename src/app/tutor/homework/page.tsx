import { redirect } from 'next/navigation'

// Homework is per lesson since 144: given automatically after a live lesson,
// shown on each student's page. The old assign page is gone.
export default function TutorHomeworkPage() {
  redirect('/tutor/students')
}
