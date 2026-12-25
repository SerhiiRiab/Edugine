// content_items.data for listen_quiz (Listening Quiz, plan stage 12a).
// A clip (a dialogue, an announcement) and the questions about it. The item
// with `script` starts a clip; the questions after it, up to the next
// `script`, are about the same clip and carry the same `audio_url` (the
// audio API sets it on all of them).
export interface ListenQuizItem {
  question: string
  options: string[]
  correctIndex: number
  /** The clip (lesson-audio bucket). Without one, the teacher reads the script aloud live; tests and homework leave the item out. */
  audio_url?: string
  /** What the clip says — first question of a clip only. «Name: line» per
   *  line; for the voices and the teacher, never sent to students. */
  script?: string
  /** A picture for the recording (lesson-images bucket) — first question of a clip only. */
  image_url?: string
}

export type ListenQuizConfig = Record<string, never>
export type ListenQuizState = Record<string, never>
