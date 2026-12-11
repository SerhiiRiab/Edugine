// Swipe Battle labels — content_sets.swipe_left_label / swipe_right_label
// (082) are the source of truth. Reading order everywhere:
//   content_sets label → legacy config label (lesson_activities.config or
//   sessions.config) → undefined, which every view turns into
//   DEFAULT_LEFT_LABEL / DEFAULT_RIGHT_LABEL.

export const SWIPE_LABEL_MAX = 40

/** First non-blank string among the candidates, trimmed; undefined if none. */
export function pickSwipeLabel(...candidates: unknown[]): string | undefined {
  for (const c of candidates) {
    if (typeof c === 'string' && c.trim()) return c.trim()
  }
  return undefined
}
