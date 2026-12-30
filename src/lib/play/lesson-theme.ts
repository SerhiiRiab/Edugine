import { useSyncExternalStore } from 'react'

/**
 * The student's live-lesson theme (owner, 2026-12-29): light by default, a
 * light / dark switch next to the sound button, remembered on this device
 * for the next lessons. Panels move to light a few per PR: a mechanic not in
 * `LIGHT_READY_MECHANICS` keeps the dark look even when light is chosen.
 */
export type LessonTheme = 'light' | 'dark'

const THEME_KEY = 'edugine-play-theme'
const listeners = new Set<() => void>()
let memTheme: LessonTheme | null = null

export function readLessonTheme(): LessonTheme {
  if (typeof window === 'undefined') return 'light'
  try {
    return window.localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

export function setLessonTheme(theme: LessonTheme) {
  try {
    if (theme === 'dark') window.localStorage.setItem(THEME_KEY, 'dark')
    else window.localStorage.removeItem(THEME_KEY)
  } catch { /* private mode: keep it for this page only */ }
  memTheme = theme
  listeners.forEach(l => l())
}

function current(): LessonTheme {
  if (memTheme === null) memTheme = readLessonTheme()
  return memTheme
}

export function useLessonTheme(): LessonTheme {
  return useSyncExternalStore(
    l => { listeners.add(l); return () => { listeners.delete(l) } },
    current,
    () => 'light',
  )
}

/**
 * Student panels checked on the light theme (screenshots, both themes): a
 * mechanic id = every mode, `mechanic:mode` = that mode only.
 */
export const LIGHT_READY_MECHANICS: ReadonlySet<string> = new Set([
  'multiple_choice',
  'true_false',
  'word_choice',
  'fill_the_gap',
  'correct_the_mistake',
  'word_bank',
  'sorting',
  'sequence',
  'speed_match',
  'swipe_battle',
  'sentence_builder',
  'find_the_mistake',
  'complete_chat',
  'dialogue_path',
  'odd_one_out',
  'translate_it',
  'label_it',
  'word_formation',
  'rephrase',
  'listen_type',
  'listen_quiz',
  'listen_choose',
  'listen_match',
  'word_cards',
  'use_the_word',
  'content_block',
  'talk_time',
  'story_builder',
  'speaking_challenge',
  'taboo',
  'case_study',
  'debate_roulette',
  'elevator_pitch',
  'speed_debate',
  'hidden_role',
  'mission_briefing',
  'drama_event',
  'roleplay_quest',
  'jigsaw_reading',
  'predict_verify',
])

/** Whether the student's screen is light now: the choice, and the panel is ready for it. */
export function isLightNow(theme: LessonTheme, mechanicId: string | null, mode?: string): boolean {
  if (theme !== 'light') return false
  if (mechanicId === null) return true
  return LIGHT_READY_MECHANICS.has(mechanicId) || (!!mode && LIGHT_READY_MECHANICS.has(`${mechanicId}:${mode}`))
}
