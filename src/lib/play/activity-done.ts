// What the student sees between activities (plain data; tested).
// No points (owner, 2026-12-27: «без балів дивних»): how many they got
// right, out of how many, and a short line that fits the result.

export interface ActivityDoneInput {
  correct?: number | null
  incorrect?: number | null
  totalCards?: number | null
}

export type ActivityDoneSummary =
  | { kind: 'scored'; correct: number; total: number; ratio: number; headline: string; detail: string }
  | { kind: 'plain'; headline: string; detail: string }

export function activityDoneSummary(result: ActivityDoneInput | null | undefined, mechanicId: string | null): ActivityDoneSummary {
  const correct = Math.max(0, result?.correct ?? 0)
  const incorrect = Math.max(0, result?.incorrect ?? 0)
  const total = Math.max(result?.totalCards ?? 0, correct + incorrect)
  if (!result || total === 0) return { kind: 'plain', headline: 'Well done!', detail: 'Activity complete.' }

  if (mechanicId === 'use_the_word') {
    return { kind: 'plain', headline: 'Well done!', detail: `${correct} of ${total} cards done.` }
  }
  const ratio = correct / total
  const headline = ratio >= 0.8 ? 'Excellent work!' : ratio >= 0.5 ? 'Good work!' : 'Nice effort!'
  const detail = mechanicId === 'word_cards'
    ? `You knew ${correct} of ${total} words.`
    : ratio < 0.5
      ? `${correct} of ${total} right. Your teacher will go over the tricky ones.`
      : `${correct} of ${total} right.`
  return { kind: 'scored', correct, total, ratio, headline, detail }
}
