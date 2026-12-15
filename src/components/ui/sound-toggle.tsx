'use client'

import { Volume2, VolumeX } from 'lucide-react'
import { setSoundMuted, useSoundMuted } from '@/lib/sound/spin-sounds'

/** Small mute button for the spin sounds; the choice is kept on this device. */
export function SoundToggle({ className = '', style }: { className?: string; style?: React.CSSProperties }) {
  const muted = useSoundMuted()
  return (
    <button
      type="button"
      onClick={() => setSoundMuted(!muted)}
      aria-label={muted ? 'Turn sound on' : 'Turn sound off'}
      title={muted ? 'Sound off' : 'Sound on'}
      className={`inline-flex items-center justify-center rounded-full transition-colors ${className}`}
      style={style}
    >
      {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
    </button>
  )
}
