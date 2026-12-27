export interface TalkTimeItem {
  prompt: string
}

export interface TalkTimeConfig {
  // reserved
}

export interface TalkTimeState {
  prompts: string[]
  currentPromptIndex: number
  turnOrder: string[]          // participant IDs in play order
  currentTurnIndex: number
  timerDuration: number        // seconds per turn (from activity config)
  timerRunning: boolean
  timerStartedAt: string | null  // ISO timestamp when timer was last started
  timeLeftAtStart: number        // seconds left when timer was started or paused
  status: 'active' | 'finished'
}

export function computeTimeLeft(state: TalkTimeState): number {
  if (!state.timerRunning || !state.timerStartedAt) return state.timeLeftAtStart
  const elapsed = Math.max(0, Math.floor((Date.now() - new Date(state.timerStartedAt).getTime()) / 1000))
  return Math.max(0, state.timeLeftAtStart - elapsed)
}

/**
 * A short "get ready" when the turn passes to a student: the timer starts
 * this many seconds later (stored as a start time in the future, so the
 * clock stays full until then and old states need nothing else).
 */
export const TALK_PREP_SECONDS = 5

export function talkStartAfterPrep(nowMs = Date.now()): string {
  return new Date(nowMs + TALK_PREP_SECONDS * 1000).toISOString()
}

/** Seconds of "get ready" left (0 when the timer isn't waiting to start). */
export function computeTalkPrepLeft(state: TalkTimeState, nowMs = Date.now()): number {
  if (!state.timerRunning || !state.timerStartedAt) return 0
  return Math.max(0, Math.ceil((new Date(state.timerStartedAt).getTime() - nowMs) / 1000))
}
