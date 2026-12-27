/**
 * A short "get ready" when the turn passes to a student (owner, 2026-12-27):
 * the turn's timer gets a start time this many seconds in the future, so the
 * clock stays full until then (every computeTimeLeft clamps elapsed at 0) and
 * no state needs a new field. Used by the turn-taking activities.
 */
export const GET_READY_SECONDS = 5

export function startAfterGetReady(nowMs = Date.now()): string {
  return new Date(nowMs + GET_READY_SECONDS * 1000).toISOString()
}

/** Seconds of "get ready" left; 0 when the timer isn't waiting to start. */
export function getReadyLeft(timerRunning: boolean, timerStartedAt: string | null | undefined, nowMs = Date.now()): number {
  if (!timerRunning || !timerStartedAt) return 0
  return Math.max(0, Math.ceil((new Date(timerStartedAt).getTime() - nowMs) / 1000))
}
