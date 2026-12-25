// Use the Word: a word or phrase + a speaking task with it. Students answer
// aloud (partner / teacher), then move on — nothing is scored.
export interface UseTheWordItem {
  word: string   // the word / phrase / situation shown on top
  task: string   // what to do with it: answer, tell, ask…
}
export type UseTheWordConfig = Record<string, never>
export interface UseTheWordState { phase: 'waiting' | 'playing' | 'finished' }
