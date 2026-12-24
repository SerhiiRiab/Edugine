// Student-facing (Ukrainian) wording for homework.
import { isOverdue, type HomeworkState } from './core'

export const STUDENT_STATE: Record<HomeworkState, string> = { new: 'Чекає', started: 'Розпочато', done: 'Зроблено' }

export function dueLabel(dueAt: string | null, state: HomeworkState, now = Date.now()): string | null {
  if (!dueAt) return null
  const d = new Date(dueAt).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', timeZone: 'Europe/Kyiv' })
  return isOverdue(dueAt, state, now) ? `Термін минув ${d}` : `До ${d}`
}
