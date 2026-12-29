'use server'

import { isLessonSharedWith } from '@/lib/programs/shared'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { after } from 'next/server'
import { trackEvent } from '@/lib/analytics/track'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { StoryBuilderState } from '@/lib/mechanics/story-builder/types'
import type { TalkTimeState } from '@/lib/mechanics/talk-time/types'
import type { ContentBlockState, ContentBlockItem, ContentBlockTFCard } from '@/lib/mechanics/content-block/types'
import { EMPTY_GRAMMAR_TABLE, EMPTY_VOCAB_CARDS } from '@/lib/mechanics/content-block/types'
import { primaryContentBlockItem } from '@/lib/mechanics/content-block/display-type'
import type { VoteState } from '@/lib/mechanics/vote/types'
import type { SpeedDebateState } from '@/lib/mechanics/speed-debate/types'
import type { RoleplayQuestState } from '@/lib/mechanics/roleplay-quest/types'
import type { SpeakingChallengeState } from '@/lib/mechanics/speaking-challenge/types'
import { mainCardKind } from '@/lib/mechanics/speaking-challenge/card-kind'
import { makeInitialShuffleQueue, turnStartAfterPrep } from '@/lib/mechanics/speaking-challenge/types'
import type { DebateRouletteState } from '@/lib/mechanics/debate-roulette/types'
import type { HiddenRoleState } from '@/lib/mechanics/hidden-role/types'
import type { MissionBriefingState } from '@/lib/mechanics/mission-briefing/types'
import type { DramaEventState, DramaEventItem, EventType as DramaEventType } from '@/lib/mechanics/drama-event/types'
import { EVENT_TYPES as DRAMA_EVENT_TYPES } from '@/lib/mechanics/drama-event/types'
import type { TabooState } from '@/lib/mechanics/taboo/types'
import type { ElevatorPitchState } from '@/lib/mechanics/elevator-pitch/types'
import type { JigsawReadingState } from '@/lib/mechanics/jigsaw-reading/types'
import type { CaseStudyState } from '@/lib/mechanics/case-study/types'
import { initCaseState } from '@/lib/mechanics/case-study/core'
import type { PredictVerifyState } from '@/lib/mechanics/predict-verify/types'
import { parsePredictVerifyDescription } from '@/lib/mechanics/predict-verify/types'
import type { LessonBoardState } from '@/lib/mechanics/lesson-board/types'
import { reuseOrCloseOpen } from '@/lib/live/open-sessions'

// Silently delete this host's abandoned waiting/active sessions older than 2 hours.
// Called before creating a new session so stale sessions don't accumulate.
// 2h threshold: safe margin above the longest realistic lesson (60-90 min).
async function purgeAbandonedSessions(supabase: SupabaseClient, hostId: string) {
  const cutoff = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString()

  const { data: stale } = await supabase
    .from('sessions')
    .select('id')
    .eq('host_id', hostId)
    .is('student_id', null) // self-paced student tests (087) belong to the student
    .in('status', ['waiting', 'active'])
    .lt('updated_at', cutoff)

  const staleIds = (stale ?? []).map(s => s.id)
  if (staleIds.length > 0) {
    // Close the matching history row(s) as abandoned before the session itself
    // is gone — 'waiting' sessions never got a history row, so this only ever
    // touches 'active' ones left without an explicit End Lesson.
    await supabase
      .from('session_history')
      .update({ ended_at: new Date().toISOString(), end_reason: 'abandoned' })
      .in('session_id', staleIds)
      .is('ended_at', null)
  }

  await supabase
    .from('sessions')
    .delete()
    .eq('host_id', hostId)
    .is('student_id', null)
    .in('status', ['waiting', 'active'])
    .lt('updated_at', cutoff)
  // Errors are ignored — cleanup failure must not block session creation.
}

export async function createLessonSession(lessonId: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  await purgeAbandonedSessions(supabase, user.id)

  const { data: lesson } = await supabase
    .from('lessons')
    .select('id')
    .eq('id', lessonId)
    .eq('owner_id', user.id)
    .maybeSingle()

  // Or a lesson of a school program shared with this tutor (114): they run
  // it, the school keeps owning it.
  if (!lesson && !(await isLessonSharedWith(user.id, lessonId))) {
    after(() => trackEvent(user.id, 'session_start_failed', { stage: 'create_lesson_session', reason: 'lesson_not_found', lesson_id: lessonId }))
    throw new Error('Lesson not found')
  }

  const { data: firstActivity } = await supabase
    .from('lesson_activities')
    .select('mechanic_id')
    .eq('lesson_id', lessonId)
    .order('position', { ascending: true })
    .limit(1)
    .single()

  if (!firstActivity) {
    after(() => trackEvent(user.id, 'session_start_failed', { stage: 'create_lesson_session', reason: 'no_activities', lesson_id: lessonId }))
    throw new Error('Lesson has no activities')
  }

  // This lesson is already open: back to it, no second session / invitation.
  const reuse = await reuseOrCloseOpen(user.id, { lessonId })
  if (reuse) redirect(`/tutor/sessions/${reuse}/host`)

  const { data: session, error } = await supabase
    .from('sessions')
    .insert({
      host_id: user.id,
      mechanic_id: firstActivity.mechanic_id,
      lesson_id: lessonId,
      current_activity_index: 0,
      status: 'waiting',
    })
    .select('id')
    .single()

  if (error || !session) {
    after(() => trackEvent(user.id, 'session_start_failed', { stage: 'create_lesson_session', reason: error?.code ?? 'insert_failed', lesson_id: lessonId }))
    throw new Error(error?.message ?? 'Failed to create session')
  }
  after(() => trackEvent(user.id, 'session_started', {
    session_id: session.id, kind: 'lesson', lesson_id: lessonId, mechanic_id: firstActivity.mechanic_id,
  }))
  redirect(`/tutor/sessions/${session.id}/host`)
}

export async function advanceActivity(sessionId: string, nextIndex: number) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorized')

  const { error } = await supabase
    .from('sessions')
    .update({ current_activity_index: nextIndex })
    .eq('id', sessionId)
    .eq('host_id', user.id)

  if (error) throw new Error(error.message)
}

export async function createSession(
  contentSetId: string,
  instructions?: string,
  mode?: 'individual' | 'vote' | 'shared',
  mechanicConfig?: Record<string, unknown>,
) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  await purgeAbandonedSessions(supabase, user.id)

  const { data: set } = await supabase
    .from('content_sets')
    .select('mechanic_id')
    .eq('id', contentSetId)
    .eq('owner_id', user.id)
    .single()

  if (!set) {
    after(() => trackEvent(user.id, 'session_start_failed', { stage: 'create_activity_session', reason: 'set_not_found', set_id: contentSetId }))
    throw new Error('Content set not found')
  }

  // Testing one activity never ends anything else.
  const reuse = await reuseOrCloseOpen(user.id, { setId: contentSetId }, undefined, false)
  if (reuse) redirect(`/tutor/sessions/${reuse}/host`)

  const config: Record<string, unknown> = { ...mechanicConfig }
  if (instructions) config.instructions = instructions
  if (mode === 'vote') config.voteMode = true
  if (mode === 'shared') config.sharedMode = true

  const { data: session, error } = await supabase
    .from('sessions')
    .insert({
      host_id: user.id,
      mechanic_id: set.mechanic_id,
      set_id: contentSetId,
      status: 'waiting',
      config,
    })
    .select('id')
    .single()

  if (error || !session) {
    after(() => trackEvent(user.id, 'session_start_failed', { stage: 'create_activity_session', reason: error?.code ?? 'insert_failed', set_id: contentSetId }))
    throw new Error(error?.message ?? 'Failed to create session')
  }

  after(() => trackEvent(user.id, 'session_started', {
    session_id: session.id, kind: 'activity', set_id: contentSetId, mechanic_id: set.mechanic_id,
  }))
  redirect(`/tutor/sessions/${session.id}/host`)
}

export async function startSession(sessionId: string): Promise<{ turnOrder: string[] }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorized')

  // Capture participants in join order — this becomes the canonical turn order
  const { data: participants } = await supabase
    .from('session_participants')
    .select('id')
    .eq('session_id', sessionId)
    .eq('is_host', false)
    .order('joined_at', { ascending: true })

  const turnOrder = (participants ?? []).map(p => p.id)

  const { data: session } = await supabase
    .from('sessions')
    .select('config, status, lesson_id, set_id, mechanic_id')
    .eq('id', sessionId)
    .eq('host_id', user.id)
    .single()

  const { error } = await supabase
    .from('sessions')
    .update({
      status: 'active',
      started_at: new Date().toISOString(),
      config: { ...(session?.config ?? {}), turnOrder },
    })
    .eq('id', sessionId)
    .eq('host_id', user.id)

  if (error) {
    after(() => trackEvent(user.id, 'session_start_failed', { stage: 'start_session', reason: error.code ?? 'update_failed', session_id: sessionId }))
    throw new Error(error.message)
  }

  // Count the session as completed the moment it genuinely starts — the host has
  // pressed Play and at least one participant is present — rather than waiting for
  // an explicit End click. This way a real session where the tutor just closes the
  // tab afterward still counts, while a session nobody joined never does.
  // `status === 'waiting'` guards against double-counting if this is ever re-invoked
  // for an already-active session.
  if (session?.status === 'waiting' && turnOrder.length > 0) {
    // Durable record for admin visibility — the `sessions` row itself is
    // deleted the moment the session ends (see endSession).
    // profiles.sessions_completed is bumped by a trigger on this insert
    // (077_funnel_tracking.sql), so the counter and history can't drift
    // apart the way they did when they were two independent writes.
    const { error: historyError } = await supabase.from('session_history').insert({
      session_id: sessionId,
      host_id: user.id,
      lesson_id: session.lesson_id,
      set_id: session.set_id,
      mechanic_id: session.mechanic_id,
      participant_count: turnOrder.length,
    })
    if (historyError) console.error('[startSession] session_history insert failed:', historyError.message)
  }

  return { turnOrder }
}

export async function initStoryState(
  sessionId: string,
  activityIndex: number,
): Promise<StoryBuilderState> {
  const supabase = await createClient()

  const { data: session } = await supabase
    .from('sessions')
    .select('lesson_id, set_id')
    .eq('id', sessionId)
    .single()

  if (!session) throw new Error('Session not found')

  // Re-query all current participants so late joiners who arrived after startSession are included
  const { data: participantRows } = await supabase
    .from('session_participants')
    .select('id')
    .eq('session_id', sessionId)
    .eq('is_host', false)
    .order('joined_at', { ascending: true })
  const turnOrder = (participantRows ?? []).map(p => p.id)

  let contentSetId: string

  if (session.lesson_id) {
    const { data: activities } = await supabase
      .from('lesson_activities')
      .select('content_set_id, position')
      .eq('lesson_id', session.lesson_id)
      .order('position', { ascending: true })

    const activity = activities?.[activityIndex]
    if (!activity) throw new Error('Activity not found at index ' + activityIndex)
    contentSetId = activity.content_set_id
  } else {
    if (!session.set_id) throw new Error('No set_id for single session')
    contentSetId = session.set_id
  }

  const { data: contentSet } = await supabase
    .from('content_sets')
    .select('description, content_items(data)')
    .eq('id', contentSetId)
    .single()

  const prompt = (contentSet?.description as string | null) ?? ''
  const rawItems = (contentSet?.content_items ?? []) as Array<{ data: Record<string, unknown> }>
  const wordBank = rawItems
    .map((item) => ({ word: (item.data.word as string) ?? '', used: false }))
    .filter((w) => w.word)

  const initialState: StoryBuilderState = {
    prompt,
    sentences: [],
    wordBank,
    turnOrder,
    currentTurnIndex: 0,
    status: 'active',
    teamScore: 0,
    usedWords: [],
  }

  await supabase.from('shared_activity_state').upsert(
    {
      session_id: sessionId,
      activity_index: activityIndex,
      state: initialState as unknown as Record<string, unknown>,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'session_id,activity_index' },
  )

  return initialState
}

export async function initTalkTimeState(
  sessionId: string,
  activityIndex: number,
): Promise<TalkTimeState> {
  const supabase = await createClient()

  const { data: session } = await supabase
    .from('sessions')
    .select('lesson_id, set_id')
    .eq('id', sessionId)
    .single()

  if (!session) throw new Error('Session not found')

  // Re-query all current participants so late joiners who arrived after startSession are included
  const { data: participantRows } = await supabase
    .from('session_participants')
    .select('id')
    .eq('session_id', sessionId)
    .eq('is_host', false)
    .order('joined_at', { ascending: true })
  const turnOrder = (participantRows ?? []).map(p => p.id)

  let contentSetId: string
  // No time set in the lesson: one student talks with the teacher without
  // a clock; a group gets 90 s each, enough for a real B1 answer.
  const defaultTimer = turnOrder.length <= 1 ? 0 : 90
  let timerDuration = defaultTimer

  if (session.lesson_id) {
    const { data: activities } = await supabase
      .from('lesson_activities')
      .select('content_set_id, position, config')
      .eq('lesson_id', session.lesson_id)
      .order('position', { ascending: true })

    const activity = activities?.[activityIndex]
    if (!activity) throw new Error('Activity not found at index ' + activityIndex)

    contentSetId = activity.content_set_id
    timerDuration =
      typeof (activity.config as Record<string, unknown>)?.timerSeconds === 'number'
        ? ((activity.config as Record<string, unknown>).timerSeconds as number)
        : defaultTimer
  } else {
    if (!session.set_id) throw new Error('No set_id for single session')
    contentSetId = session.set_id
  }

  const { data: contentSet } = await supabase
    .from('content_sets')
    .select('content_items(data)')
    .eq('id', contentSetId)
    .single()

  const rawItems = (contentSet?.content_items ?? []) as Array<{ data: Record<string, unknown> }>
  const prompts = rawItems
    .map((item) => (item.data.prompt as string) ?? '')
    .filter((p) => p)

  const initialState: TalkTimeState = {
    prompts,
    currentPromptIndex: 0,
    turnOrder,
    currentTurnIndex: 0,
    timerDuration,
    timerRunning: false,
    timerStartedAt: null,
    timeLeftAtStart: timerDuration,
    status: 'active',
  }

  await supabase.from('shared_activity_state').upsert(
    {
      session_id: sessionId,
      activity_index: activityIndex,
      state: initialState as unknown as Record<string, unknown>,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'session_id,activity_index' },
  )

  return initialState
}

export async function initContentBlockState(
  sessionId: string,
  activityIndex: number,
): Promise<ContentBlockState> {
  const supabase = await createClient()

  const { data: session } = await supabase
    .from('sessions')
    .select('lesson_id, set_id')
    .eq('id', sessionId)
    .single()

  if (!session) throw new Error('Session not found')

  let contentSetId: string

  if (session.lesson_id) {
    const { data: activities } = await supabase
      .from('lesson_activities')
      .select('content_set_id, position')
      .eq('lesson_id', session.lesson_id)
      .order('position', { ascending: true })

    const activity = activities?.[activityIndex]
    if (!activity) throw new Error('Activity not found at index ' + activityIndex)
    contentSetId = activity.content_set_id
  } else {
    if (!session.set_id) throw new Error('No set_id for single session')
    contentSetId = session.set_id
  }

  const { data: contentSet } = await supabase
    .from('content_sets')
    .select('content_items(data, position)')
    .eq('id', contentSetId)
    .single()

  const rawItems = (contentSet?.content_items ?? []) as Array<{ data: Record<string, unknown>; position: number }>
  const rawItem = primaryContentBlockItem(rawItems)?.data ?? {}

  const content: ContentBlockItem = {
    type: (rawItem.type as ContentBlockItem['type']) ?? 'text',
    text: (rawItem.text as string) ?? '',
    // Pass the opt-in Markdown flag through so host/student render the text
    // the same way the editor saved it. Absent → legacy rendering.
    ...(rawItem.textFormat === 'markdown' ? { textFormat: 'markdown' as const } : {}),
    videoUrl: (rawItem.videoUrl as string) ?? '',
    videoStart: (rawItem.videoStart as string) ?? '',
    videoEnd: (rawItem.videoEnd as string) ?? '',
    images: (rawItem.images as unknown[]) ?? [],
    imageLayout: null,
    discussionQuestions: (rawItem.discussionQuestions as string[]) ?? [],
    trueFalseCards: (rawItem.trueFalseCards as ContentBlockTFCard[]) ?? [],
    grammarTable: (rawItem.grammarTable as ContentBlockItem['grammarTable']) ?? EMPTY_GRAMMAR_TABLE,
    vocabCards: (rawItem.vocabCards as ContentBlockItem['vocabCards']) ?? EMPTY_VOCAB_CARDS,
  }

  const initialState: ContentBlockState = {
    status: 'active',
    viewedByParticipantIds: [],
    content,
    discussionIndex: null,
    tfIndex: null,
    tfRevealed: false,
    tfVotes: {},
  }

  await supabase.from('shared_activity_state').upsert(
    {
      session_id: sessionId,
      activity_index: activityIndex,
      state: initialState as unknown as Record<string, unknown>,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'session_id,activity_index' },
  )

  return initialState
}

// Used by initLessonBoardState (read the prepared snapshot to seed the
// Liveblocks room): finds the single content_set backing this session's
// lesson_board activity.
async function resolveLessonBoardContentSetId(
  supabase: SupabaseClient,
  sessionId: string,
  activityIndex: number,
): Promise<string> {
  const { data: session } = await supabase
    .from('sessions')
    .select('lesson_id, set_id')
    .eq('id', sessionId)
    .single()

  if (!session) throw new Error('Session not found')

  if (session.lesson_id) {
    const { data: activities } = await supabase
      .from('lesson_activities')
      .select('content_set_id, position')
      .eq('lesson_id', session.lesson_id)
      .order('position', { ascending: true })

    const activity = activities?.[activityIndex]
    if (!activity) throw new Error('Activity not found at index ' + activityIndex)
    return activity.content_set_id
  }

  if (!session.set_id) throw new Error('No set_id for single session')
  return session.set_id
}

// The canvas itself now lives entirely in Liveblocks Storage for the
// duration of the session (see liveblocks.config.ts and
// src/lib/mechanics/lesson-board) — this only computes the starting
// snapshot (the tutor's prepared-before-class board, if any) so the
// Liveblocks room can be seeded with it on first join. No DB row is written
// here anymore: nothing reads shared_activity_state for lesson_board once a
// session starts, since reconnects just rejoin the Liveblocks room instead.
export async function initLessonBoardState(
  sessionId: string,
  activityIndex: number,
): Promise<LessonBoardState> {
  const supabase = await createClient()
  const contentSetId = await resolveLessonBoardContentSetId(supabase, sessionId, activityIndex)

  const { data: contentSet } = await supabase
    .from('content_sets')
    .select('content_items(data, position)')
    .eq('id', contentSetId)
    .single()

  // Ordered explicitly (rather than trusting whatever order Postgres returns
  // the nested rows in): the prepared board is the lowest-position item, the
  // same one the lesson editor saves.
  const rawItems = (contentSet?.content_items ?? []) as Array<{ data: Record<string, unknown>; position: number }>
  rawItems.sort((a, b) => a.position - b.position)
  const preparedSnapshot = (rawItems[0]?.data?.snapshot as LessonBoardState['snapshot'] | undefined) ?? null

  return {
    status: 'active',
    snapshot: preparedSnapshot,
    updatedAt: new Date().toISOString(),
  }
}

// The live board is never written back (owner's rule, 2026-12-19): what the
// class draws stays in that session's Liveblocks room only, so the next
// lesson starts again from the board prepared in the lesson editor.

export async function initVoteState(
  sessionId: string,
  activityIndex: number,
  mechanic: 'true_false' | 'multiple_choice',
  totalQuestions: number,
): Promise<VoteState> {
  const supabase = await createClient()

  const initialState: VoteState = {
    mechanic,
    currentQuestionIndex: 0,
    votes: {},
    revealed: false,
    status: 'active',
    totalQuestions,
    correctCounts: {},
  }

  await supabase.from('shared_activity_state').upsert(
    {
      session_id: sessionId,
      activity_index: activityIndex,
      state: initialState as unknown as Record<string, unknown>,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'session_id,activity_index' },
  )

  return initialState
}

export async function initSpeedDebateState(
  sessionId: string,
  activityIndex: number,
): Promise<SpeedDebateState> {
  const supabase = await createClient()

  const { data: session } = await supabase
    .from('sessions')
    .select('lesson_id, set_id')
    .eq('id', sessionId)
    .single()

  if (!session) throw new Error('Session not found')

  const { data: participantRows } = await supabase
    .from('session_participants')
    .select('id')
    .eq('session_id', sessionId)
    .eq('is_host', false)
    .order('joined_at', { ascending: true })
  const turnOrder = (participantRows ?? []).map(p => p.id)

  let contentSetId: string
  let timerDuration = 60

  if (session.lesson_id) {
    const { data: activities } = await supabase
      .from('lesson_activities')
      .select('content_set_id, position, config')
      .eq('lesson_id', session.lesson_id)
      .order('position', { ascending: true })

    const activity = activities?.[activityIndex]
    if (!activity) throw new Error('Activity not found at index ' + activityIndex)

    contentSetId = activity.content_set_id
    timerDuration =
      typeof (activity.config as Record<string, unknown>)?.timerSeconds === 'number'
        ? ((activity.config as Record<string, unknown>).timerSeconds as number)
        : 60
  } else {
    if (!session.set_id) throw new Error('No set_id for single session')
    contentSetId = session.set_id
  }

  const { data: contentSet } = await supabase
    .from('content_sets')
    .select('description, content_items(data, position)')
    .eq('id', contentSetId)
    .single()

  const rawItems = ((contentSet?.content_items ?? []) as Array<{ data: Record<string, unknown>; position: number }>)
    .sort((a, b) => a.position - b.position)

  const statements = rawItems
    .map(item => (item.data.statement as string) ?? '')
    .filter(s => s)

  const itemPhrases = rawItems.map(item => {
    const phrases = item.data.usefulPhrases
    return Array.isArray(phrases) ? (phrases as string[]) : []
  })

  const usefulPhrases = (contentSet?.description ?? '')
    .split('\n')
    .map((l: string) => l.trim())
    .filter(Boolean)

  const initialState: SpeedDebateState = {
    statements,
    usefulPhrases,
    itemPhrases,
    currentStatementIndex: 0,
    turnOrder,
    currentTurnIndex: 0,
    positions: {},
    timerDuration,
    timerRunning: false,
    timerStartedAt: null,
    timeLeftAtStart: timerDuration,
    status: 'setup',
  }

  await supabase.from('shared_activity_state').upsert(
    {
      session_id: sessionId,
      activity_index: activityIndex,
      state: initialState as unknown as Record<string, unknown>,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'session_id,activity_index' },
  )

  return initialState
}

export async function initRoleplayQuestState(
  sessionId: string,
  activityIndex: number,
): Promise<RoleplayQuestState> {
  const supabase = await createClient()

  const { data: session } = await supabase
    .from('sessions')
    .select('lesson_id, set_id')
    .eq('id', sessionId)
    .single()

  if (!session) throw new Error('Session not found')

  let contentSetId: string

  if (session.lesson_id) {
    const { data: activities } = await supabase
      .from('lesson_activities')
      .select('content_set_id, position')
      .eq('lesson_id', session.lesson_id)
      .order('position', { ascending: true })

    const activity = activities?.[activityIndex]
    if (!activity) throw new Error('Activity not found at index ' + activityIndex)
    contentSetId = activity.content_set_id
  } else {
    if (!session.set_id) throw new Error('No set_id for single session')
    contentSetId = session.set_id
  }

  const { data: contentSet } = await supabase
    .from('content_sets')
    .select('description, content_items(data, position)')
    .eq('id', contentSetId)
    .single()

  const scenario = (contentSet?.description as string | null) ?? ''

  const rawItems = ((contentSet?.content_items ?? []) as Array<{ data: Record<string, unknown>; position: number }>)
    .sort((a, b) => a.position - b.position)

  const roles = rawItems.map((item, idx) => ({
    roleName: (item.data.roleName as string)?.trim() || `Role ${idx + 1}`,
    roleDescription: (item.data.roleDescription as string) ?? '',
    secretGoal: (item.data.secretGoal as string) ?? '',
    usefulPhrases: Array.isArray(item.data.usefulPhrases) ? (item.data.usefulPhrases as string[]) : [],
  }))

  const initialState: RoleplayQuestState = {
    scenario,
    roles,
    claims: {},
    timerDuration: 0,
    timerRunning: false,
    timerStartedAt: null,
    timeLeftAtStart: 0,
    status: 'claiming',
  }

  await supabase.from('shared_activity_state').upsert(
    {
      session_id: sessionId,
      activity_index: activityIndex,
      state: initialState as unknown as Record<string, unknown>,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'session_id,activity_index' },
  )

  return initialState
}

export async function initSpeakingChallengeState(
  sessionId: string,
  activityIndex: number,
): Promise<SpeakingChallengeState> {
  const supabase = await createClient()

  const { data: session } = await supabase
    .from('sessions')
    .select('lesson_id, set_id')
    .eq('id', sessionId)
    .single()

  if (!session) throw new Error('Session not found')

  const { data: participantRows } = await supabase
    .from('session_participants')
    .select('id')
    .eq('session_id', sessionId)
    .eq('is_host', false)
    .order('joined_at', { ascending: true })
  const turnOrder = (participantRows ?? []).map(p => p.id)

  let contentSetId: string

  if (session.lesson_id) {
    const { data: activities } = await supabase
      .from('lesson_activities')
      .select('content_set_id, position')
      .eq('lesson_id', session.lesson_id)
      .order('position', { ascending: true })

    const activity = activities?.[activityIndex]
    if (!activity) throw new Error('Activity not found at index ' + activityIndex)
    contentSetId = activity.content_set_id
  } else {
    if (!session.set_id) throw new Error('No set_id for single session')
    contentSetId = session.set_id
  }

  const { data: contentSet } = await supabase
    .from('content_sets')
    .select('description, content_items(data, position)')
    .eq('id', contentSetId)
    .single()

  const rawItems = ((contentSet?.content_items ?? []) as Array<{ data: Record<string, unknown>; position: number }>)
    .sort((a, b) => a.position - b.position)

  const words = rawItems
    .map(item => (item.data.word as string)?.trim() ?? '')
    .filter(Boolean)

  const instructions = (contentSet?.description ?? '').trim()

  // Start at once when there is someone to speak and something to say: the
  // teacher already chose this activity, so a second "Start" click only left
  // students staring at a waiting screen. With no students yet (or no words)
  // the setup screen stays, and the teacher starts it by hand.
  const canAutoStart = words.length > 0 && turnOrder.length > 0
  const queue = makeInitialShuffleQueue(words.length)
  // The first speaker gets the same few seconds to get ready as everyone after.
  const now = turnStartAfterPrep()
  const initialState: SpeakingChallengeState = {
    words,
    shuffleQueue: canAutoStart ? queue.slice(1) : queue,
    currentWord: canAutoStart ? words[queue[0]] : '',
    wordHistory: [],
    turnOrder,
    currentSpeakerIndex: 0,
    turnStartedAt: canAutoStart ? now : null,
    turnDuration: 60,
    wordChangedAt: canAutoStart ? now : null,
    // Words come fast; a sentence to finish or a phrase to work in needs time
    // to think and say a couple of sentences; a topic
    // stays for the whole turn (the next student gets a new one).
    wordInterval: { word: 15, starter: 30, phrase: 30, topic: 0 }[mainCardKind(words)],
    status: canAutoStart ? 'active' : 'setup',
    instructions,
    // The first card counts as seen by the first speaker.
    seenBy: canAutoStart ? { [turnOrder[0]]: [words[queue[0]]] } : {},
  }

  await supabase.from('shared_activity_state').upsert(
    {
      session_id: sessionId,
      activity_index: activityIndex,
      state: initialState as unknown as Record<string, unknown>,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'session_id,activity_index' },
  )

  return initialState
}

export async function addLateJoinerToTurnOrder(
  sessionId: string,
  participantId: string,
  activityIndex: number,
): Promise<Record<string, unknown> | null> {
  const supabase = await createClient()

  const { data: row } = await supabase
    .from('shared_activity_state')
    .select('state')
    .eq('session_id', sessionId)
    .eq('activity_index', activityIndex)
    .single()

  if (!row?.state) return null

  const state = row.state as Record<string, unknown>
  const turnOrder = Array.isArray(state.turnOrder) ? (state.turnOrder as string[]) : []

  if (turnOrder.includes(participantId)) return null

  const newState = { ...state, turnOrder: [...turnOrder, participantId] }

  const { error } = await supabase
    .from('shared_activity_state')
    .update({ state: newState, updated_at: new Date().toISOString() })
    .eq('session_id', sessionId)
    .eq('activity_index', activityIndex)

  if (error) throw new Error(error.message)
  return newState
}

export async function launchPublicLesson(lessonId: string): Promise<{ redirectTo: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  await purgeAbandonedSessions(supabase, user.id)

  const { data: lesson, error: lessonErr } = await supabase
    .from('lessons')
    .select('id')
    .eq('id', lessonId)
    .eq('visibility', 'public')
    .single()

  if (lessonErr || !lesson) {
    console.error('[launchPublicLesson] lesson fetch failed:', lessonErr)
    after(() => trackEvent(user.id, 'session_start_failed', { stage: 'launch_public_lesson', reason: 'lesson_not_found', lesson_id: lessonId }))
    throw new Error('Lesson not found or not public')
  }

  const { data: firstActivity, error: actErr } = await supabase
    .from('lesson_activities')
    .select('mechanic_id')
    .eq('lesson_id', lessonId)
    .order('position', { ascending: true })
    .limit(1)
    .single()

  if (actErr || !firstActivity) {
    console.error('[launchPublicLesson] activity fetch failed:', actErr)
    after(() => trackEvent(user.id, 'session_start_failed', { stage: 'launch_public_lesson', reason: 'no_activities', lesson_id: lessonId }))
    throw new Error('Lesson has no activities')
  }

  const { data: session, error: sessionErr } = await supabase
    .from('sessions')
    .insert({
      host_id: user.id,
      mechanic_id: firstActivity.mechanic_id,
      lesson_id: lessonId,
      current_activity_index: 0,
      status: 'waiting',
    })
    .select('id')
    .single()

  if (sessionErr || !session) {
    console.error('[launchPublicLesson] session insert failed:', sessionErr)
    after(() => trackEvent(user.id, 'session_start_failed', { stage: 'launch_public_lesson', reason: sessionErr?.code ?? 'insert_failed', lesson_id: lessonId }))
    throw new Error(sessionErr?.message ?? 'Failed to create session')
  }

  after(() => trackEvent(user.id, 'session_started', {
    session_id: session.id, kind: 'public_lesson', lesson_id: lessonId, mechanic_id: firstActivity.mechanic_id,
  }))

  // Return the URL instead of calling redirect() — redirect() throws NEXT_REDIRECT
  // which gets caught by the client try/catch and treated as a regular error.
  return { redirectTo: `/tutor/sessions/${session.id}/host` }
}

export async function initDebateRouletteState(
  sessionId: string,
  activityIndex: number,
): Promise<DebateRouletteState> {
  const supabase = await createClient()

  const { data: session } = await supabase
    .from('sessions')
    .select('lesson_id, set_id')
    .eq('id', sessionId)
    .single()
  if (!session) throw new Error('Session not found')

  const { data: participantRows } = await supabase
    .from('session_participants')
    .select('id')
    .eq('session_id', sessionId)
    .eq('is_host', false)
    .order('joined_at', { ascending: true })
  const turnOrder = (participantRows ?? []).map(p => p.id)

  let contentSetId: string
  // No timer unless the teacher picks one (owner, 2026-12-27: fewer
  // countdowns); a timer set in the activity's settings still wins.
  let timerDuration = 0

  if (session.lesson_id) {
    const { data: activities } = await supabase
      .from('lesson_activities')
      .select('content_set_id, position, config')
      .eq('lesson_id', session.lesson_id)
      .order('position', { ascending: true })
    const activity = activities?.[activityIndex]
    if (!activity) throw new Error('Activity not found at index ' + activityIndex)
    contentSetId = activity.content_set_id
    timerDuration =
      typeof (activity.config as Record<string, unknown>)?.timerSeconds === 'number'
        ? ((activity.config as Record<string, unknown>).timerSeconds as number)
        : 0
  } else {
    if (!session.set_id) throw new Error('No set_id for single session')
    contentSetId = session.set_id
  }

  const { data: contentSet } = await supabase
    .from('content_sets')
    .select('description, content_items(id, position, data)')
    .eq('id', contentSetId)
    .single()

  const topics = ((contentSet?.content_items ?? []) as Array<{ data: Record<string, unknown>; position: number }>)
    .sort((a, b) => a.position - b.position)
    .map(item => (item.data.topic as string) ?? '')
    .filter(t => t)

  const usefulPhrases = (contentSet?.description ?? '')
    .split('\n')
    .map((l: string) => l.trim())
    .filter(Boolean)

  const state: DebateRouletteState = {
    topics,
    turnOrder,
    currentSpeakerIndex: 0,
    currentPosition: null,
    spinState: 'idle',
    spinTargetIndex: null,
    timerRunning: false,
    timerStartedAt: null,
    timeLeftAtStart: timerDuration,
    turnDuration: timerDuration,
    // Start at once (as Speaking Challenge does): the waiting screen only
    // picked a turn length, which the running screen also offers.
    status: turnOrder.length > 0 ? 'active' : 'waiting',
    usefulPhrases,
    currentRound: 1,
  }

  const { data: existing } = await supabase
    .from('shared_activity_state')
    .select('id')
    .eq('session_id', sessionId)
    .eq('activity_index', activityIndex)
    .single()

  if (existing) {
    await supabase.from('shared_activity_state')
      .update({ state: state as unknown as Record<string, unknown>, updated_at: new Date().toISOString() })
      .eq('session_id', sessionId)
      .eq('activity_index', activityIndex)
  } else {
    await supabase.from('shared_activity_state')
      .insert({ session_id: sessionId, activity_index: activityIndex, state: state as unknown as Record<string, unknown> })
  }

  return state
}

export async function initHiddenRoleState(
  sessionId: string,
  activityIndex: number,
): Promise<HiddenRoleState> {
  const supabase = await createClient()

  const { data: session } = await supabase
    .from('sessions')
    .select('lesson_id, set_id')
    .eq('id', sessionId)
    .single()
  if (!session) throw new Error('Session not found')

  let contentSetId: string
  let timerDuration = 300  // 5 minutes default

  if (session.lesson_id) {
    const { data: activities } = await supabase
      .from('lesson_activities')
      .select('content_set_id, position, config')
      .eq('lesson_id', session.lesson_id)
      .order('position', { ascending: true })
    const activity = activities?.[activityIndex]
    if (!activity) throw new Error('Activity not found at index ' + activityIndex)
    contentSetId = activity.content_set_id
    timerDuration =
      typeof (activity.config as Record<string, unknown>)?.timerSeconds === 'number'
        ? ((activity.config as Record<string, unknown>).timerSeconds as number)
        : 300
  } else {
    if (!session.set_id) throw new Error('No set_id for single session')
    contentSetId = session.set_id
  }

  const { data: contentSet } = await supabase
    .from('content_sets')
    .select('description')
    .eq('id', contentSetId)
    .single()

  const scenario = contentSet?.description ?? ''

  const state: HiddenRoleState = {
    scenario,
    phase: 0,
    assignments: {},
    readyParticipants: [],
    timerRunning: false,
    timerStartedAt: null,
    timeLeftAtStart: timerDuration,
    turnDuration: timerDuration,
    votedCount: 0,
    voteResults: {},
    voteWinner: null,
    spyWins: false,
    revealed: false,
    status: 'active',
    tutorNickname: null,
    tutorCandidateIndex: null,
  }

  const { data: existing } = await supabase
    .from('shared_activity_state')
    .select('id')
    .eq('session_id', sessionId)
    .eq('activity_index', activityIndex)
    .single()

  if (existing) {
    await supabase.from('shared_activity_state')
      .update({ state: state as unknown as Record<string, unknown>, updated_at: new Date().toISOString() })
      .eq('session_id', sessionId).eq('activity_index', activityIndex)
  } else {
    await supabase.from('shared_activity_state')
      .insert({ session_id: sessionId, activity_index: activityIndex, state: state as unknown as Record<string, unknown> })
  }

  return state
}

export async function initMissionBriefingState(
  sessionId: string,
  activityIndex: number,
): Promise<MissionBriefingState> {
  const supabase = await createClient()

  const { data: session } = await supabase
    .from('sessions')
    .select('lesson_id, set_id')
    .eq('id', sessionId)
    .single()
  if (!session) throw new Error('Session not found')

  let contentSetId: string
  let timerDuration = 300  // 5 minutes default

  if (session.lesson_id) {
    const { data: activities } = await supabase
      .from('lesson_activities')
      .select('content_set_id, position, config')
      .eq('lesson_id', session.lesson_id)
      .order('position', { ascending: true })
    const activity = activities?.[activityIndex]
    if (!activity) throw new Error('Activity not found at index ' + activityIndex)
    contentSetId = activity.content_set_id
    timerDuration =
      typeof (activity.config as Record<string, unknown>)?.timerSeconds === 'number'
        ? ((activity.config as Record<string, unknown>).timerSeconds as number)
        : 300
  } else {
    if (!session.set_id) throw new Error('No set_id for single session')
    contentSetId = session.set_id
  }

  const { data: contentSet } = await supabase
    .from('content_sets')
    .select('description')
    .eq('id', contentSetId)
    .single()

  const scenario = contentSet?.description ?? ''

  const state: MissionBriefingState = {
    scenario,
    phase: 0,
    assignments: {},
    timerRunning: false,
    timerStartedAt: null,
    timeLeftAtStart: timerDuration,
    turnDuration: timerDuration,
    result: null,
    debriefNote: '',
    status: 'active',
    events: [],
  }

  const { data: existing } = await supabase
    .from('shared_activity_state')
    .select('id')
    .eq('session_id', sessionId)
    .eq('activity_index', activityIndex)
    .single()

  if (existing) {
    await supabase.from('shared_activity_state')
      .update({ state: state as unknown as Record<string, unknown>, updated_at: new Date().toISOString() })
      .eq('session_id', sessionId).eq('activity_index', activityIndex)
  } else {
    await supabase.from('shared_activity_state')
      .insert({ session_id: sessionId, activity_index: activityIndex, state: state as unknown as Record<string, unknown> })
  }

  return state
}

export async function initDramaEventState(
  sessionId: string,
  activityIndex: number,
): Promise<DramaEventState> {
  const supabase = await createClient()

  const { data: session } = await supabase
    .from('sessions')
    .select('lesson_id, set_id')
    .eq('id', sessionId)
    .single()
  if (!session) throw new Error('Session not found')

  let contentSetId: string
  let timerDuration = 120  // 2 minutes default

  if (session.lesson_id) {
    const { data: activities } = await supabase
      .from('lesson_activities')
      .select('content_set_id, position, config')
      .eq('lesson_id', session.lesson_id)
      .order('position', { ascending: true })
    const activity = activities?.[activityIndex]
    if (!activity) throw new Error('Activity not found at index ' + activityIndex)
    contentSetId = activity.content_set_id
    timerDuration =
      typeof (activity.config as Record<string, unknown>)?.timerSeconds === 'number'
        ? ((activity.config as Record<string, unknown>).timerSeconds as number)
        : 120
  } else {
    if (!session.set_id) throw new Error('No set_id for single session')
    contentSetId = session.set_id
  }

  const { data: contentSet } = await supabase
    .from('content_sets')
    .select('description, content_items(id, position, data, created_at)')
    .eq('id', contentSetId)
    .single()

  const scenario = contentSet?.description ?? ''
  const allItems = (contentSet?.content_items ?? []) as Array<{ data: Record<string, unknown>; position: number; created_at: string }>
  const customCards = allItems
    .sort((a, b) => a.position - b.position)
    .filter(item => DRAMA_EVENT_TYPES.includes(item.data.eventType as DramaEventType))
    .map(item => ({ eventType: item.data.eventType, text: item.data.text }))
    .filter((c): c is DramaEventItem => typeof c.eventType === 'string' && typeof c.text === 'string')
  const wordlistItem = allItems.find(item => item.data.eventType === 'wordlist')
  const wordlist = wordlistItem
    ? ((wordlistItem.data.text as string) ?? '').split('\n').map(s => s.trim()).filter(Boolean)
    : []

  // A race in the content editor's toggle handler could leave more than one
  // "settings" row behind instead of cleanly replacing it (each rapid click
  // reads a stale ref before the previous save resolves) — trust whichever
  // is actually newest rather than array order, which isn't guaranteed to
  // reflect creation order.
  const settingsItems = allItems.filter(item => item.data.eventType === 'settings')
  const settingsItem = settingsItems.sort((a, b) => b.created_at.localeCompare(a.created_at))[0]
  const disabledArr: string[] = Array.isArray(settingsItem?.data.builtInDisabled)
    ? (settingsItem!.data.builtInDisabled as string[])
    : []
  const builtInDisabled: Partial<Record<DramaEventType, boolean>> = Object.fromEntries(
    disabledArr.filter(t => DRAMA_EVENT_TYPES.includes(t as DramaEventType)).map(t => [t, true])
  )

  const state: DramaEventState = {
    scenario,
    spinState: 'idle',
    spinTargetIndex: null,
    currentEventType: null,
    currentEventText: null,
    timerRunning: false,
    timerStartedAt: null,
    timeLeftAtStart: timerDuration,
    timerDuration,
    customCards,
    wordlist,
    builtInDisabled,
    timerExpired: false,
    eventHistory: [],
    // Start at once: the waiting screen only showed the scenario and the
    // timer length, both on the running screen too.
    status: 'active',
    debriefNote: '',
  }

  const { data: existing } = await supabase
    .from('shared_activity_state')
    .select('id')
    .eq('session_id', sessionId)
    .eq('activity_index', activityIndex)
    .single()

  if (existing) {
    await supabase.from('shared_activity_state')
      .update({ state: state as unknown as Record<string, unknown>, updated_at: new Date().toISOString() })
      .eq('session_id', sessionId).eq('activity_index', activityIndex)
  } else {
    await supabase.from('shared_activity_state')
      .insert({ session_id: sessionId, activity_index: activityIndex, state: state as unknown as Record<string, unknown> })
  }

  return state
}

export async function initTabooState(
  sessionId: string,
  activityIndex: number,
): Promise<TabooState> {
  const supabase = await createClient()

  const { data: session } = await supabase
    .from('sessions')
    .select('lesson_id, set_id')
    .eq('id', sessionId)
    .single()
  if (!session) throw new Error('Session not found')

  const { data: participantRows } = await supabase
    .from('session_participants')
    .select('id')
    .eq('session_id', sessionId)
    .eq('is_host', false)
    .order('joined_at', { ascending: true })
  const turnOrder = (participantRows ?? []).map(p => p.id)

  let contentSetId: string
  let turnDuration = 60

  if (session.lesson_id) {
    const { data: activities } = await supabase
      .from('lesson_activities')
      .select('content_set_id, position, config')
      .eq('lesson_id', session.lesson_id)
      .order('position', { ascending: true })
    const activity = activities?.[activityIndex]
    if (!activity) throw new Error('Activity not found at index ' + activityIndex)
    contentSetId = activity.content_set_id
    turnDuration =
      typeof (activity.config as Record<string, unknown>)?.timerSeconds === 'number'
        ? ((activity.config as Record<string, unknown>).timerSeconds as number)
        : 60
  } else {
    if (!session.set_id) throw new Error('No set_id for single session')
    contentSetId = session.set_id
  }

  const { data: contentSet } = await supabase
    .from('content_sets')
    .select('content_items(id, position, data)')
    .eq('id', contentSetId)
    .single()

  const allItems = ((contentSet?.content_items ?? []) as Array<{ position: number }>)
    .sort((a, b) => a.position - b.position)

  const cardOrder = allItems.map((_, i) => i).sort(() => Math.random() - 0.5)

  // Start at once when there are cards and players: the setup screen only
  // picked a turn length, which the running screen also offers.
  const autoStart = allItems.length > 0 && turnOrder.length > 0
  const state: TabooState = {
    phase: autoStart ? 'active' : 'setup',
    turnOrder,
    currentSpeakerIndex: 0,
    cardOrder,
    currentCardPosition: 0,
    turnDuration,
    timerRunning: autoStart && turnDuration > 0,
    timerStartedAt: autoStart && turnDuration > 0 ? new Date().toISOString() : null,
    timeLeftAtStart: turnDuration,
    scores: Object.fromEntries(turnOrder.map(id => [id, 0])),
    lastCorrectGuesserId: null,
    recentGuesses: [],
  }

  const { data: existing } = await supabase
    .from('shared_activity_state')
    .select('id')
    .eq('session_id', sessionId)
    .eq('activity_index', activityIndex)
    .single()

  if (existing) {
    await supabase.from('shared_activity_state')
      .update({ state: state as unknown as Record<string, unknown>, updated_at: new Date().toISOString() })
      .eq('session_id', sessionId).eq('activity_index', activityIndex)
  } else {
    await supabase.from('shared_activity_state')
      .insert({ session_id: sessionId, activity_index: activityIndex, state: state as unknown as Record<string, unknown> })
  }

  return state
}

export async function initElevatorPitchState(
  sessionId: string,
  activityIndex: number,
): Promise<ElevatorPitchState> {
  const supabase = await createClient()

  const { data: session } = await supabase
    .from('sessions')
    .select('lesson_id, set_id')
    .eq('id', sessionId)
    .single()
  if (!session) throw new Error('Session not found')

  const { data: participantRows } = await supabase
    .from('session_participants')
    .select('id')
    .eq('session_id', sessionId)
    .eq('is_host', false)
    .order('joined_at', { ascending: true })
  const turnOrder = (participantRows ?? []).map(p => p.id)

  let contentSetId: string
  // No timer unless the teacher picks one (owner, 2026-12-27: fewer
  // countdowns); a timer set in the activity's settings still wins.
  let turnDuration = 0

  if (session.lesson_id) {
    const { data: activities } = await supabase
      .from('lesson_activities')
      .select('content_set_id, position, config')
      .eq('lesson_id', session.lesson_id)
      .order('position', { ascending: true })
    const activity = activities?.[activityIndex]
    if (!activity) throw new Error('Activity not found at index ' + activityIndex)
    contentSetId = activity.content_set_id
    turnDuration =
      typeof (activity.config as Record<string, unknown>)?.timerSeconds === 'number'
        ? ((activity.config as Record<string, unknown>).timerSeconds as number)
        : 0
  } else {
    if (!session.set_id) throw new Error('No set_id for single session')
    contentSetId = session.set_id
  }

  const { data: contentSet } = await supabase
    .from('content_sets')
    .select('description, content_items(id, position, data)')
    .eq('id', contentSetId)
    .single()

  const usefulPhrases = (contentSet?.description ?? '').trim()
  const allItems = ((contentSet?.content_items ?? []) as Array<{ position: number }>)
    .sort((a, b) => a.position - b.position)

  const shuffledIndices = allItems.map((_, i) => i).sort(() => Math.random() - 0.5)
  const firstTopicIndex = shuffledIndices[0] ?? 0

  // Open on the first speaker at once: the setup screen only picked a pitch
  // length (also on the running screen); the speaker's timer still waits
  // for "Start pitch".
  const state: ElevatorPitchState = {
    phase: allItems.length > 0 && turnOrder.length > 0 ? 'active' : 'setup',
    turnOrder,
    currentSpeakerIndex: 0,
    currentTopicIndex: firstTopicIndex,
    usedTopicIndices: allItems.length > 0 ? [firstTopicIndex] : [],
    turnDuration,
    timerRunning: false,
    timerStartedAt: null,
    timeLeftAtStart: turnDuration,
    usefulPhrases,
  }

  const { data: existing } = await supabase
    .from('shared_activity_state')
    .select('id')
    .eq('session_id', sessionId)
    .eq('activity_index', activityIndex)
    .single()

  if (existing) {
    await supabase.from('shared_activity_state')
      .update({ state: state as unknown as Record<string, unknown>, updated_at: new Date().toISOString() })
      .eq('session_id', sessionId).eq('activity_index', activityIndex)
  } else {
    await supabase.from('shared_activity_state')
      .insert({ session_id: sessionId, activity_index: activityIndex, state: state as unknown as Record<string, unknown> })
  }

  return state
}

export async function initJigsawReadingState(
  sessionId: string,
  activityIndex: number,
): Promise<JigsawReadingState> {
  const supabase = await createClient()

  const { data: session } = await supabase
    .from('sessions')
    .select('lesson_id, set_id')
    .eq('id', sessionId)
    .single()
  if (!session) throw new Error('Session not found')

  let contentSetId: string

  if (session.lesson_id) {
    const { data: activities } = await supabase
      .from('lesson_activities')
      .select('content_set_id, position')
      .eq('lesson_id', session.lesson_id)
      .order('position', { ascending: true })
    const activity = activities?.[activityIndex]
    if (!activity) throw new Error('Activity not found at index ' + activityIndex)
    contentSetId = activity.content_set_id
  } else {
    if (!session.set_id) throw new Error('No set_id for single session')
    contentSetId = session.set_id
  }

  const { data: contentSet } = await supabase
    .from('content_sets')
    .select('description')
    .eq('id', contentSetId)
    .single()

  const rawQuestions = (contentSet?.description ?? '').trim()
  const questions: string[] = []
  const suggestedAnswers: (string | null)[] = []
  for (const line of rawQuestions.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed) continue
    const pipeIdx = trimmed.indexOf('|')
    if (pipeIdx >= 0) {
      questions.push(trimmed.slice(0, pipeIdx).trim())
      const answer = trimmed.slice(pipeIdx + 1).trim()
      suggestedAnswers.push(answer || null)
    } else {
      questions.push(trimmed)
      suggestedAnswers.push(null)
    }
  }

  const state: JigsawReadingState = {
    phase: 'claim',
    claims: {},
    currentQuestionIndex: 0,
    readTimerDuration: 180,
    shareTimerDuration: 300,
    timerRunning: false,
    timerStartedAt: null,
    timeLeftAtStart: 180,
    questions,
    suggestedAnswers,
  }

  const { data: existing } = await supabase
    .from('shared_activity_state')
    .select('id')
    .eq('session_id', sessionId)
    .eq('activity_index', activityIndex)
    .single()

  if (existing) {
    await supabase.from('shared_activity_state')
      .update({ state: state as unknown as Record<string, unknown>, updated_at: new Date().toISOString() })
      .eq('session_id', sessionId).eq('activity_index', activityIndex)
  } else {
    await supabase.from('shared_activity_state')
      .insert({ session_id: sessionId, activity_index: activityIndex, state: state as unknown as Record<string, unknown> })
  }

  return state
}

export async function initPredictVerifyState(
  sessionId: string,
  activityIndex: number,
): Promise<PredictVerifyState> {
  const supabase = await createClient()

  const { data: session } = await supabase
    .from('sessions')
    .select('lesson_id, set_id')
    .eq('id', sessionId)
    .single()
  if (!session) throw new Error('Session not found')

  const { data: participantRows } = await supabase
    .from('session_participants')
    .select('id')
    .eq('session_id', sessionId)
    .eq('is_host', false)
    .order('joined_at', { ascending: true })
  const turnOrder = (participantRows ?? []).map(p => p.id)

  let contentSetId: string

  if (session.lesson_id) {
    const { data: activities } = await supabase
      .from('lesson_activities')
      .select('content_set_id, position')
      .eq('lesson_id', session.lesson_id)
      .order('position', { ascending: true })
    const activity = activities?.[activityIndex]
    if (!activity) throw new Error('Activity not found at index ' + activityIndex)
    contentSetId = activity.content_set_id
  } else {
    if (!session.set_id) throw new Error('No set_id for single session')
    contentSetId = session.set_id
  }

  const { data: contentSet } = await supabase
    .from('content_sets')
    .select('description')
    .eq('id', contentSetId)
    .single()

  const { mode, questions: rawQuestions } = parsePredictVerifyDescription(contentSet?.description ?? '')

  const questions: string[] = []
  for (const line of rawQuestions.split('\n')) {
    const trimmed = line.trim()
    if (trimmed) questions.push(trimmed)
  }

  const state: PredictVerifyState = {
    phase: 'predict',
    currentArticleIndex: 0,
    predictionMode: mode,
    predictTimerDuration: 120,
    readTimerDuration: 180,
    timerRunning: false,
    timerStartedAt: null,
    timeLeftAtStart: 120,
    currentQuestionIndex: 0,
    questions,
    predictions: {},
    predictionsRevealed: false,
    // turnOrder stored in sessions.config but not needed in state for this mechanic
    // (no turn-based logic; all students participate simultaneously)
  }

  // Suppress unused variable — turnOrder is fetched to maintain participant ordering
  // in potential future features but not used in the initial state.
  void turnOrder

  const { data: existing } = await supabase
    .from('shared_activity_state')
    .select('id')
    .eq('session_id', sessionId)
    .eq('activity_index', activityIndex)
    .single()

  if (existing) {
    await supabase.from('shared_activity_state')
      .update({ state: state as unknown as Record<string, unknown>, updated_at: new Date().toISOString() })
      .eq('session_id', sessionId).eq('activity_index', activityIndex)
  } else {
    await supabase.from('shared_activity_state')
      .insert({ session_id: sessionId, activity_index: activityIndex, state: state as unknown as Record<string, unknown> })
  }

  return state
}

/** Case Study: stage 1 open, no notes yet. Needs no content (the panels
 *  read the case and stages from the activity's items). */
export async function initCaseStudyState(
  sessionId: string,
  activityIndex: number,
): Promise<CaseStudyState> {
  const supabase = await createClient()
  const state = initCaseState()
  const { data: existing } = await supabase
    .from('shared_activity_state')
    .select('id')
    .eq('session_id', sessionId)
    .eq('activity_index', activityIndex)
    .maybeSingle()
  if (existing) {
    await supabase.from('shared_activity_state')
      .update({ state: state as unknown as Record<string, unknown>, updated_at: new Date().toISOString() })
      .eq('session_id', sessionId).eq('activity_index', activityIndex)
  } else {
    await supabase.from('shared_activity_state')
      .insert({ session_id: sessionId, activity_index: activityIndex, state: state as unknown as Record<string, unknown> })
  }
  return state
}

export async function endSession(sessionId: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorized')

  // sessions_completed is now incremented in startSession() as soon as the session
  // genuinely starts (participant present + host pressed Play) — not here — so a
  // session abandoned without an explicit End still counts correctly.

  // Close the durable history record (no-op if the session never started, since
  // no history row was ever inserted for it).
  await supabase
    .from('session_history')
    .update({ ended_at: new Date().toISOString(), end_reason: 'completed' })
    .eq('session_id', sessionId)
    .is('ended_at', null)

  // Delete session — CASCADE removes session_participants, session_events,
  // participant_progress, and shared_activity_state automatically.
  const { error } = await supabase
    .from('sessions')
    .delete()
    .eq('id', sessionId)
    .eq('host_id', user.id)
    .is('student_id', null) // never a student's self-paced test (087)

  if (error) throw new Error(error.message)
}
