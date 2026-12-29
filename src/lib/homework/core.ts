import { matchTarget } from '@/lib/mechanics/listen-match/core'
import { readChat } from '@/lib/mechanics/complete-chat/core'
import { bestIndex, isEnding } from '@/lib/mechanics/dialogue-path/core'

const choicesOf = (data: Record<string, unknown>) =>
  Array.isArray(data.choices) ? (data.choices as Array<{ text?: string }>) : []
import { sourceText } from '@/lib/mechanics/translate-it/core'
// Homework (stage 5, 137; user stories У7 / В8). Pure rules, tested.
// A tutor assigns a lesson to a student or a group; each student does it
// alone in the self-paced player; afterwards they see their score and the
// correct answers (unlike the map test, which shows nothing).

import { isLessonAudioUrl } from '@/lib/lesson-audio'
import { displayAnswer, findTheMistakeWords, mistakeWordIndexes, primaryAnswer, RECORDED_MECHANICS, type ItemAnswer } from '@/lib/self-test/grading'

export const MAX_HOMEWORK_NOTE = 500

export type HomeworkState = 'new' | 'started' | 'done'

export const HOMEWORK_STATE_LABELS: Record<HomeworkState, string> = { new: 'Not started', started: 'In progress', done: 'Done' }

/** A student's state from their homework session (null = none yet). */
export function homeworkState(session: { status: string } | null): HomeworkState {
  if (!session) return 'new'
  return session.status === 'finished' ? 'done' : 'started'
}

/** Percent right of the items that can be answered (a skip counts as wrong). */
export function scorePercent(correct: number, total: number): number | null {
  return total > 0 ? Math.round((correct / total) * 100) : null
}

/** Due date as typed in a date input (YYYY-MM-DD) → end of that day in Kyiv, ISO. null = none. */
export function dueFromInput(s: unknown, now = Date.now()): string | null | 'invalid' {
  if (typeof s !== 'string' || !s.trim()) return null
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s.trim())) return 'invalid'
  // 23:59 Kyiv ≈ 20:59–21:59 UTC; 21:00 UTC is close enough and never the day before.
  const t = Date.parse(`${s.trim()}T21:00:00Z`)
  if (Number.isNaN(t) || t < now - 86400_000 || t > now + 366 * 86400_000) return 'invalid'
  return new Date(t).toISOString()
}

export function cleanNote(s: unknown): string | null {
  if (typeof s !== 'string') return null
  const t = s.trim().slice(0, MAX_HOMEWORK_NOTE)
  return t || null
}

/** Is it late? (open and past due) */
export function isOverdue(dueAt: string | null, state: HomeworkState, now = Date.now()): boolean {
  return !!dueAt && state !== 'done' && Date.parse(dueAt) < now
}

/** Items of an activity that count for the score. */
export function countsForScore(mechanicId: string): boolean {
  return RECORDED_MECHANICS.has(mechanicId)
}

/** An item the student can really answer alone: a Listen & Type item needs
 *  its recording (the self-paced player leaves the others out). */
export function itemCountsForScore(mechanicId: string, data: Record<string, unknown> | null | undefined): boolean {
  if (!countsForScore(mechanicId)) return false
  if (mechanicId === 'dialogue_path') return !isEnding(data)
  return !['listen_type', 'listen_quiz', 'listen_choose', 'listen_match'].includes(mechanicId) || isLessonAudioUrl(data?.audio_url)
}

const blanksOf = (data: Record<string, unknown>) =>
  Array.isArray(data.blanks) ? (data.blanks as Array<Record<string, unknown>>) : []
const optionsOf = (b: Record<string, unknown>) =>
  Array.isArray(b.options) ? (b.options as unknown[]).filter((x): x is string => typeof x === 'string') : []

/** The task as the student saw it, in one line (for the review after finishing). */
export function promptText(mechanicId: string, data: Record<string, unknown>): string {
  switch (mechanicId) {
    case 'fill_the_gap':
    case 'word_choice':
      return String(data.sentence ?? '').replace(/___/g, '…')
    case 'correct_the_mistake':
    case 'find_the_mistake':
      return String(data.incorrect ?? '')
    case 'sentence_builder':
      return String(data.prompt ?? '') || 'Складіть речення'
    case 'listen_type':
      return 'Прослухайте й запишіть'
    case 'translate_it':
      return sourceText(data.source)
    case 'label_it':
      return 'Що на картинці під номером?'
    case 'odd_one_out':
      return (Array.isArray(data.options) ? data.options : []).join(' · ')
    case 'word_formation':
      return `${String(data.sentence ?? '').replace('___', '…')} (${String(data.base ?? '')})`
    case 'rephrase':
      return `${String(data.original ?? '')} → ${String(data.sentence ?? '').replace('___', '…')} (${String(data.keyword ?? '')})`
    case 'dialogue_path':
      return `${String(data.speaker ?? '')}: ${String(data.line ?? '')}`
    case 'complete_chat': {
      const chat = readChat(data.chat)
      const last = chat[chat.length - 1]
      return last ? `${last.name}: ${last.text}` : ''
    }
    case 'listen_quiz':
      return String(data.question ?? '')
    case 'listen_choose':
      return String(data.question ?? '') || 'Що ви почули?'
    case 'true_false':
      return String(data.statement ?? '')
    case 'speed_match':
      return String(data.front ?? '')
    case 'listen_match':
      return 'Прослухайте й з\u2019єднайте'
    default:
      return ''
  }
}

/** The correct answer, shown only after the homework is finished. */
export function correctText(mechanicId: string, data: Record<string, unknown>): string {
  switch (mechanicId) {
    case 'fill_the_gap':
      return blanksOf(data).map(b => displayAnswer(String(b.answer ?? ''))).join(' · ')
    case 'word_choice':
      return blanksOf(data).map(b => optionsOf(b)[Number(b.correctIndex)] ?? '').join(' · ')
    case 'correct_the_mistake':
      return displayAnswer(String(data.correct ?? ''))
    case 'sentence_builder':
      return displayAnswer(String(data.sentence ?? ''))
    case 'listen_type':
    case 'translate_it':
    case 'label_it':
      return displayAnswer(String(data.text ?? ''))
    case 'odd_one_out':
      return String((Array.isArray(data.options) ? data.options : [])[Number(data.correctIndex)] ?? '')
    case 'word_formation':
    case 'rephrase':
      return displayAnswer(String(data.answer ?? ''))
    case 'dialogue_path':
      return String(choicesOf(data)[bestIndex(data)]?.text ?? '')
    case 'complete_chat':
      return Array.isArray(data.options)
        ? String(data.options[Number(data.correctIndex)] ?? '')
        : displayAnswer(String(data.answer ?? ''))
    case 'listen_quiz':
    case 'listen_choose':
      return String((Array.isArray(data.options) ? data.options : [])[Number(data.correctIndex)] ?? '')
    case 'find_the_mistake': {
      const words = findTheMistakeWords(String(data.incorrect ?? ''))
      const wrong = mistakeWordIndexes(String(data.incorrect ?? ''), String(data.correct ?? '')).map(i => words[i]).join(' ')
      return `${wrong} → ${primaryAnswer(String(data.correct ?? ''))}`
    }
    case 'true_false':
      return data.isTrue === true ? 'True' : 'False'
    case 'speed_match':
      return String(data.back ?? '')
    case 'listen_match':
      return matchTarget(data)
    default:
      return ''
  }
}

/** What the student answered, as text (speed_match: the server passes the chosen meaning). */
export function givenText(answer: ItemAnswer | null, data: Record<string, unknown>, chosenMeaning?: string | null): string {
  if (!answer) return ''
  switch (answer.mechanic) {
    case 'fill_the_gap':
      return answer.blanks.map(b => (b ?? '').trim() || '—').join(' · ')
    case 'word_choice':
      return answer.selections.map((s, i) => (s === null ? '—' : optionsOf(blanksOf(data)[i] ?? {})[s] ?? '—')).join(' · ')
    case 'correct_the_mistake':
    case 'sentence_builder':
    case 'listen_type':
    case 'translate_it':
    case 'label_it':
      return answer.text.trim() || '—'
    case 'odd_one_out':
      return answer.choice === null ? '—' : String((Array.isArray(data.options) ? data.options : [])[answer.choice] ?? '—')
    case 'word_formation':
    case 'rephrase':
      return answer.text.trim() || '—'
    case 'dialogue_path':
      return answer.choice === null ? '—' : String(choicesOf(data)[answer.choice]?.text ?? '—')
    case 'complete_chat':
      return answer.choice !== null
        ? String((Array.isArray(data.options) ? data.options : [])[answer.choice] ?? '—')
        : (answer.text ?? '').trim() || '—'
    case 'find_the_mistake':
      return answer.word === null ? '—' : findTheMistakeWords(String(data.incorrect ?? ''))[answer.word] ?? '—'
    case 'true_false':
      return answer.value === null ? '—' : answer.value ? 'True' : 'False'
    case 'speed_match':
    case 'listen_match':
      return chosenMeaning ?? (answer.choice ? '?' : '—')
    case 'listen_quiz':
    case 'listen_choose':
      return answer.choice === null ? '—' : String((Array.isArray(data.options) ? data.options : [])[answer.choice] ?? '—')
  }
}

// ── Per-lesson homework (144) ────────────────────────────────────────────────

export interface LiveResultRef { lesson_id: string; host_id: string | null; recorded_at: string }
export interface HomeworkLessonRef { id: string; homework_for: string; created_at: string }

/** Homework to give a student automatically: for each lesson they were in
 *  (a live result) that has a homework lesson written before that result,
 *  one row — unless they already got it (also a removed one). `created_by`
 *  is the host of their first such lesson. */
export function autoHomeworkToCreate(results: LiveResultRef[], homeworkLessons: HomeworkLessonRef[], alreadyGiven: Set<string>): { lesson_id: string; created_by: string | null }[] {
  const out: { lesson_id: string; created_by: string | null }[] = []
  for (const hw of homeworkLessons) {
    if (alreadyGiven.has(hw.id)) continue
    const first = results
      .filter(r => r.lesson_id === hw.homework_for && r.recorded_at >= hw.created_at)
      .sort((a, b) => a.recorded_at.localeCompare(b.recorded_at))[0]
    if (first) out.push({ lesson_id: hw.id, created_by: first.host_id })
  }
  return out
}
