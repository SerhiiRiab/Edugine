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

// ── Sentence Builder ────────────────────────────────────────────────────────

/** The tiles a sentence is cut into: words of the first accepted sentence,
 *  closing punctuation dropped, the first word not capitalised (unless "I"),
 *  so neither gives the order away. */
export function sentenceTiles(sentence: string): string[] {
  const words = primaryAnswer(sentence).replace(/[.!?…]+\s*$/u, '').split(/\s+/).filter(Boolean)
  if (words.length > 0 && !/^I(\b|')/.test(words[0])) words[0] = words[0].charAt(0).toLowerCase() + words[0].slice(1)
  return words
}

export function isSentenceBuilderCorrect(text: string, sentence: string): boolean {
  if (isSkipText(text)) return false
  const g = normalizeAnswer(text)
  return acceptedAnswers(sentence).some(a => normalizeAnswer(a) === g)
}

// ── Listen & Type ───────────────────────────────────────────────────────────

/** A dictation is about hearing, not punctuation: normalizeAnswer, then every
 *  mark but the apostrophe goes. */
export function normalizeDictation(s: string): string {
  return normalizeAnswer(s).replace(/[^\p{L}\p{N}' ]+/gu, ' ').replace(/\s+/g, ' ').trim()
}

function editDistance(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 1) return 2
  const prev = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0]
    prev[0] = i
    for (let j = 1; j <= b.length; j++) {
      const up = prev[j]
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1))
      diag = up
    }
  }
  return prev[b.length]
}

/** Typed (or built from tiles) phrase vs the accepted ones. One slip of a
 *  letter is forgiven in a phrase of 12+ characters (Duolingo forgives typos
 *  too); a missing or wrong word is not. */
export function isListenTypeCorrect(text: string, answer: string): boolean {
  if (isSkipText(text)) return false
  const g = normalizeDictation(text)
  return acceptedAnswers(answer).some(a => {
    const t = normalizeDictation(a)
    if (t === g) return true
    return t.length >= 12 && g.split(' ').length === t.split(' ').length && editDistance(g, t) <= 1
  })
}

// ── Find the Mistake ────────────────────────────────────────────────────────

function sentenceWords(s: string): string[] {
  return s.trim().split(/\s+/).filter(Boolean)
}

/** Positions (in the incorrect sentence's words) that differ from the first
 *  correct sentence — the words a student may tap. LCS word alignment, the
 *  same idea as correct-the-mistake/diff.ts. */
export function mistakeWordIndexes(incorrect: string, correct: string): number[] {
  const a = sentenceWords(incorrect)
  const b = sentenceWords(primaryAnswer(correct))
  const eq = (x: string, y: string) => x.toLowerCase().replace(/[.,!?;:]+$/, '') === y.toLowerCase().replace(/[.,!?;:]+$/, '')
  const dp: number[][] = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0))
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      dp[i][j] = eq(a[i], b[j]) ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1])
    }
  }
  const out: number[] = []
  let i = 0
  let j = 0
  while (i < a.length && j < b.length) {
    if (eq(a[i], b[j])) { i++; j++ } else if (dp[i + 1][j] >= dp[i][j + 1]) { out.push(i); i++ } else { j++ }
  }
  while (i < a.length) { out.push(i); i++ }
  return out
}

/** Why a Find the Mistake item can't be played, or null. The student taps a
 *  word of the incorrect sentence, so the mistake must be a word in it: when
 *  the corrected sentence only adds a word ("She going" → "She is going")
 *  no word counts and every answer would be marked wrong. */
export function findTheMistakeProblem(incorrect: string, correct: string): string | null {
  if (!incorrect.trim() || !correct.trim()) return null
  return mistakeWordIndexes(incorrect, correct).length === 0
    ? 'no word to tap — the corrected sentence only adds a word (or is the same). Use Correct the Mistake for a missing word'
    : null
}

/** Words of a sentence as tapped in a Find the Mistake item. */
export function findTheMistakeWords(incorrect: string): string[] {
  return sentenceWords(incorrect)
}

// ── Self-paced tests ────────────────────────────────────────────────────────

/** Mechanics whose answers are recorded item by item in a self-paced test. */
export const RECORDED_MECHANICS = new Set([
  'fill_the_gap', 'word_choice', 'correct_the_mistake',
  'sentence_builder', 'find_the_mistake', 'speed_match', 'true_false',
  'translate_it', 'label_it', 'complete_chat', 'dialogue_path', 'odd_one_out', 'word_formation', 'rephrase', 'listen_type', 'listen_quiz', 'listen_choose', 'listen_match',
])

/**
 * What an answer shows for the competency map: "production" (the student
 * wrote or built it — П) or "recognition" (picked it — В). Each cluster keeps
 * at least one of each in the item bank (docs/karta/bank.md).
 */
export const EVIDENCE_KIND: Record<string, 'production' | 'recognition'> = {
  fill_the_gap: 'production',
  correct_the_mistake: 'production',
  sentence_builder: 'production',
  listen_type: 'production',
  translate_it: 'production',
  label_it: 'recognition',
  complete_chat: 'recognition',
  dialogue_path: 'recognition',
  odd_one_out: 'recognition',
  word_formation: 'production',
  rephrase: 'production',
  word_choice: 'recognition',
  find_the_mistake: 'recognition',
  speed_match: 'recognition',
  true_false: 'recognition',
  listen_quiz: 'recognition',
  listen_choose: 'recognition',
  listen_match: 'recognition',
}

/** Shown on its own screen in a self-paced test (instructions, a text). */
export const SELF_TEST_CONTENT_MECHANICS = new Set(['content_block'])

export type ItemAnswer =
  | { mechanic: 'fill_the_gap'; blanks: Array<string | null> }
  | { mechanic: 'word_choice'; selections: Array<number | null> }
  | { mechanic: 'correct_the_mistake'; text: string }
  | { mechanic: 'sentence_builder'; text: string }
  | { mechanic: 'listen_type'; text: string }
  | { mechanic: 'translate_it'; text: string }
  | { mechanic: 'label_it'; text: string }
  /** Picked reply: its stored index; written reply: text (choice null). */
  | { mechanic: 'complete_chat'; choice: number | null; text?: string }
  /** The index of the chosen reply in data.choices. */
  | { mechanic: 'dialogue_path'; choice: number | null }
  /** Stored index of the word tapped. */
  | { mechanic: 'odd_one_out'; choice: number | null }
  | { mechanic: 'word_formation' | 'rephrase'; text: string }
  /** Index of the tapped word in the incorrect sentence. */
  | { mechanic: 'find_the_mistake'; word: number | null }
  /** The opaque token of the chosen meaning (see matchToken in self-test actions). */
  | { mechanic: 'speed_match' | 'listen_match'; choice: string | null }
  | { mechanic: 'true_false'; value: boolean | null }
  /** Stored index of the chosen option. */
  | { mechanic: 'listen_quiz' | 'listen_choose'; choice: number | null }

/** Nothing answered at all: every blank "?"/empty, nothing chosen. */
export function isSkippedAnswer(answer: ItemAnswer): boolean {
  switch (answer.mechanic) {
    case 'fill_the_gap':
      return answer.blanks.every(b => isSkipText(b))
    case 'word_choice':
      return answer.selections.every(s => s === null)
    case 'correct_the_mistake':
    case 'sentence_builder':
    case 'listen_type':
    case 'translate_it':
    case 'label_it':
      return isSkipText(answer.text)
    case 'complete_chat':
      return answer.choice === null && isSkipText(answer.text ?? '')
    case 'dialogue_path':
      return answer.choice === null
    case 'odd_one_out':
      return answer.choice === null
    case 'word_formation':
    case 'rephrase':
      return isSkipText(answer.text)
    case 'find_the_mistake':
      return answer.word === null
    case 'speed_match':
    case 'listen_match':
      return answer.choice === null
    case 'true_false':
      return answer.value === null
    case 'listen_quiz':
    case 'listen_choose':
      return answer.choice === null
  }
}

/**
 * Grade an answer against the item's stored data (server side). null = skipped.
 * speed_match needs the expected token, which only the server can compute.
 */
export function gradeItemAnswer(
  answer: ItemAnswer,
  data: Record<string, unknown>,
  ctx: { expectedMatchToken?: string } = {},
): boolean | null {
  if (isSkippedAnswer(answer)) return null
  switch (answer.mechanic) {
    case 'fill_the_gap':
      return isFillTheGapItemCorrect(answer.blanks, (data.blanks as Array<{ answer: string }>) ?? [])
    case 'word_choice':
      return isWordChoiceItemCorrect(answer.selections, (data.blanks as Array<{ correctIndex: number }>) ?? [])
    case 'correct_the_mistake':
      return isCorrectTheMistakeCorrect(answer.text, String(data.correct ?? ''))
    case 'sentence_builder':
      return isSentenceBuilderCorrect(answer.text, String(data.sentence ?? ''))
    case 'listen_type':
    case 'translate_it':
    case 'label_it':
      return isListenTypeCorrect(answer.text, String(data.text ?? ''))
    case 'dialogue_path': {
      const c = Array.isArray(data.choices) ? (data.choices as Array<{ quality?: string }>) : []
      return answer.choice !== null && c[answer.choice]?.quality === 'best'
    }
    case 'complete_chat':
      return Array.isArray(data.options)
        ? answer.choice !== null && answer.choice === data.correctIndex
        : isListenTypeCorrect(answer.text ?? '', String(data.answer ?? ''))
    case 'odd_one_out':
      return answer.choice === data.correctIndex
    case 'word_formation':
    case 'rephrase':
      return isFillTheGapBlankCorrect(answer.text, String(data.answer ?? ''))
    case 'find_the_mistake':
      return answer.word !== null
        && mistakeWordIndexes(String(data.incorrect ?? ''), String(data.correct ?? '')).includes(answer.word)
    case 'speed_match':
    case 'listen_match':
      return !!ctx.expectedMatchToken && answer.choice === ctx.expectedMatchToken
    case 'true_false':
      return answer.value === (data.isTrue === true)
    case 'listen_quiz':
    case 'listen_choose':
      return answer.choice === data.correctIndex
  }
}
