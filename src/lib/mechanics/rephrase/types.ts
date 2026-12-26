/** Rephrase (key word transformation): the first sentence, a key word, and
 *  a second sentence with one gap (___) that means the same; the student
 *  fills the gap using the key word (`answer`, alternatives "/"). */
export interface RephraseItem { original: string; keyword: string; sentence: string; answer: string }
export type RephraseConfig = Record<string, never>
export type RephraseState = Record<string, never>
