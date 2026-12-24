import { getCurrentProfile } from '@/lib/auth/current-profile'
import { loadStudentNotes } from '@/lib/student-notes'
import { StudentNotes } from './student-notes'

/** Server part of the notes block (staff student pages; the page already checked access). Hidden before 136. */
export async function StudentNotesSection({ studentId }: { studentId: string }) {
  const [me, notes] = await Promise.all([getCurrentProfile(), loadStudentNotes(studentId)])
  if (!me || notes === null) return null
  return (
    <StudentNotes
      studentId={studentId}
      notes={notes.map(n => ({ id: n.id, body: n.body, author: n.author, createdAt: n.createdAt, updatedAt: n.updatedAt, mine: n.authorId === me.user.id || me.role === 'admin' }))}
    />
  )
}
