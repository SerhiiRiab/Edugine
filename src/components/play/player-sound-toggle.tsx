'use client'

import { Volume2, VolumeX } from 'lucide-react'
import { setSoundMuted, useSoundMuted } from '@/lib/sound/spin-sounds'

/** The student's sound switch in a live lesson (bottom left), kept on this device. */
export function PlayerSoundToggle() {
  const muted = useSoundMuted()
  return (
    <button
      type="button"
      onClick={() => setSoundMuted(!muted)}
      aria-label={muted ? 'Увімкнути звук' : 'Вимкнути звук'}
      title={muted ? 'Звук вимкнено' : 'Звук увімкнено'}
      className="fixed bottom-4 left-4 z-[100] w-10 h-10 rounded-full bg-slate-800/90 ring-1 ring-white/10 text-slate-300 hover:text-white hover:bg-slate-700 flex items-center justify-center shadow-lg backdrop-blur"
    >
      {muted ? <VolumeX className="w-[18px] h-[18px]" /> : <Volume2 className="w-[18px] h-[18px]" />}
    </button>
  )
}
