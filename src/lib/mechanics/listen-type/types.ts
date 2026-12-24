// content_items.data for listen_type (Listen & Type, plan stage 12a).
export interface ListenTypeItem {
  /** What the recording says = the answer; other accepted spellings after "/". */
  text: string
  /** The recording (lesson-audio bucket). Without one, the teacher reads the
   *  phrase aloud in a live lesson; tests and homework leave the item out. */
  audio_url?: string
  /** Build the phrase from word tiles instead of typing it. */
  tiles?: boolean
  /** Extra tiles that don't belong (tiles only). */
  extras?: string[]
  /** For the person recording: voice, tone, speed. Never shown to students. */
  note?: string
}

export type ListenTypeConfig = Record<string, never>
export type ListenTypeState = Record<string, never>
