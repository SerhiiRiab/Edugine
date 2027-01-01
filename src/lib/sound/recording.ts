// Lesson recordings (listening exercises, Dialogue Path lines and reactions):
// one at a time, and a recording that started by itself doesn't start by
// itself again a moment later (owner, 2027-01-01: «аудіо програвалося по два
// рази»). Pure browser state, shared by every player on the page.

let current: HTMLAudioElement | null = null
const autoStarted = new Map<string, number>()

/** Autoplay window: the same recording doesn't start by itself twice in it.
 *  Long (owner, 2027-01-01: a Listening Quiz clip started over while the
 *  student was answering): a recording starts by itself once in a lesson;
 *  «Listen» / «Again» still play it any time. */
export const AUTOPLAY_GUARD_MS = 10 * 60 * 1000

/** A player removed while its recording played and one for the same recording
 *  shown within this time = the same recording, remounted: it goes on. */
export const HAND_OFF_MS = 1500
const handOffs = new Map<string, { time: number; at: number }>()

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

/** A player goes away while its recording is playing: remember where it was. */
export function handOff(url: string, time: number, now = Date.now()) {
  handOffs.set(url, { time, at: now })
}

/** A new player for this recording: if one was just removed mid-play, the
 *  position to go on from (it plays on, never from the start), else null. */
export function takeHandOff(url: string, now = Date.now()): number | null {
  const h = handOffs.get(url)
  handOffs.delete(url)
  return h && now - h.at <= HAND_OFF_MS ? h.time : null
}

/** Forget everything (tests). */
export function resetRecordings() { current = null; autoStarted.clear(); handOffs.clear() }
