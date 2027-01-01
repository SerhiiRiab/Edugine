// Lesson recordings (listening exercises, Dialogue Path lines and reactions):
// one at a time, and a recording that started by itself doesn't start by
// itself again a moment later (owner, 2027-01-01: «аудіо програвалося по два
// рази»). Pure browser state, shared by every player on the page.

let current: HTMLAudioElement | null = null
const autoStarted = new Map<string, number>()

/** Autoplay window: the same recording doesn't start by itself twice in it. */
export const AUTOPLAY_GUARD_MS = 4000

/** Call before playing: stops whatever other recording is playing. */
export function takeTurn(a: HTMLAudioElement) {
  if (current && current !== a && !current.paused) current.pause()
  current = a
}

/** May this recording start by itself now? Remembers that it did. */
export function claimAutoplay(url: string, now = Date.now()): boolean {
  const last = autoStarted.get(url)
  if (last !== undefined && now - last < AUTOPLAY_GUARD_MS) return false
  autoStarted.set(url, now)
  return true
}

/** The player that claimed it is gone at once (React remounting it): let the
 *  next one start it, so it still plays once. */
export function releaseAutoplay(url: string, claimedAt: number, now = Date.now()) {
  if (now - claimedAt < 400 && autoStarted.get(url) === claimedAt) autoStarted.delete(url)
}

/** Forget everything (tests). */
export function resetRecordings() { current = null; autoStarted.clear() }
