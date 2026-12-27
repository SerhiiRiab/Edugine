export interface SpeakingChallengeItem {
  word: string
}

export interface SpeakingChallengeConfig {}

export interface SpeakingChallengeState {
  words: string[]              // full word pool from items
  shuffleQueue: number[]       // remaining shuffled indices; refilled when exhausted
  currentWord: string          // word currently on screen
  wordHistory: string[]        // last 4 words shown, most recent first
  turnOrder: string[]          // participant IDs
  currentSpeakerIndex: number  // index into turnOrder
  turnStartedAt: string | null // ISO — when current turn began; null during setup
  turnDuration: number         // seconds per turn; 0 = manual
  wordChangedAt: string | null // ISO — when current word appeared; null during setup
  wordInterval: number         // seconds between words; 0 = manual
  status: 'setup' | 'active' | 'finished'
  instructions: string         // from content_set.description — shown above word display
  /** Cards each student has already had (participantId → words). Absent in
   *  states saved before it existed. */
  seenBy?: Record<string, string[]>
}

function shuffleIndices(n: number, avoidLeading?: number): number[] {
  const arr = Array.from({ length: n }, (_, i) => i)
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]]
  }
  if (avoidLeading !== undefined && n > 1 && arr[0] === avoidLeading) {
    [arr[0], arr[1]] = [arr[1], arr[0]]
  }
  return arr
}

export function makeInitialShuffleQueue(n: number): number[] {
  return shuffleIndices(n)
}

/**
 * The next card for `speakerId`. Cards go round in a shuffled queue that
 * refills when it runs out; once cards come round again, each student gets
 * one they haven't had themselves, so a big group repeats less. Only when a
 * student has had every card do they see one again. Pure; tested.
 */
export function pickNextWord(
  state: SpeakingChallengeState,
  speakerId?: string,
): { word: string; shuffleQueue: number[]; seenBy: Record<string, string[]> } {
  const seenBy = { ...(state.seenBy ?? {}) }
  if (state.words.length === 0) return { word: '', shuffleQueue: [], seenBy }
  const seen = new Set(speakerId ? seenBy[speakerId] ?? [] : [])
  const curIdx = state.words.indexOf(state.currentWord)
  const refill = () => shuffleIndices(state.words.length, curIdx >= 0 ? curIdx : undefined)
  let queue = state.shuffleQueue.length > 0 ? [...state.shuffleQueue] : refill()
  const fresh = (q: number[]) => q.findIndex(i => !seen.has(state.words[i]) && i !== curIdx)
  let at = fresh(queue)
  if (at < 0) {
    // Nothing new left in this round for this student: start the next round.
    queue = refill()
    at = fresh(queue)
    if (at < 0) at = 0
  }
  const idx = queue[at]
  queue.splice(at, 1)
  const word = state.words[idx]
  if (speakerId) seenBy[speakerId] = [...(seenBy[speakerId] ?? []), word]
  return { word, shuffleQueue: queue, seenBy }
}

/**
 * A short "get ready" before each turn: the turn's clocks start this many
 * seconds after the card appears, so the speaker can read it and think, and
 * the class sees whose turn it is. Stored as start times in the future, so
 * old states (and the timers) need nothing else.
 */
export const PREP_SECONDS = 5

/** When a turn that begins now should start counting. */
export function turnStartAfterPrep(nowMs = Date.now()): string {
  return new Date(nowMs + PREP_SECONDS * 1000).toISOString()
}

/** Seconds of "get ready" left (0 once the turn is running). */
export function computePrepLeft(state: SpeakingChallengeState, nowMs = Date.now()): number {
  if (state.status !== 'active' || !state.turnStartedAt) return 0
  return Math.max(0, Math.ceil((new Date(state.turnStartedAt).getTime() - nowMs) / 1000))
}

export function computeTurnTimeLeft(state: SpeakingChallengeState): number {
  if (state.turnDuration === 0 || !state.turnStartedAt) return state.turnDuration
  const elapsed = Math.max(0, Math.floor((Date.now() - new Date(state.turnStartedAt).getTime()) / 1000))
  return Math.max(0, state.turnDuration - elapsed)
}

export function computeWordTimeLeft(state: SpeakingChallengeState): number {
  if (state.wordInterval === 0 || !state.wordChangedAt) return state.wordInterval
  const elapsed = Math.max(0, Math.floor((Date.now() - new Date(state.wordChangedAt).getTime()) / 1000))
  return Math.max(0, state.wordInterval - elapsed)
}
