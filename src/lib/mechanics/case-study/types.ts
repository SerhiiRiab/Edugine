// Case Study: one work situation the class works through in stages.
// Items in order: the case first, then its stages. The teacher opens the
// stages one by one; students write notes for each open stage.

/** The case everyone reads first. */
export interface CaseItem {
  kind: 'case'
  title: string
  situation: string
  /** Key facts and figures, shown as a list. */
  facts?: string[]
  /** "You are…": the students' role in the case. */
  role?: string
}

/** One stage: a task, phrases to use, and a note for the teacher only. */
export interface CaseStage {
  kind: 'stage'
  title: string
  task: string
  phrases?: string[]
  /** Facts for this stage only: shown while the stage is current, folded later. */
  info?: string[]
  /** For the teacher, never sent to students. */
  tip?: string
}

export type CaseStudyItem = CaseItem | CaseStage

export interface CaseStudyConfig {
  // reserved
}

/** Live state, kept in shared_activity_state for the activity. */
export interface CaseStudyState {
  kind: 'case_study'
  /** Stages open so far: 0 = everyone reads the case, 1 = the first stage. */
  open: number
  /** participantId → stage index (as a string) → the note. */
  notes: Record<string, Record<string, string>>
  /** participantId → nickname, for students who wrote a note. */
  names: Record<string, string>
  /** A student's note the teacher shows to the class. */
  spotlight: { participantId: string; stage: number } | null
  finished: boolean
  /** When the teacher's stage timer runs out (epoch ms), or null. */
  timerEndsAt?: number | null
}
