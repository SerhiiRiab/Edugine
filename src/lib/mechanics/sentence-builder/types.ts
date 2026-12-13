// content_items.data for sentence_builder.
export interface SentenceBuilderItem {
  /** The correct sentence; several accepted ones separated by "/". The first
   *  one is cut into the tiles. */
  sentence: string
  /** Extra tiles that don't belong (distractors), or optional words. */
  extras: string[]
  /** Optional line shown above the tiles, e.g. the direct speech to report. */
  prompt?: string
}

export type SentenceBuilderConfig = Record<string, never>
export type SentenceBuilderState = Record<string, never>
