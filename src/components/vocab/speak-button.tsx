'use client'

import { useEffect, useRef, useState } from 'react'
import { Volume2 } from 'lucide-react'

// 🔊 next to a word (owner, 2026-12-26): our recording when the word has one
// (ElevenLabs, lessons.vocabulary[].audio_url), else the browser's English voice.

let current: HTMLAudioElement | null = null

function englishVoice(): SpeechSynthesisVoice | null {
  const voices = typeof speechSynthesis !== 'undefined' ? speechSynthesis.getVoices() : []
  const en = voices.filter(v => /^en[-_]/i.test(v.lang))
  const pick = (re: RegExp) => en.find(v => re.test(v.lang) && /google|natural|samantha|daniel|serena|neural/i.test(v.name)) ?? en.find(v => re.test(v.lang))
  return pick(/GB/i) ?? pick(/US/i) ?? en[0] ?? null
}

export function canSpeak(audioUrl?: string): boolean {
  return !!audioUrl || (typeof window !== 'undefined' && 'speechSynthesis' in window)
}

export function speakWord(word: string, audioUrl?: string, onEnd?: () => void) {
  current?.pause()
  if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel()
  if (audioUrl) {
    const a = new Audio(audioUrl)
    current = a
    a.onended = () => onEnd?.()
    a.play().catch(() => { current = null; speakWord(word, undefined, onEnd) })
    return
  }
  if (typeof speechSynthesis === 'undefined') { onEnd?.(); return }
  const u = new SpeechSynthesisUtterance(word)
  const v = englishVoice()
  if (v) u.voice = v
  u.lang = v?.lang ?? 'en-GB'
  u.rate = 0.9
  u.onend = () => onEnd?.()
  u.onerror = () => onEnd?.()
  speechSynthesis.speak(u)
}

export function SpeakButton({ word, audioUrl, size = 'md', className = '' }: { word: string; audioUrl?: string; size?: 'sm' | 'md'; className?: string }) {
  const [ok, setOk] = useState(false)
  const [playing, setPlaying] = useState(false)
  const mounted = useRef(true)
  useEffect(() => {
    setOk(canSpeak(audioUrl))
    // Some browsers load voices late.
    if (typeof speechSynthesis !== 'undefined') speechSynthesis.getVoices()
    return () => { mounted.current = false }
  }, [audioUrl])
  if (!ok) return null
  const box = size === 'sm' ? 'w-7 h-7' : 'w-9 h-9'
  return (
    <button
      type="button"
      onClick={e => { e.stopPropagation(); setPlaying(true); speakWord(word, audioUrl, () => mounted.current && setPlaying(false)) }}
      title="Listen"
      aria-label={`Listen: ${word}`}
      className={`shrink-0 ${box} rounded-full flex items-center justify-center transition-colors ${
        playing ? 'bg-violet-100 text-violet-700' : 'text-slate-400 hover:text-violet-600 hover:bg-violet-50'
      } ${className}`}
    >
      <Volume2 className={size === 'sm' ? 'w-4 h-4' : 'w-[18px] h-[18px]'} />
    </button>
  )
}
