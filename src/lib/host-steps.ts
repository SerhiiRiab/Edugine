// «Now» guide for the host of a live lesson: in activities that run in steps
// (Jigsaw, Predict & Verify, Hidden Role, Mission Briefing, Reading / Video,
// Talk Time, Speed Debate, Roleplay Quest, Elevator Pitch) the host panel
// shows, above it, which step the class is on, what is happening, which
// button moves on — and which buttons are optional (a timer only counts down
// on screens; it never changes the step). Staff UI, English. Button names in
// quotes are the panels' own (the test checks they exist).
// Every other activity (and the words step) gets a one-step guide made from
// its tip (lib/host-tips.ts) — `hostGuideFor`. Off when the host turned
// «Show what to do in live lessons» off.

import { HOST_TIPS, hostTipKey } from '@/lib/host-tips'

export interface HostStep {
  title: string
  /** What is happening now. */
  now: string
  /** The button that moves on, and when to press it. */
  next: string
  /** Buttons you may skip (timers etc.). */
  optional?: string
}

type Steps = Record<string, HostStep>

const TIMER_NOTE = 'only shows a countdown on screens — the step stays the same.'

export const HOST_STEPS: Record<string, Steps> = {
  jigsaw_reading: {
    claim: {
      title: 'Pick fragments',
      now: 'Each student picks one fragment to read.',
      next: 'When everyone has a fragment, press "Start Reading".',
    },
    read: {
      title: 'Reading',
      now: 'Students read their own fragment silently.',
      optional: `"Start reading timer" ${TIMER_NOTE}`,
      next: 'When they have finished reading, press "Start Sharing".',
    },
    share: {
      title: 'Sharing',
      now: 'Each student tells the group what their fragment says, in their own words.',
      optional: `"Start timer" ${TIMER_NOTE}`,
      next: 'When everyone has shared, press "Start Questions".',
    },
    questions: {
      title: 'Questions',
      now: 'Discuss each question together; "Show suggested answer" if you need it.',
      next: '"Next question" for the next one; after the last, "Finish Activity".',
    },
    done: {
      title: 'Done',
      now: 'All questions are covered.',
      next: 'Press "Next activity →".',
    },
  },
  predict_verify: {
    predict: {
      title: 'Predict',
      now: 'Students see only the headline and predict what the text is about.',
      optional: `"Start predict timer" ${TIMER_NOTE}`,
      next: 'When the predictions are in, press "Reveal Text".',
    },
    read: {
      title: 'Read',
      now: 'Students read the full text and check their predictions.',
      optional: `"Start reading timer" ${TIMER_NOTE}`,
      next: 'When they have read it, press "Start Discussion".',
    },
    discuss: {
      title: 'Discuss',
      now: 'Compare the predictions with the text, question by question.',
      next: '"Next Question" for the next one, "Next Article" for a new headline; at the end "Finish Activity".',
    },
    done: {
      title: 'Done',
      now: 'The discussion is over.',
      next: 'Press "Next activity →".',
    },
  },
  hidden_role: {
    0: {
      title: 'Roles',
      now: 'Students take their roles.',
      optional: '"Take →" lets you play a role yourself.',
      next: 'When everyone has a role, press "Start (Everyone Ready?)".',
    },
    1: {
      title: 'Read roles',
      now: 'Students read their secret role and press Ready.',
      next: 'When all are ready, press "Start Discussion".',
    },
    2: {
      title: 'Discussion',
      now: 'Students talk in role without revealing it.',
      optional: `"Start timer" ${TIMER_NOTE}`,
      next: 'When it is time to decide, press "Go to Voting".',
    },
    3: {
      title: 'Voting',
      now: 'Students vote for the spy.',
      next: 'When everyone has voted, press "Reveal Roles!".',
    },
    4: {
      title: 'Reveal',
      now: 'Everyone sees the roles and who won — talk it over.',
      next: 'Press "Finish", then "Next activity →".',
    },
  },
  mission_briefing: {
    0: {
      title: 'Roles',
      now: 'Students take a role each.',
      next: 'When everyone has one, press "Start (Everyone Ready?)".',
    },
    1: {
      title: 'Read intel',
      now: 'Students read their private intel.',
      next: 'When all are ready, press "Start Mission".',
    },
    2: {
      title: 'Mission',
      now: 'Students share their intel by talking and decide together.',
      optional: `"Start timer" ${TIMER_NOTE} "Inject Event" adds a twist.`,
      next: 'When they have decided, press "Time\'s Up → Decision".',
    },
    3: {
      title: 'Verdict',
      now: 'Did the team reach the goal?',
      next: 'Press "Mission Complete" or "Mission Failed".',
    },
    4: {
      title: 'Debrief',
      now: 'Everyone sees the result — discuss what worked.',
      next: 'Press "Finish", then "Next activity →".',
    },
  },
  content_block: {
    material: {
      title: 'Read / watch',
      now: 'Students read the text or watch the video.',
      next: 'When they have finished, press "Start Discussion" (or "Start Comprehension Check" for the True / False cards).',
    },
    discussion: {
      title: 'Discussion',
      now: 'Discuss the question on screen together.',
      next: '"Next question" for the next one; after the last, "End Discussion".',
    },
    tf: {
      title: 'True / False',
      now: 'Students vote True or False on the card.',
      next: '"Reveal Answer", then "Next card" ("Comprehension check done!" at the end). Then "Next activity →".',
    },
  },
  case_study: {
    read: {
      title: 'Read the case',
      now: 'Students see only the case and their role; the stages are still locked.',
      next: 'Give them a minute, check they understand the situation, then press "Start stage 1 →".',
    },
    stage: {
      title: 'Next stage',
      now: 'Students work on the stage just opened and write their notes; the case and earlier stages fold away on their screens.',
      optional: 'A stage timer (3–10 min) counts down on every screen; "Show to class" puts a good note on every screen.',
      next: 'Discuss it, then "Open next stage →" (after the last stage: "Finish case").',
    },
  },
  talk_time: {
    idle: {
      title: 'Talk Time',
      now: 'The prompt and the speaker are on every screen.',
      next: 'With a timer, press "Start" for the speaker\'s time (or pick "No timer"). "Next turn" or a student\'s name passes the turn, "Next question" changes the question; "Finish Talk Time" at the end.',
    },
    speaking: {
      title: 'Speaking',
      now: 'The student is speaking; the timer runs on every screen.',
      next: 'When the time is up, press "Next turn": the next student gets 5 s to get ready, then their time starts.',
    },
  },
  speed_debate: {
    setup: {
      title: 'Set up',
      now: 'Give each student a side and pick the time per speaker.',
      next: 'Press "Start Debate".',
    },
    active: {
      title: 'Debate',
      now: 'The speaker argues their side of the statement.',
      next: 'Press "Start" for the speaker\'s timer, then "Next speaker" (their time starts after 5 s). "Next statement" for a new one; "Finish debate" at the end.',
    },
  },
  roleplay_quest: {
    claiming: {
      title: 'Roles',
      now: 'Students pick their role cards.',
      next: 'When the roles are taken, press "Start Roleplay".',
    },
    active: {
      title: 'Roleplay',
      now: 'Students act out the scenario towards their goals.',
      optional: `"Start" runs the timer — it ${TIMER_NOTE}`,
      next: 'When they reach an outcome, press "Finish roleplay".',
    },
  },
  elevator_pitch: {
    setup: {
      title: 'Waiting for students',
      now: 'Nobody had joined when you opened it.',
      next: 'Once students are in, press "Start".',
    },
    active: {
      title: 'Pitches',
      now: 'One student pitches at a time; pick a topic for them.',
      next: 'When they finish, "Next pitcher". With a timer picked, "Start pitch" first.',
    },
  },
}

/** The step a mechanic's state is on, or null when it has none to show. */
export function hostStepKey(mechanicId: string, state: unknown): string | null {
  if (!state || typeof state !== 'object') return null
  const s = state as Record<string, unknown>
  switch (mechanicId) {
    case 'jigsaw_reading':
    case 'predict_verify':
      return typeof s.phase === 'string' ? s.phase : null
    case 'hidden_role':
    case 'mission_briefing':
      return s.status === 'finished' || typeof s.phase !== 'number' ? null : String(s.phase)
    case 'content_block':
      if (s.status === 'finished') return null
      return s.tfIndex !== null && s.tfIndex !== undefined ? 'tf'
        : s.discussionIndex !== null && s.discussionIndex !== undefined ? 'discussion'
        : 'material'
    case 'case_study':
      return s.finished ? null : s.open === 0 ? 'read' : 'stage'
    case 'talk_time':
      return s.status === 'finished' ? null : s.timerRunning && s.timerDuration !== 0 ? 'speaking' : 'idle'
    case 'speed_debate':
    case 'roleplay_quest':
      return s.status === 'setup' || s.status === 'claiming' || s.status === 'active' ? String(s.status) : null
    case 'elevator_pitch':
      return s.phase === 'setup' || s.phase === 'active' ? s.phase : null
    default:
      return null
  }
}

// Reading or video: the first step names what students really do, not both.
const MATERIAL_STEPS: Record<'read' | 'watch', HostStep> = {
  read: {
    title: 'Read',
    now: 'Students read the text.',
    next: 'When they have finished, press "Start Discussion" (or "Start Comprehension Check" for the True / False cards).',
  },
  watch: {
    title: 'Watch',
    now: 'Students watch the video.',
    next: 'When it has finished, press "Start Discussion" (or "Start Comprehension Check" for the True / False cards).',
  },
}

function materialStep(state: unknown): HostStep {
  const type = (state as { content?: { type?: string } } | null)?.content?.type
  return MATERIAL_STEPS[type === 'video' ? 'watch' : 'read']
}

export interface HostStepView extends HostStep {
  /** 1-based. */
  index: number
  total: number
}

export function hostStepFor(mechanicId: string | null | undefined, state: unknown): HostStepView | null {
  if (!mechanicId) return null
  const steps = HOST_STEPS[mechanicId]
  const key = hostStepKey(mechanicId, state)
  if (!steps || key === null || !steps[key]) return null
  // «Done» isn't a step of its own: it shows as the last one.
  const keys = Object.keys(steps).filter(k => k !== 'done')
  const step = mechanicId === 'content_block' && key === 'material' ? materialStep(state) : steps[key]
  return { ...step, index: key === 'done' ? keys.length : keys.indexOf(key) + 1, total: keys.length }
}

/** A finished step-by-step activity. */
export const HOST_STEP_DONE: HostStep = {
  title: 'Done',
  now: 'This activity is finished.',
  next: 'press "Next activity →" (on the last activity: "Finish lesson!").',
}

/** A one-step guide from a tip: what students do now and what to do next. */
export function guideFromTip(key: string): HostStepView | null {
  const tip = HOST_TIPS[key]
  return tip ? { title: tip.title, now: tip.students, next: tip.next, index: 1, total: 1 } : null
}

/**
 * The «Now» guide for any activity: the step it is on (step-by-step
 * mechanics; «Done» once finished), else a one-step guide from its tip.
 */
export function hostGuideFor(
  mechanicId: string | null | undefined,
  mode: string | null | undefined,
  state: unknown,
): HostStepView | null {
  if (!mechanicId) return null
  const steps = HOST_STEPS[mechanicId]
  if (steps && state && typeof state === 'object') {
    const step = hostStepFor(mechanicId, state)
    if (step) return step
    const total = Object.keys(steps).filter(k => k !== 'done').length
    return { ...HOST_STEP_DONE, index: total, total }
  }
  return guideFromTip(hostTipKey(mechanicId, mode))
}
