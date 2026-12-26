/**
 * Label It: one picture, numbered points; the student names each point —
 * picks the word from a bank (the picture's words + extras) or types it.
 * One item = one point. An activity can hold several pictures: an item with
 * `new_picture` (and always the first one) starts a picture, and carries the
 * picture's settings (`image_url`, `type`, `extras`) for all its points.
 */
export interface LabelItItem {
  /** The word (other accepted answers after "/"). */
  text: string
  /** Point position on the picture, in % of width / height (0–100). */
  x: number
  y: number
  /** This point starts a new picture (the first item always does). */
  new_picture?: boolean
  /** Picture start only: the picture (lesson-images bucket). */
  image_url?: string
  /** Picture start only: students type the words instead of picking them. */
  type?: boolean
  /** Picture start only: extra words in the bank. */
  extras?: string[]
}

export type LabelItConfig = Record<string, never>
export type LabelItState = Record<string, never>
