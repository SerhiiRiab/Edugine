// Word Bank host view (pure, tested): how the class did per gap and how far
// each student is. Grading matches the player: trimmed, case ignored.

export function isWordBankFillCorrect(fill: string | null | undefined, answer: string): boolean {
  return (fill ?? '').trim().toLowerCase() === answer.trim().toLowerCase()
}

export interface WordBankGapStat {
  /** 0-based gap index. */
  gap: number
  answer: string
  correct: number
  /** Students who submitted. */
  of: number
}

/** Per gap: how many of the students who submitted got it right. */
export function wordBankGapStats(
  answers: string[],
  submitted: { wbResults?: boolean[] }[],
): WordBankGapStat[] {
  const done = submitted.filter(p => Array.isArray(p.wbResults))
  return answers.map((answer, gap) => ({
    gap,
    answer,
    correct: done.filter(p => p.wbResults![gap] === true).length,
    of: done.length,
  }))
}

/** The gaps fewer than 60 % got right (most missed first), at most 3. */
export function hardestGaps(stats: WordBankGapStat[]): WordBankGapStat[] {
  return stats
    .filter(s => s.of > 0 && s.correct / s.of < 0.6)
    .sort((a, b) => a.correct / a.of - b.correct / b.of || a.gap - b.gap)
    .slice(0, 3)
}

/** Words of the bank that answer no gap (distractors), case ignored, once each. */
export function wordBankExtras(bank: string[], answers: string[]): string[] {
  const keys = new Set(answers.map(a => a.trim().toLowerCase()))
  const seen = new Set<string>()
  const out: string[] = []
  for (const w of bank) {
    const k = w.trim().toLowerCase()
    if (!k || keys.has(k) || seen.has(k)) continue
    seen.add(k)
    out.push(w)
  }
  return out
}
