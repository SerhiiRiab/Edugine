// content_items.data for listen_choose (Listen & Choose, plan stage 12a).
// Students hear a short phrase and pick what they heard (or what it means,
// or the right reply). Each item has its own recording.
export interface ListenChooseItem {
  /** What the recording says — for the voice and the teacher; never sent to students in tests. */
  text: string
  options: string[]
  correctIndex: number
  /** Optional question; default «What did you hear?». */
  question?: string
  audio_url?: string
  /** A picture shown with the phrase (lesson-images bucket). */
  image_url?: string
}

export type ListenChooseConfig = Record<string, never>
export type ListenChooseState = Record<string, never>
