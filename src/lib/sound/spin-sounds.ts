'use client'

// Quiet synthesized sounds for the Debate Roulette reel and the Drama Event
// board: no audio files, Web Audio only. On by default, kept low (the class is
// talking anyway); muted per device with SoundToggle (localStorage).
// Browsers only allow sound after the person has touched the page once, so the
// context is unlocked on the first tap / key press anywhere; until then the
// sounds are simply silent.

import { useSyncExternalStore } from 'react'

const MUTE_KEY = 'eg-spin-sound-muted'
const MASTER = 0.3

let ctx: AudioContext | null = null
let master: GainNode | null = null
let noise: AudioBuffer | null = null
let unlockBound = false
const listeners = new Set<() => void>()

function audio(): { ctx: AudioContext; out: GainNode } | null {
  if (typeof window === 'undefined') return null
  if (!ctx) {
    const Ctor = window.AudioContext
      || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return null
    try {
      ctx = new Ctor()
    } catch {
      return null
    }
    master = ctx.createGain()
    master.gain.value = MASTER
    master.connect(ctx.destination)
  }
  return { ctx, out: master! }
}

/** Call once from a component: resumes audio on the first tap / key press. */
export function bindAudioUnlock() {
  if (unlockBound || typeof window === 'undefined') return
  unlockBound = true
  const unlock = () => {
    const a = audio()
    if (a && a.ctx.state === 'suspended') void a.ctx.resume()
    if (a && a.ctx.state === 'running') {
      window.removeEventListener('pointerdown', unlock, true)
      window.removeEventListener('keydown', unlock, true)
    }
  }
  window.addEventListener('pointerdown', unlock, true)
  window.addEventListener('keydown', unlock, true)
}

export function isSoundMuted(): boolean {
  if (typeof window === 'undefined') return true
  try {
    return window.localStorage.getItem(MUTE_KEY) === '1'
  } catch {
    return false
  }
}

export function setSoundMuted(muted: boolean) {
  try {
    if (muted) window.localStorage.setItem(MUTE_KEY, '1')
    else window.localStorage.removeItem(MUTE_KEY)
  } catch { /* private mode: keep it for this page only */ }
  memMuted = muted
  listeners.forEach(l => l())
}

let memMuted: boolean | null = null
function muted() {
  if (memMuted === null) memMuted = isSoundMuted()
  return memMuted
}

export function useSoundMuted(): boolean {
  return useSyncExternalStore(
    l => { listeners.add(l); return () => { listeners.delete(l) } },
    muted,
    () => false,
  )
}

/** The audio output when sound is on and unlocked, else null (shared with feedback sounds). */
export function soundOut(): { ctx: AudioContext; out: GainNode } | null {
  return ready()
}

function ready(): { ctx: AudioContext; out: GainNode } | null {
  if (muted()) return null
  const a = audio()
  if (!a || a.ctx.state !== 'running') return null
  return a
}

function noiseBuffer(c: AudioContext): AudioBuffer {
  if (!noise) {
    noise = c.createBuffer(1, Math.round(c.sampleRate * 0.05), c.sampleRate)
    const d = noise.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  }
  return noise
}

/** A short click: the reel passing a face, or a flap falling. */
export function playTick(kind: 'reel' | 'flap' = 'reel') {
  const a = ready()
  if (!a) return
  const { ctx: c, out } = a
  const t = c.currentTime
  const src = c.createBufferSource()
  src.buffer = noiseBuffer(c)
  const filter = c.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.value = kind === 'reel' ? 2600 : 1400
  filter.Q.value = kind === 'reel' ? 6 : 3
  const g = c.createGain()
  const len = kind === 'reel' ? 0.025 : 0.04
  g.gain.setValueAtTime(kind === 'reel' ? 0.9 : 1.1, t)
  g.gain.exponentialRampToValueAtTime(0.001, t + len)
  src.connect(filter).connect(g).connect(out)
  src.start(t)
  src.stop(t + len + 0.01)
}

/** A soft two-note chime when the reel / board stops. */
export function playLand(kind: 'reel' | 'flap' = 'reel') {
  const a = ready()
  if (!a) return
  const { ctx: c, out } = a
  const t = c.currentTime
  const notes = kind === 'reel' ? [1046.5, 1568] : [523.25, 784] // C6 G6 / C5 G5
  notes.forEach((f, i) => {
    const osc = c.createOscillator()
    osc.type = kind === 'reel' ? 'sine' : 'triangle'
    osc.frequency.value = f
    const g = c.createGain()
    const start = t + i * 0.11
    g.gain.setValueAtTime(0.0001, start)
    g.gain.exponentialRampToValueAtTime(0.35, start + 0.015)
    g.gain.exponentialRampToValueAtTime(0.0001, start + 0.7)
    osc.connect(g).connect(out)
    osc.start(start)
    osc.stop(start + 0.75)
  })
}
