// Answer checking shared by the player (instant feedback) and the server
// (item_responses.auto_correct — the server never trusts the browser's verdict).
// Stage 4 adds a fuller normalisation (apostrophes, contractions) and
// needs_review on top of this.

/** Fill the Gap: a blank's answer may list alternatives separated by "/". */
export function acceptedAnswers(answer: string): string[] {
  return answer.split('/').map(a => a.trim()).filter(Boolean)
}

/** How a blank's correct answer is shown to the student. */
export function displayAnswer(answer: string): string {
  return acceptedAnswers(answer).join(' / ')
}

function norm(s: string): string {
  return s.trim().replace(/\s+/g, ' ').toLowerCase()
}

export function isFillTheGapBlankCorrect(given: string | null | undefined, answer: string): boolean {
  const g = norm(given ?? '')
  if (!g) return false
  return acceptedAnswers(answer).some(a => norm(a) === g)
}

export function isFillTheGapItemCorrect(
  given: Array<string | null>,
  blanks: Array<{ answer: string }>,
): boolean {
  return blanks.length > 0 && blanks.every((b, i) => isFillTheGapBlankCorrect(given[i], b.answer))
}

export function isWordChoiceItemCorrect(
  selections: Array<number | null>,
  blanks: Array<{ correctIndex: number }>,
): boolean {
  return blanks.length > 0 && blanks.every((b, i) => selections[i] === b.correctIndex)
}

export function normalizeSentence(s: string): string {
  return norm(s)
}

export function isCorrectTheMistakeCorrect(text: string, correct: string): boolean {
  return normalizeSentence(text) === normalizeSentence(correct)
}

/** Mechanics whose answers are recorded item by item in a self-paced test. */
export const RECORDED_MECHANICS = new Set(['fill_the_gap', 'word_choice', 'correct_the_mistake'])

export type ItemAnswer =
  | { mechanic: 'fill_the_gap'; blanks: Array<string | null> }
  | { mechanic: 'word_choice'; selections: Array<number | null> }
  | { mechanic: 'correct_the_mistake'; text: string }

/** Grade an answer against the item's stored data (server side). */
export function gradeItemAnswer(answer: ItemAnswer, data: Record<string, unknown>): boolean {
  switch (answer.mechanic) {
    case 'fill_the_gap':
      return isFillTheGapItemCorrect(answer.blanks, (data.blanks as Array<{ answer: string }>) ?? [])
    case 'word_choice':
      return isWordChoiceItemCorrect(answer.selections, (data.blanks as Array<{ correctIndex: number }>) ?? [])
    case 'correct_the_mistake':
      return isCorrectTheMistakeCorrect(answer.text, String(data.correct ?? ''))
  }
}
