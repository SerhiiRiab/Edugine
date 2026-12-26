'use client'

// Answer sounds for the student's live exercises (owner, 2026-12-26): a
// bright «ding» for a right answer, a soft low «thud» for a wrong one, a
// higher sparkle on a run of right answers (3, 5, 8…), a short tune when an
// activity ends (brighter for a good result). Synthesized (Web Audio, no
// files), quiet, the same mute as the other sounds (SoundToggle, per
// device). Never in the map test or homework: they don't show right / wrong.

import { soundOut as rawOut } from './spin-sounds'

// The host page renders student panels as previews: their sounds must stay
// silent there (the host screen is often shared on Zoom). SessionHostView
// turns this on while it is mounted.
let hostScreen = false
export function silenceStudentSounds(on: boolean) {
  hostScreen = on
}
const soundOut = () => (hostScreen ? null : rawOut())

let streak = 0
const STREAK_AT = new Set([3, 5, 8, 12, 16, 20])

type Out = NonNullable<ReturnType<typeof soundOut>>

function tone(a: Out, freq: number, start: number, len: number, vol: number, type: OscillatorType = 'sine', glideTo?: number) {
  const { ctx: c, out } = a
  const t = c.currentTime + start
  const o = c.createOscillator()
  o.type = type
  o.frequency.setValueAtTime(freq, t)
  if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t + len)
  const g = c.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012)
  g.gain.exponentialRampToValueAtTime(0.0001, t + len)
  o.connect(g).connect(out)
  o.start(t)
  o.stop(t + len + 0.02)
}

/** One answer of the student's own. */
export function playAnswer(correct: boolean) {
  if (!correct) {
    streak = 0
    const a = soundOut()
    if (!a) return
    tone(a, 220, 0, 0.22, 0.45, 'triangle', 150)
    return
  }
  streak += 1
  const a = soundOut()
  if (!a) return
  if (STREAK_AT.has(streak)) {
    // A run of right answers: a quick rising sparkle.
    ;[880, 1109, 1319, 1760].forEach((f, i) => tone(a, f, i * 0.06, 0.28, 0.32))
    return
  }
  tone(a, 1047, 0, 0.16, 0.38)
  tone(a, 1568, 0.07, 0.28, 0.3)
}

/** An activity ended: `ratio` = share right (0–1), null = not scored. */
export function playFinish(ratio: number | null) {
  streak = 0
  const a = soundOut()
  if (!a) return
  const notes = ratio === null || ratio >= 0.8
    ? [523, 659, 784, 1047]
    : ratio >= 0.5 ? [523, 659, 784] : [523, 587]
  notes.forEach((f, i) => tone(a, f, i * 0.11, i === notes.length - 1 ? 0.5 : 0.22, 0.34, 'triangle'))
}

/** A new activity starts: runs don't carry over. */
export function resetStreak() {
  streak = 0
}

/** The teacher moved the class on (a new activity, the lesson words): a soft «look here» cue. */
export function playCue() {
  const a = soundOut()
  if (!a) return
  tone(a, 784, 0, 0.18, 0.28)
  tone(a, 1175, 0.09, 0.3, 0.24)
}

/** The last seconds of a timer: a quiet tick (5…1), then a «time's up» note at 0. */
export function playTimerTick(secondsLeft: number) {
  const a = soundOut()
  if (!a) return
  if (secondsLeft <= 0) {
    tone(a, 660, 0, 0.18, 0.3, 'triangle')
    tone(a, 440, 0.16, 0.42, 0.3, 'triangle')
    return
  }
  tone(a, secondsLeft <= 2 ? 1320 : 1100, 0, 0.05, 0.22, 'square')
}
