// content_items.data for dialogue_path (Dialogue Path): a conversation the
// student steers. Items in order: steps (the other person says something, the
// student picks a reply) and endings. A reply's quality moves the other
// person's mood; the mood picks the ending when the path runs out.

export type ReplyQuality = 'best' | 'ok' | 'poor'
export type EndingTone = 'good' | 'ok' | 'poor'

export interface DialogueChoice {
  text: string
  quality: ReplyQuality
  /** The other person's reaction, shown right after the reply. */
  reaction?: string
  /** Jump to a later item by its key (a step or an ending); default: the next step. */
  go?: string
  /** The reaction's recording (lesson-audio; PUT …/audio with item + choice). */
  audio_url?: string
}

export interface DialogueStep {
  key?: string
  /** A narrator line before the step: where we are, what happened. */
  scene?: string
  speaker: string
  line: string
  choices: DialogueChoice[]
  /** Why the best reply works — shown after the student answers. */
  tip?: string
  /** The speaker's line as a recording (lesson-audio; PUT …/audio with item). */
  audio_url?: string
}

export interface DialogueEnding {
  key?: string
  ending: EndingTone
  title: string
  line: string
}

export type DialoguePathItem = DialogueStep | DialogueEnding

export type DialoguePathConfig = Record<string, never>
export type DialoguePathState = Record<string, never>
