'use client'

import { Moon, Sun } from 'lucide-react'
import { setLessonTheme, useLessonTheme } from '@/lib/play/lesson-theme'

/**
 * The student's light / dark switch in a live lesson (bottom left, next to the
 * sound), kept on this device. Drawn in the dark classes: inside `.play-light`
 * they turn light by themselves.
 */
export function PlayerThemeToggle({ alone = false }: { alone?: boolean }) {
  const theme = useLessonTheme()
  const dark = theme === 'dark'
  return (
    <button
      type="button"
      onClick={() => setLessonTheme(dark ? 'light' : 'dark')}
      aria-label={dark ? 'Світла тема' : 'Темна тема'}
      title={dark ? 'Увімкнути світлу тему' : 'Увімкнути темну тему'}
      className={`fixed bottom-4 ${alone ? 'left-4' : 'left-16'} z-[100] w-10 h-10 rounded-full flex items-center justify-center shadow-lg backdrop-blur bg-slate-800/90 ring-1 ring-white/10 text-slate-300 hover:text-white hover:bg-slate-700`}
    >
      {dark ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
    </button>
  )
}
