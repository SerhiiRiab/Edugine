/** Odd One Out: 3–6 words, one doesn't belong; `explanation` says why
 *  (shown after the answer). Stored like a choice: options + correctIndex. */
export interface OddOneOutItem { options: string[]; correctIndex: number; explanation?: string }
export type OddOneOutConfig = Record<string, never>
export type OddOneOutState = Record<string, never>
