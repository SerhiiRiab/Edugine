// content_items.data for listen_match (Listen & Match, plan stage 12a).
// One item = one recording and what it matches: students pair every
// recording of the activity with its word / phrase.
export interface ListenMatchItem {
  /** What the recording says (for the voice and the teacher). */
  text: string
  /** What students match it with; default = text (e.g. heard "quarter past three" → "3:15"). */
  match?: string
  audio_url?: string
}

export type ListenMatchConfig = Record<string, never>
export type ListenMatchState = Record<string, never>
