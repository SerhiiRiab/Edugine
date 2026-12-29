// Which lesson_activities.mode values a given mechanic supports — shared
// between the lesson editor (add-activity flow, activity row badges) and
// the per-activity Settings panel in the content editor.

// Mechanics that only support individual mode
export const INDIVIDUAL_ONLY = new Set(['swipe_battle', 'speed_match', 'fill_the_gap', 'word_cards', 'sentence_builder', 'translate_it', 'label_it', 'complete_chat', 'dialogue_path', 'odd_one_out', 'word_formation', 'rephrase', 'find_the_mistake', 'listen_type', 'listen_quiz', 'listen_choose', 'listen_match', 'use_the_word'])
// Mechanics that only support shared mode
export const SHARED_ONLY = new Set([
  'story_builder', 'talk_time', 'speed_debate', 'roleplay_quest', 'speaking_challenge', 'debate_roulette', 'hidden_role',
  'mission_briefing', 'drama_event', 'taboo', 'elevator_pitch', 'jigsaw_reading', 'predict_verify', 'lesson_board', 'case_study',
])
// Mechanics that support individual OR vote mode
export const VOTE_CAPABLE = new Set(['true_false', 'multiple_choice'])
// Mechanics whose timer duration can only be set ahead of time, via the
// activity's Settings panel (config.timerSeconds) — there is no way to
// change it once a session is live.
//
// speed_debate, debate_roulette, hidden_role, mission_briefing, drama_event,
// taboo and elevator_pitch are NOT here even though their init*State server
// action also reads config.timerSeconds as a fallback default: their Host
// component gives the tutor a duration picker they use live during the
// session (onSetTimerDuration/onSetDuration), which always wins. Asking for
// a duration again at creation time only for it to be immediately
// overridable in-session would be a redundant field, so it's intentionally
// left off the Settings panel for those mechanics — the tutor sets it, and
// starts/pauses it, entirely from the session host view.
export const TIMER_SUPPORTED = new Set(['talk_time'])

export type ActivityMode = 'individual' | 'shared' | 'vote'

/** Modes the editor offers for a mechanic. */
export function allowedModes(mechanicId: string): ActivityMode[] {
  if (SHARED_ONLY.has(mechanicId)) return ['shared']
  if (INDIVIDUAL_ONLY.has(mechanicId)) return ['individual']
  if (VOTE_CAPABLE.has(mechanicId)) return ['individual', 'vote']
  return ['individual', 'shared']
}

export function defaultMode(mechanicId: string): ActivityMode {
  return SHARED_ONLY.has(mechanicId) ? 'shared' : 'individual'
}

/**
 * The mode an activity really runs in. Old rows can hold a mode the
 * mechanic can't run in (e.g. a Roleplay Quest stored as 'individual');
 * the session always runs it in its only mode, so show that one.
 */
export function effectiveMode(mechanicId: string, stored: string | null | undefined): ActivityMode {
  const modes = allowedModes(mechanicId)
  return modes.includes(stored as ActivityMode) ? (stored as ActivityMode) : defaultMode(mechanicId)
}
