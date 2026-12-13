// Answer checking shared by the live mechanic panels (instant feedback) and
// the server (item_responses.auto_correct — the server never trusts the
// browser's verdict, and in a self-paced test the browser never even gets the
// correct answers).
//
// auto_correct is three-valued: true / false / null = skipped (the student
// wrote "?", left it empty or pressed «Не знаю»). For the competency map a
// skip is not a mistake: it means "fog", a mistake means "border".
//
// Stage 4 adds spelling tolerance on top of this ("small spelling slips don't
// count when the form is right"); answer_raw is stored so it can be re-graded.

/** Several correct answers are separated by "/" ("am/'m"). */
export function acceptedAnswers(answer: string): string[] {
  return answer.split('/').map(a => a.trim()).filter(Boolean)
}

/** How a list of correct answers is shown to a teacher. */
export function displayAnswer(answer: string): string {
  return acceptedAnswers(answer).join(' / ')
}

/** The first listed correct answer: used where one is needed (diffs). */
export function primaryAnswer(answer: string): string {
  return acceptedAnswers(answer)[0] ?? answer.trim()
}

// Contractions are expanded on both sides, so "don't" = "do not" and
// "I'm" = "I am". 's and 'd are left alone: they are ambiguous (is/has,
// would/had) and the grammar point often depends on which one it is.
const CONTRACTIONS: Array<[RegExp, string]> = [
  [/\bwon't\b/g, 'will not'],
  [/\bshan't\b/g, 'shall not'],
  [/\bcan't\b/g, 'can not'],
  [/\bcannot\b/g, 'can not'],
  [/n't\b/g, ' not'],
  [/'m\b/g, ' am'],
  [/'re\b/g, ' are'],
  [/'ve\b/g, ' have'],
  [/'ll\b/g, ' will'],
]

/** Case, spacing, curly quotes, contractions, closing punctuation. */
export function normalizeAnswer(s: string): string {
  let t = s
    .toLowerCase()
    .replace(/[‘’ʼ`´]/g, "'")
    .replace(/[“”«»]/g, '"')
  for (const [re, to] of CONTRACTIONS) t = t.replace(re, to)
  return t
    .replace(/[.!?…]+\s*$/u, '')
    .replace(/\s+([,;:.!?])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
}

/** "?" or nothing: the student doesn't know. */
export function isSkipText(given: string | null | undefined): boolean {
  const t = (given ?? '').trim()
  return t === '' || /^\?+$/.test(t)
}

export function isFillTheGapBlankCorrect(given: string | null | undefined, answer: string): boolean {
  if (isSkipText(given)) return false
  const g = normalizeAnswer(given ?? '')
  return acceptedAnswers(answer).some(a => normalizeAnswer(a) === g)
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

/** Kept for the live Correct the Mistake panel. */
export function normalizeSentence(s: string): string {
  return normalizeAnswer(s)
}

/** The correct sentence may list alternatives: "I saw it./I watched it." */
export function isCorrectTheMistakeCorrect(text: string, correct: string): boolean {
  if (isSkipText(text)) return false
  const g = normalizeAnswer(text)
  return acceptedAnswers(correct).some(c => normalizeAnswer(c) === g)
}

/** Mechanics whose answers are recorded item by item in a self-paced test. */
export const RECORDED_MECHANICS = new Set(['fill_the_gap', 'word_choice', 'correct_the_mistake'])

/** Shown on its own screen in a self-paced test (instructions, a text). */
export const SELF_TEST_CONTENT_MECHANICS = new Set(['content_block'])

export type ItemAnswer =
  | { mechanic: 'fill_the_gap'; blanks: Array<string | null> }
  | { mechanic: 'word_choice'; selections: Array<number | null> }
  | { mechanic: 'correct_the_mistake'; text: string }

/** Nothing answered at all: every blank "?"/empty, nothing chosen. */
export function isSkippedAnswer(answer: ItemAnswer): boolean {
  switch (answer.mechanic) {
    case 'fill_the_gap':
      return answer.blanks.every(b => isSkipText(b))
    case 'word_choice':
      return answer.selections.every(s => s === null)
    case 'correct_the_mistake':
      return isSkipText(answer.text)
  }
}

/** Grade an answer against the item's stored data (server side). null = skipped. */
export function gradeItemAnswer(answer: ItemAnswer, data: Record<string, unknown>): boolean | null {
  if (isSkippedAnswer(answer)) return null
  switch (answer.mechanic) {
    case 'fill_the_gap':
      return isFillTheGapItemCorrect(answer.blanks, (data.blanks as Array<{ answer: string }>) ?? [])
    case 'word_choice':
      return isWordChoiceItemCorrect(answer.selections, (data.blanks as Array<{ correctIndex: number }>) ?? [])
    case 'correct_the_mistake':
      return isCorrectTheMistakeCorrect(answer.text, String(data.correct ?? ''))
  }
}
