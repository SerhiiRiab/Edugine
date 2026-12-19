// Tips for the host of a live lesson: a short card over the host panel when
// an activity starts (SessionHostView), so a tutor running a mechanic for the
// first time knows what the students see, what the panel shows and when to
// move on. Staff UI, so English; students never see them.
//
// Keyed by `mechanic_id:mode` with the mode the session really runs
// (effectiveMode), so a one-mode mechanic has one key; plus `lesson_words`
// for the words step (115). Button names in quotes are the panel's own.
// A tutor can hide one tip for good or switch them all off
// (profiles.host_tips_off / host_tips_hidden, 117; lib/actions/host-tips.ts).

import { allowedModes, effectiveMode } from '@/lib/mechanics/activity-mode-capabilities'

export interface HostTip {
  title: string
  /** What the students see. */
  students: string
  /** What the host sees. */
  you: string
  /** What to do, and when to move on. */
  next: string
}

/** The words step between activities (lessons.vocabulary_after). */
export const LESSON_WORDS_TIP_KEY = 'lesson_words'

const contentBlock: HostTip = {
  title: 'Reading / Video',
  students: 'Everyone sees the same text or video; discussion questions and True / False cards come up when you start them.',
  you: 'The material, then the questions one by one and who has clicked "Got it".',
  next: 'Give them time to read or watch, then "Start Discussion" or "Start Comprehension Check" ("Reveal Answer" after each card). Finish with "Next activity →".',
}

export const HOST_TIPS: Record<string, HostTip> = {
  [LESSON_WORDS_TIP_KEY]: {
    title: 'Lesson words',
    students: 'Every student sees the lesson\'s words with translations and examples, and can add them to My Vocabulary.',
    you: 'The same word cards, shown to everyone right now.',
    next: 'Go through the words together (say them, ask for an example), then "Next activity →". "Hide for everyone" closes them.',
  },

  // ── Individual practice (each student at their own pace) ──────────────────
  'swipe_battle:individual': {
    title: 'Swipe Battle',
    students: 'Each student swipes cards right (correct / agree) or left (wrong / disagree) at their own pace.',
    you: 'Every student\'s score live; click a student to see their recent answers.',
    next: 'Note the cards many got wrong to discuss. Move on when most have finished: "Next activity →".',
  },
  'speed_match:individual': {
    title: 'Speed Match',
    students: 'Each student matches pairs on their own screen against the clock.',
    you: 'Each student\'s progress and score; "Show pairs" shows the answer key.',
    next: 'When most have "Finished", go over tricky pairs, then "Next activity →".',
  },
  'fill_the_gap:individual': {
    title: 'Fill the Gap',
    students: 'Students type the missing words at their own pace.',
    you: 'Each student\'s fills live, green / red after Check.',
    next: 'Move on when most rows say "Done": "Next activity →".',
  },
  'sentence_builder:individual': {
    title: 'Sentence Builder',
    students: 'Students build each sentence from word tiles at their own pace; some tiles are extra.',
    you: 'The task each student is on, the correct sentence and their answer, green / red after Check.',
    next: 'Use the breakdown at the end to discuss wrong word orders. Move on when most say "Done": "Next activity →".',
  },
  'find_the_mistake:individual': {
    title: 'Find the Mistake',
    students: 'Students tap the wrong word in each sentence at their own pace (a two-word mistake: either word).',
    you: 'The sentence each student is on, the correction and the word they picked, green / red.',
    next: 'Discuss the rule behind the mistakes most missed. Move on when most say "Done": "Next activity →".',
  },
  'word_cards:individual': {
    title: 'Word Cards',
    students: 'Each student flips cards and marks "Knew it" or "Didn\'t know".',
    you: 'Each student\'s progress and their self-check results.',
    next: 'Ask about the cards many didn\'t know. Move on when most say "Done": "Next activity →".',
  },
  'true_false:individual': {
    title: 'True / False',
    students: 'Each student answers the statements on their own, at their own pace.',
    you: 'Each student\'s progress and score.',
    next: 'Move on when most say "Done": "Next activity →". Discuss the statements many got wrong.',
  },
  'true_false:vote': {
    title: 'True / False · vote',
    students: 'Everyone sees the same statement and votes.',
    you: 'Who has voted ("n/N answered").',
    next: 'When everyone has voted, press "Show Results", discuss, then "Next Question →".',
  },
  'multiple_choice:individual': {
    title: 'Multiple Choice',
    students: 'Each student answers the questions on their own, at their own pace.',
    you: 'Each student\'s progress and score.',
    next: 'Move on when most say "Done": "Next activity →". Go over the questions many missed.',
  },
  'multiple_choice:vote': {
    title: 'Multiple Choice · vote',
    students: 'Everyone sees the same question and picks an option.',
    you: 'Who has voted ("n/N answered").',
    next: 'When everyone has voted, press "Show Results", discuss the wrong options, then "Next Question →".',
  },
  'word_choice:individual': {
    title: 'Word Choice',
    students: 'Each student picks the right word for every gap at their own pace.',
    you: 'Each student\'s choices and score.',
    next: 'Move on when most say "Done": "Next activity →". Ask why the other options are wrong.',
  },
  'word_choice:shared': {
    title: 'Word Choice · together',
    students: 'The whole class fills one text together: any student\'s choice shows for everyone.',
    you: 'The shared text as it is filled.',
    next: 'Let the class agree on each gap, then "Show Answers", discuss, and "Next activity →".',
  },
  'word_bank:individual': {
    title: 'Word Bank',
    students: 'Each student puts words from the bank into the gaps, then submits.',
    you: 'The words each student has placed, live; green / red once they submit.',
    next: 'Move on when most say "Submitted": "Next activity →".',
  },
  'word_bank:shared': {
    title: 'Word Bank · together',
    students: 'The whole class fills one text together: any student can place or remove a word.',
    you: 'The shared text as it is filled.',
    next: 'When the gaps are filled and agreed, "Show Answers", discuss, then "Next activity →".',
  },
  'correct_the_mistake:individual': {
    title: 'Correct the Mistake',
    students: 'Everyone gets the same sentence and types the correction.',
    you: 'The correct answer and each student\'s text as they type, then "Checked".',
    next: 'When most have checked, discuss, then "Next sentence →"; after the last one "Show results →".',
  },
  'correct_the_mistake:shared': {
    title: 'Correct the Mistake · together',
    students: 'The class corrects the sentences together on one shared screen.',
    you: 'The shared corrections as they are typed.',
    next: 'When the class agrees, "Show Answers", discuss the rule, then "Next activity →".',
  },
  'sorting:individual': {
    title: 'Sorting',
    students: 'Each student drags the blocks into categories on their own screen.',
    you: 'Each student\'s status ("Sorting…") and result once they check.',
    next: 'Move on when most have results: "Next activity →". Discuss blocks many put in the wrong place.',
  },
  'sorting:shared': {
    title: 'Sorting · together',
    students: 'The whole class sorts one board together; any student can move a block.',
    you: 'The shared board live.',
    next: 'When the class agrees, "Check answers", discuss, then "Next activity →".',
  },
  'sequence:individual': {
    title: 'Sequence',
    students: 'Each student puts the blocks in order on their own screen, then submits.',
    you: 'Each student\'s order live ("Ordering…"); green / red positions once they submit.',
    next: 'Move on when most have submitted: "Next activity →".',
  },
  'sequence:shared': {
    title: 'Sequence · together',
    students: 'The whole class orders one list together; any student can move a block.',
    you: 'The shared list live.',
    next: 'When the class agrees, "Check order", discuss, then "Next activity →".',
  },
  'content_block:individual': contentBlock,
  'content_block:shared': contentBlock,

  // ── Speaking and group work (you lead) ────────────────────────────────────
  'talk_time:shared': {
    title: 'Talk Time',
    students: 'The prompt and whose turn it is, with a timer.',
    you: 'The prompt, the turn order and the timer.',
    next: '"Start" the timer; "Next turn" passes to the next student, "Next prompt" changes the question. "Finish Talk Time" when done.',
  },
  'story_builder:shared': {
    title: 'Story Builder',
    students: 'A story prompt and target words; students write the story in turns.',
    you: 'The story as it grows, who is writing and the target words used.',
    next: '"Skip turn" if someone is stuck. "Finish story" when it is done, then read it aloud together.',
  },
  'speed_debate:shared': {
    title: 'Speed Debate',
    students: 'A statement and the side each student argues, with a timer.',
    you: 'The statement, positions and the timer.',
    next: '"Start Debate", keep it short and fast. "Finish debate" when the statements are done.',
  },
  'debate_roulette:shared': {
    title: 'Debate Roulette',
    students: 'The wheel spins to a topic and a side (For / Against) for the speaker.',
    you: 'The wheel, the speaker and the timer.',
    next: '"Start Debate Roulette", then "Spin!" for each speaker and "Next Student" after they speak.',
  },
  'speaking_challenge:shared': {
    title: 'Speaking Challenge',
    students: 'A word appears; the student whose turn it is uses it in a sentence before the time runs out.',
    you: 'The word, the turn order and the timer.',
    next: '"Start Challenge"; "Got it!" when they used it well, "Next Word" to skip, "Next Student" to pass. "End activity" when all have had turns.',
  },
  'taboo:shared': {
    title: 'Taboo',
    students: 'The describer sees the word and the forbidden words; the others guess.',
    you: 'The word, who is describing, the timer and scores.',
    next: '"Start Game"; "Next word / Skip" after a guess, "Mistake (forbidden word used)" if they slip, "Next player" to pass. "End Game" shows the final scores.',
  },
  'elevator_pitch:shared': {
    title: 'Elevator Pitch',
    students: 'The topic, the useful phrases and the timer while one student pitches.',
    you: 'The pitcher, the timer and the phrases.',
    next: '"Start pitch" for each student; give quick feedback, then "Next pitcher". Then "Next activity →".',
  },
  'roleplay_quest:shared': {
    title: 'Roleplay Quest',
    students: 'The scenario for all and a private role card with a goal for each student.',
    you: 'The roles, who took which, and the timer.',
    next: 'Let everyone take a role, then "Start Roleplay". Step in only to keep it going; "Finish roleplay" and discuss.',
  },
  'hidden_role:shared': {
    title: 'Hidden Role',
    students: 'Each student gets a secret role; they discuss without revealing it, then vote.',
    you: 'Every role (only you), who is ready and who has voted.',
    next: '"Start Discussion", then "Go to Voting"; when all have voted, "Reveal Roles!" and talk it over.',
  },
  'mission_briefing:shared': {
    title: 'Mission Briefing',
    students: 'A shared scenario and private intel for each student; they must coordinate by talking.',
    you: 'Everyone\'s intel and the mission timer; "Inject Event" adds a twist.',
    next: '"Start Mission", then "Time\'s Up → Decision"; when they have decided, mark "Mission Complete!" or "Mission Failed" and discuss.',
  },
  'drama_event:shared': {
    title: 'Drama Event',
    students: 'The scenario, then each event you draw; they react and decide together.',
    you: 'The scenario, the events and the timer.',
    next: '"Start Scenario", let them talk, then "Draw an event" when the talk slows ("Next event ⚡"). "End Scenario" to finish.',
  },
  'jigsaw_reading:shared': {
    title: 'Jigsaw Reading',
    students: 'Each student claims and reads a different fragment, then shares it with the group.',
    you: 'Who has which fragment, the read / share timers, then the questions.',
    next: '"Start Reading" once fragments are claimed, then "Start Sharing", then "Start Questions" ("Next question"). "Finish Activity" at the end.',
  },
  'predict_verify:shared': {
    title: 'Predict & Verify',
    students: 'A headline first; they predict, then read the full text and compare.',
    you: 'The predictions, the timers and the discussion questions.',
    next: 'Collect predictions, "Reveal Text", then "Start Discussion" ("Next Question"). "Finish Activity" at the end.',
  },
  'lesson_board:shared': {
    title: 'Lesson Board',
    students: 'A shared whiteboard: they see everything you draw and can draw too.',
    you: 'The same board with the drawing tools.',
    next: 'Explain on the board; press "Finish" when you are done.',
  },
}

/** The tip key for an activity, by the mode it really runs in. */
export function hostTipKey(mechanicId: string, mode: string | null | undefined): string {
  return `${mechanicId}:${effectiveMode(mechanicId, mode)}`
}

/** Every key a mechanic can have (one per mode it supports). */
export function hostTipKeysFor(mechanicId: string): string[] {
  return allowedModes(mechanicId).map(m => `${mechanicId}:${m}`)
}

export function isHostTipKey(key: string): boolean {
  return Object.prototype.hasOwnProperty.call(HOST_TIPS, key)
}

export const MAX_HIDDEN_HOST_TIPS = 100

export interface HostTipPrefs {
  /** All tips off («Show tips when an activity starts» unticked). */
  off: boolean
  /** Tips hidden for good with «Don't show again». */
  hidden: string[]
}

/** Whether the card should come up on its own when this step starts. */
export function shouldShowTip(
  key: string | null | undefined,
  prefs: { off: boolean; hidden: readonly string[] },  // HostTipPrefs
  dismissed: ReadonlySet<string> = new Set(),
): boolean {
  if (!key || !isHostTipKey(key)) return false
  if (prefs.off) return false
  if (prefs.hidden.includes(key)) return false
  return !dismissed.has(key)
}

/** Clean a hidden-keys list: known keys only, no repeats, at most 100. */
export function cleanHiddenTips(keys: unknown): string[] {
  if (!Array.isArray(keys)) return []
  const out: string[] = []
  for (const k of keys) {
    if (typeof k === 'string' && isHostTipKey(k) && !out.includes(k)) out.push(k)
    if (out.length >= MAX_HIDDEN_HOST_TIPS) break
  }
  return out
}
