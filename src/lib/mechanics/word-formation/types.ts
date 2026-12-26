/** Word Formation: a sentence with one gap (___) and the base word in
 *  capitals; the student writes the right form (`answer`, alternatives "/"). */
export interface WordFormationItem { sentence: string; base: string; answer: string }
export type WordFormationConfig = Record<string, never>
export type WordFormationState = Record<string, never>
