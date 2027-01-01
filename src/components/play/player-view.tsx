'use client'

import { ActivityDone } from './activity-done'
import { useCallback, useEffect, useRef, useState } from 'react'
import { PlayerSoundToggle } from '@/components/play/player-sound-toggle'
import { PlayerThemeToggle } from '@/components/play/player-theme-toggle'
import { isLightNow, useLessonTheme } from '@/lib/play/lesson-theme'
import { bindAudioUnlock } from '@/lib/sound/spin-sounds'
import { playCue, playFinish, resetStreak } from '@/lib/sound/feedback'
import dynamic from 'next/dynamic'
import { toast } from 'sonner'
import { VocabularyOverlay } from '@/components/play/vocabulary-overlay'
import type { VocabEntry } from '@/lib/lesson-vocabulary'
import { addLessonWords, myWordsAmong } from '@/lib/actions/my-words'
import { BackToCabinet } from './back-to-cabinet'
import { LessonComplete } from './lesson-complete'
import { useMutation, useOthers, useSelf, useStorage } from '@liveblocks/react/suspense'
import type { Json } from '@liveblocks/client'
import { BookOpen, Target, Rocket, BookText, Trophy, PartyPopper, Dumbbell, User, XCircle, X } from 'lucide-react'
import { AnimatePresence, motion } from 'framer-motion'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/client'
import { trackStudentJoined, trackStudentJoinFailed } from '@/lib/actions/analytics'
import { getSessionResults, getTeamActivityResults } from '@/lib/queries/session-results'
import type { ActivityProgress, TeamActivityResult } from '@/lib/queries/session-results'
import type { StoryBuilderState } from '@/lib/mechanics/story-builder/types'
import { StoryBuilderPlayerPanel } from '@/lib/mechanics/story-builder/PlayerComponent'
import { SpeedMatchPlayerPanel } from '@/lib/mechanics/speed-match/PlayerComponent'
import { SwipeBattlePlayerPanel } from '@/lib/mechanics/swipe-battle/PlayerComponent'
import type { SwipeBattleResult } from '@/lib/mechanics/swipe-battle/PlayerComponent'
import { DEFAULT_RIGHT_LABEL, DEFAULT_LEFT_LABEL } from '@/lib/mechanics/swipe-battle/types'
import { SceneImage, LessonCoverBanner } from '@/components/lessons/lesson-image'
import { WatchAgain } from '@/components/play/watch-again'
import { isLessonImageUrl, isSceneImageVisible } from '@/lib/lesson-images'
import type { TalkTimeState } from '@/lib/mechanics/talk-time/types'
import { TalkTimePlayerPanel } from '@/lib/mechanics/talk-time/PlayerComponent'
import type { ContentBlockState } from '@/lib/mechanics/content-block/types'
import { ContentBlockPlayerPanel } from '@/lib/mechanics/content-block/PlayerComponent'
import { TrueFalsePlayerPanel, TrueFalseVotePlayerPanel } from '@/lib/mechanics/true-false/PlayerComponent'
import { MultipleChoicePlayerPanel, MultipleChoiceVotePlayerPanel } from '@/lib/mechanics/multiple-choice/PlayerComponent'
import { FillTheGapPlayerPanel } from '@/lib/mechanics/fill-the-gap/PlayerComponent'
import { SentenceBuilderPlayerPanel } from '@/lib/mechanics/sentence-builder/PlayerComponent'
import { ListenTypePlayerPanel } from '@/lib/mechanics/listen-type/PlayerComponent'
import { TranslateItPlayerPanel } from '@/lib/mechanics/translate-it/PlayerComponent'
import { LabelItPlayerPanel } from '@/lib/mechanics/label-it/PlayerComponent'
import { CompleteChatPlayerPanel } from '@/lib/mechanics/complete-chat/PlayerComponent'
import { DialoguePathPlayerPanel } from '@/lib/mechanics/dialogue-path/PlayerComponent'
import { CaseStudyPlayerPanel } from '@/lib/mechanics/case-study/PlayerComponent'
import { isCaseState } from '@/lib/mechanics/case-study/core'
import type { DialoguePathItem } from '@/lib/mechanics/dialogue-path/types'
import type { CaseStudyItem, CaseStudyState } from '@/lib/mechanics/case-study/types'
import { OddOneOutPlayerPanel } from '@/lib/mechanics/odd-one-out/PlayerComponent'
import { WordFormationPlayerPanel, RephrasePlayerPanel } from '@/lib/mechanics/word-formation/PlayerComponent'
import { ListenQuizPlayerPanel } from '@/lib/mechanics/listen-quiz/PlayerComponent'
import { ListenMatchPlayerPanel } from '@/lib/mechanics/listen-match/PlayerComponent'
import { matchTarget } from '@/lib/mechanics/listen-match/core'
import { FindTheMistakePlayerPanel } from '@/lib/mechanics/find-the-mistake/PlayerComponent'
import type { WordBankSharedState } from '@/lib/mechanics/word-bank/types'
import { WordBankPlayerPanel, WordBankSharedPlayerPanel } from '@/lib/mechanics/word-bank/PlayerComponent'
import type { WordChoiceSharedState } from '@/lib/mechanics/word-choice/types'
import { WordChoicePlayerPanel, WordChoiceSharedPlayerPanel } from '@/lib/mechanics/word-choice/PlayerComponent'
import type { CorrectTheMistakeIndividualState, CorrectTheMistakeSharedState } from '@/lib/mechanics/correct-the-mistake/types'
import { CorrectTheMistakePlayerPanel, CorrectTheMistakeSharedPlayerPanel } from '@/lib/mechanics/correct-the-mistake/PlayerComponent'
import type { DebateRouletteState } from '@/lib/mechanics/debate-roulette/types'
import { DebateRoulettePlayerPanel } from '@/lib/mechanics/debate-roulette/PlayerComponent'
import type { HiddenRoleState, HiddenRoleItem } from '@/lib/mechanics/hidden-role/types'
import { HiddenRolePlayerPanel } from '@/lib/mechanics/hidden-role/PlayerComponent'
import type { MissionBriefingState, MissionBriefingItem } from '@/lib/mechanics/mission-briefing/types'
import { MissionBriefingPlayerPanel } from '@/lib/mechanics/mission-briefing/PlayerComponent'
import type { DramaEventState } from '@/lib/mechanics/drama-event/types'
import { DramaEventPlayerPanel } from '@/lib/mechanics/drama-event/PlayerComponent'
import type { TabooState, TabooItem } from '@/lib/mechanics/taboo/types'
import { TabooPlayerPanel } from '@/lib/mechanics/taboo/PlayerComponent'
import type { ElevatorPitchState, ElevatorPitchItem } from '@/lib/mechanics/elevator-pitch/types'
import { ElevatorPitchPlayerPanel } from '@/lib/mechanics/elevator-pitch/PlayerComponent'
import type { JigsawReadingState, JigsawReadingItem } from '@/lib/mechanics/jigsaw-reading/types'
import { JigsawReadingPlayerPanel } from '@/lib/mechanics/jigsaw-reading/PlayerComponent'
import type { PredictVerifyState, PredictVerifyItem } from '@/lib/mechanics/predict-verify/types'
import { PredictVerifyPlayerPanel } from '@/lib/mechanics/predict-verify/PlayerComponent'
import { LessonBoardPlayerPanel } from '@/lib/mechanics/lesson-board/PlayerComponent'
import { LessonBoardRoom } from '@/lib/mechanics/lesson-board/LessonBoardRoom'
import { lessonBoardSnapshotHasContent, type LessonBoardSnapshot } from '@/lib/mechanics/lesson-board/types'
import type { VoteState } from '@/lib/mechanics/vote/types'
import type { SpeedDebateState } from '@/lib/mechanics/speed-debate/types'
import { SpeedDebatePlayerPanel } from '@/lib/mechanics/speed-debate/PlayerComponent'
import type { RoleplayQuestState } from '@/lib/mechanics/roleplay-quest/types'
import { RoleplayQuestPlayerPanel } from '@/lib/mechanics/roleplay-quest/PlayerComponent'
import type { SpeakingChallengeState } from '@/lib/mechanics/speaking-challenge/types'
import { SpeakingChallengePlayerPanel } from '@/lib/mechanics/speaking-challenge/PlayerComponent'
import type { SortingSharedState } from '@/lib/mechanics/sorting/types'
import { SortingPlayerPanel, SortingSharedPlayerPanel } from '@/lib/mechanics/sorting/PlayerComponent'
import type { SequenceSharedState } from '@/lib/mechanics/sequence/types'
import { SequencePlayerPanel, SequenceSharedPlayerPanel } from '@/lib/mechanics/sequence/PlayerComponent'
import { WordCardsPlayerPanel } from '@/lib/mechanics/word-cards/PlayerComponent'
import { UseTheWordPlayerPanel } from '@/lib/mechanics/use-the-word/PlayerComponent'
import { ErrorBoundary } from '@/components/error-boundary'
import { avatarBg } from '@/lib/avatar-colors'

// ── Floating Lesson Board ──────────────────────────────────────────────────────
// Mirrors the "Floating Lesson Board" block in session-host-view.tsx — see
// its comment for why this doesn't import from
// '@/lib/mechanics/lesson-board/HostComponent'/'PlayerComponent' beyond the
// already-used <LessonBoardPlayerPanel>, and instead re-implements the
// Liveblocks bridging locally.
const FloatingBoardExcalidrawPlayerCanvas = dynamic(() => import('@/lib/mechanics/lesson-board/ExcalidrawPlayerCanvas'), {
  ssr: false,
  loading: () => (
    <div className="flex-1 flex items-center justify-center text-slate-500 text-sm">
      Loading canvas…
    </div>
  ),
})

// Bridges Liveblocks Storage/Presence to the plain-props
// ExcalidrawPlayerCanvas — only rendered inside a <LessonBoardRoom>, where
// useStorage/useOthers resolve. Mirrors LessonBoardPlayerCanvasSync in
// lesson-board/PlayerComponent.tsx (not importable — private/unexported).
function FloatingBoardPlayerCanvasSync() {
  const canvas = useStorage((root) => root.canvas) as LessonBoardSnapshot
  const others = useOthers()
  const laserPointer = others.find((o) => o.presence.laserPointer)?.presence.laserPointer ?? null
  // Reflects the scope /api/liveblocks-auth actually granted, rather than
  // assuming every student gets it — collaborative mode is always on today,
  // but this keeps the canvas honest about the real permission instead of a
  // hardcoded `true`.
  const canWrite = useSelf((me) => me.canWrite)

  const handleSnapshotChange = useMutation(({ storage }, snapshot: LessonBoardSnapshot) => {
    const canvasObj = storage.get('canvas')
    canvasObj.set('elements', snapshot.elements as unknown as Json[])
    canvasObj.set('files', snapshot.files as unknown as Record<string, Json>)
  }, [])

  // A pure viewer with nothing drawn yet has nothing to look at — but a
  // writer should be able to start on a blank board immediately rather than
  // being told to wait for the tutor.
  if (!canWrite && !lessonBoardSnapshotHasContent(canvas)) {
    return (
      <div className="flex-1 flex items-center justify-center p-6">
        <p className="text-slate-400 text-sm">Waiting for the tutor to start drawing…</p>
      </div>
    )
  }

  return (
    <FloatingBoardExcalidrawPlayerCanvas
      snapshot={canvas}
      laserPointer={laserPointer}
      canWrite={canWrite}
      onSnapshotChange={handleSnapshotChange}
    />
  )
}

type Phase = 'nickname' | 'waiting' | 'playing' | 'activity_transition' | 'finished'

interface CardItem {
  id: string
  word: string
  translation: string
  explanation?: string
  isCorrect: boolean
  front?: string
  back?: string
  // True/False
  statement?: string
  isTrue?: boolean
  // Multiple Choice
  question?: string
  options?: string[]
  correctIndex?: number
  // Fill the Gap
  sentence?: string
  blanks?: Array<{ answer: string; options?: string[] }>
  // Word Bank
  text?: string
  wordBank?: string[]
  // Sorting
  name?: string
  blocks?: string[]
  // Correct the Mistake / Find the Mistake
  incorrect?: string
  correct?: string
  // Sentence Builder
  extras?: string[]
  prompt?: string
  // Word Formation: base word; Rephrase: original sentence + keyword (sentence = with ___, answer)
  base?: string
  original?: string
  keyword?: string
  // Complete the Chat: the chat; options + correctIndex, or answer (the reply students write)
  chat?: Array<{ name: string; text: string; me?: boolean }>
  // Dialogue Path: the step / ending
  dialogue?: DialoguePathItem
  // Case Study: the case or a stage (no teacher tip on the student's page)
  case_part?: CaseStudyItem
  answer?: string
  // Label It: the point (text = the word; image_url / extras on a picture's first point)
  label_point?: { x: number; y: number; new_picture?: boolean; type?: boolean }
  // Translate It: the sentence in the student's language (text = the English)
  source?: string
  // Listen & Type (text = the phrase)
  audio_url?: string
  tiles?: boolean
  // Listening Quiz / Listen & Choose: a picture; clip_start = first question of a recording
  image_url?: string
  clip_start?: boolean
  // Listen & Match: what students match the recording with (text = what it says)
  match?: string
  // Use the Word: the task under the word
  task?: string
  // Debate Roulette
  topic?: string
  // Hidden Role
  roleName?: string
  roleDescription?: string
  secretGoal?: string
  isSpy?: boolean
  languageConstraints?: string[]
  // Mission Briefing
  playerLabel?: string
  briefing?: string
  // Taboo
  forbiddenWords?: string[]
  // Elevator Pitch
  context?: string
  // Jigsaw Reading
  title?: string
  // Predict & Verify / Jigsaw Reading
  headline?: string
}

interface LessonActivity {
  id: string
  mechanic_id: string
  mode: 'individual' | 'shared' | 'vote'
  content_set_title?: string
  rightLabel?: string
  leftLabel?: string
  sceneImageUrl?: string
  /** «Watch again» video (`config.videoUrl`, activity-video.ts) */
  videoUrl?: string
  items: CardItem[]
}

interface LessonInfo {
  id: string
  title: string
  coverImageUrl?: string
  activities: LessonActivity[]
}

interface WaitingParticipant {
  id: string
  nickname: string
  online: boolean
}

interface Props {
  session: {
    id: string
    code: string
    status: 'waiting' | 'active'
    currentActivityIndex: number
  }
  lesson?: LessonInfo
  /** A signed-in student: their name is filled in; `auto` (invited to this
   *  session, 107) joins at once without the name form. */
  joinAs?: { name: string; auto: boolean }
}

const MAX_PARTICIPANTS = 8

// Result-screen labels — most individual mechanics have a genuine right/wrong
// answer, but Word Cards is pure self-assessment (there's no "correct"
// answer, just whether the student said they already knew it).
function resultLabels(mechanicId: string | null) {
  if (mechanicId === 'word_cards') return { correct: 'Knew it', incorrect: "Didn't know", heading: 'known' }
  if (mechanicId === 'use_the_word') return { correct: 'Done', incorrect: 'Skipped', heading: 'done' }
  return { correct: 'Correct', incorrect: 'Wrong', heading: 'correct' }
}

export function PlayerView({ session, lesson, joinAs }: Props) {
  const isLesson = !!lesson && !!lesson.id

  // ── Session / participant state ───────────────────────────────────────────────
  const [phase, setPhase] = useState<Phase>('nickname')
  // Floating Lesson Board — toggled only by the tutor's board_opened/board_closed
  // broadcast (see session-host-view.tsx); students have no control over it.
  const [boardOpen, setBoardOpen] = useState(false)
  // Lesson words (111): only while the host shows them («Vocabulary»).
  // The student may close the window and reopen it until the host hides it.
  const [vocab, setVocab] = useState<VocabEntry[] | null>(null)
  const [vocabOpen, setVocabOpen] = useState(false)
  // «Мій словник» (112): a signed-in student (joinAs) can save the words.
  const [savedWords, setSavedWords] = useState<Set<string>>(new Set())
  const [nickname, setNickname] = useState(joinAs?.name ?? '')
  const [nicknameError, setNicknameError] = useState('')
  const [isJoining, setIsJoining] = useState(false)
  const [participantId, setParticipantId] = useState<string | null>(null)
  const [waitingParticipants, setWaitingParticipants] = useState<WaitingParticipant[]>([])
  const [onlineParticipantIds, setOnlineParticipantIds] = useState<Set<string>>(new Set())

  // ── Lesson progression ───────────────────────────────────────────────────────
  const [currentActivityIndex, setCurrentActivityIndex] = useState(session.currentActivityIndex)
  const [totalScore, setTotalScore] = useState(0)
  const [activityScores, setActivityScores] = useState<number[]>([])

  // ── Story Builder (stays here — driven by channel broadcasts) ─────────────────
  const [storyState, setStoryState] = useState<StoryBuilderState | null>(null)
  const [typingUser, setTypingUser] = useState<{ participantId: string; name: string } | null>(null)

  // ── Talk Time (driven by channel broadcasts) ──────────────────────────────────
  const [talkTimeState, setTalkTimeState] = useState<TalkTimeState | null>(null)

  // ── Content Block (driven by channel broadcasts) ──────────────────────────────
  const [contentBlockState, setContentBlockState] = useState<ContentBlockState | null>(null)

  // ── Vote mode (T/F and MC in vote mode) ──────────────────────────────────────
  const [voteState, setVoteState] = useState<VoteState | null>(null)

  // ── Word Bank shared mode ─────────────────────────────────────────────────────
  const [wordBankSharedState, setWordBankSharedState] = useState<WordBankSharedState | null>(null)
  const [sortingSharedState, setSortingSharedState] = useState<SortingSharedState | null>(null)
  const [sequenceSharedState, setSequenceSharedState] = useState<SequenceSharedState | null>(null)
  const [wordChoiceSharedState, setWordChoiceSharedState] = useState<WordChoiceSharedState | null>(null)
  const [ctmSharedState, setCtmSharedState] = useState<CorrectTheMistakeSharedState | null>(null)
  const [ctmIndividualState, setCtmIndividualState] = useState<CorrectTheMistakeIndividualState | null>(null)
  const [debateRouletteState, setDebateRouletteState] = useState<DebateRouletteState | null>(null)
  const [hiddenRoleState, setHiddenRoleState] = useState<HiddenRoleState | null>(null)

  // ── Mission Briefing ──────────────────────────────────────────────────────────
  const [missionBriefingState, setMissionBriefingState] = useState<MissionBriefingState | null>(null)

  // ── Drama Event ───────────────────────────────────────────────────────────────
  const [dramaEventState, setDramaEventState] = useState<DramaEventState | null>(null)

  // ── Taboo ─────────────────────────────────────────────────────────────────────
  const [tabooState, setTabooState] = useState<TabooState | null>(null)
  // ── Elevator Pitch ────────────────────────────────────────────────────────────
  const [elevatorPitchState, setElevatorPitchState] = useState<ElevatorPitchState | null>(null)
  // ── Jigsaw Reading ────────────────────────────────────────────────────────────
  const [jigsawReadingState, setJigsawReadingState] = useState<JigsawReadingState | null>(null)
  // ── Predict & Verify ─────────────────────────────────────────────────────────
  const [predictVerifyState, setPredictVerifyState] = useState<PredictVerifyState | null>(null)
  const [caseStudyState, setCaseStudyState] = useState<CaseStudyState | null>(null)
  // ── Speed Debate ──────────────────────────────────────────────────────────────
  const [speedDebateState, setSpeedDebateState] = useState<SpeedDebateState | null>(null)

  // ── Roleplay Quest ────────────────────────────────────────────────────────────
  const [roleplayQuestState, setRoleplayQuestState] = useState<RoleplayQuestState | null>(null)

  // ── Speaking Challenge ────────────────────────────────────────────────────────
  const [speakingChallengeState, setSpeakingChallengeState] = useState<SpeakingChallengeState | null>(null)

  // ── Instructions (set by host at game start / activity advance) ───────────────
  const [currentInstructions, setCurrentInstructions] = useState<string | null>(null)
  const [currentRightLabel, setCurrentRightLabel] = useState<string | null>(null)
  const [currentLeftLabel, setCurrentLeftLabel] = useState<string | null>(null)

  // ── Completion state ─────────────────────────────────────────────────────────
  const [lastActivityResult, setLastActivityResult] = useState<SwipeBattleResult | null>(null)
  // Which mechanic lastActivityResult belongs to — most individual mechanics
  // have a genuine right/wrong answer ("Correct"/"Wrong" fits), but some
  // (Word Cards) are pure self-assessment, where "Correct" is the wrong word
  // for "the student said they knew it".
  const [lastActivityMechanicId, setLastActivityMechanicId] = useState<string | null>(null)
  const [hostEnded, setHostEnded] = useState(false)
  const [lessonComplete, setLessonComplete] = useState(false)
  const [completionData, setCompletionData] = useState<ActivityProgress[] | null>(null)
  const [teamCompletionData, setTeamCompletionData] = useState<TeamActivityResult[]>([])

  // ── Derived ──────────────────────────────────────────────────────────────────
  const currentActivity = lesson?.activities[currentActivityIndex] ?? null
  const currentMechanicId = currentActivity?.mechanic_id ?? 'swipe_battle'
  const lessonTheme = useLessonTheme()
  const currentItems = currentActivity?.items ?? []
  // Mirrors session-host-view.tsx: the floating board joins the same
  // Liveblocks room as the lesson's own lesson_board activity, if it has
  // one, so both show the same live canvas. Falls back to a dedicated
  // sentinel room (-1) when the lesson has none.
  const lessonBoardActivityIndex = lesson?.activities.findIndex(a => a.mechanic_id === 'lesson_board') ?? -1

  // ── Refs ─────────────────────────────────────────────────────────────────────
  const channelRef = useRef<RealtimeChannel | null>(null)
  const participantIdRef = useRef<string | null>(null)
  const currentActivityIndexRef = useRef(session.currentActivityIndex)

  useEffect(() => { participantIdRef.current = participantId }, [participantId])
  useEffect(() => { currentActivityIndexRef.current = currentActivityIndex; resetStreak() }, [currentActivityIndex])
  const vocabShownRef = useRef(false)
  // Answer sounds (owner, 2026-12-26): browsers allow sound only after a tap.
  useEffect(() => { bindAudioUnlock() }, [])

  // ── Story: fetch state from DB on reconnect ───────────────────────────────────
  useEffect(() => {
    if (phase !== 'playing' || currentMechanicId !== 'story_builder' || storyState) return
    const supabase = createClient()
    supabase
      .from('shared_activity_state')
      .select('state')
      .eq('session_id', session.id)
      .eq('activity_index', currentActivityIndex)
      .single()
      .then(({ data }) => {
        if (data?.state) setStoryState(data.state as unknown as StoryBuilderState)
      })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, currentActivityIndex, currentMechanicId])

  // ── Talk Time: fetch state from DB on reconnect ───────────────────────────────
  useEffect(() => {
    if (phase !== 'playing' || currentMechanicId !== 'talk_time' || talkTimeState) return
    const supabase = createClient()
    supabase
      .from('shared_activity_state')
      .select('state')
      .eq('session_id', session.id)
      .eq('activity_index', currentActivityIndex)
      .single()
      .then(({ data }) => {
        if (data?.state) setTalkTimeState(data.state as unknown as TalkTimeState)
      })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, currentActivityIndex, currentMechanicId])

  // ── Content Block: fetch state from DB on reconnect ──────────────────────────
  useEffect(() => {
    if (phase !== 'playing' || currentMechanicId !== 'content_block' || contentBlockState) return
    const supabase = createClient()
    supabase
      .from('shared_activity_state')
      .select('state')
      .eq('session_id', session.id)
      .eq('activity_index', currentActivityIndex)
      .single()
      .then(({ data }) => {
        if (data?.state) setContentBlockState(data.state as unknown as ContentBlockState)
      })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, currentActivityIndex, currentMechanicId])

  // ── Vote state: fetch from DB on reconnect ───────────────────────────────────
  useEffect(() => {
    if (phase !== 'playing') return
    if (currentActivity?.mode !== 'vote') return
    if (voteState) return
    const supabase = createClient()
    supabase
      .from('shared_activity_state')
      .select('state')
      .eq('session_id', session.id)
      .eq('activity_index', currentActivityIndex)
      .single()
      .then(({ data }) => {
        if (data?.state) setVoteState(data.state as unknown as VoteState)
      })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, currentActivityIndex, currentActivity?.mode, voteState])

  // ── Word Bank shared: fetch from DB on reconnect ─────────────────────────────
  useEffect(() => {
    if (phase !== 'playing' || currentMechanicId !== 'word_bank' || currentActivity?.mode !== 'shared' || wordBankSharedState) return
    const supabase = createClient()
    supabase
      .from('shared_activity_state')
      .select('state')
      .eq('session_id', session.id)
      .eq('activity_index', currentActivityIndex)
      .single()
      .then(({ data }) => {
        if (data?.state && 'fills' in (data.state as Record<string, unknown>)) {
          setWordBankSharedState(data.state as unknown as WordBankSharedState)
        }
      })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, currentActivityIndex, currentMechanicId, currentActivity?.mode, wordBankSharedState])

  // ── Sorting shared: fetch from DB on reconnect ───────────────────────────────
  useEffect(() => {
    if (phase !== 'playing' || currentMechanicId !== 'sorting' || currentActivity?.mode !== 'shared' || sortingSharedState) return
    const supabase = createClient()
    supabase
      .from('shared_activity_state')
      .select('state')
      .eq('session_id', session.id)
      .eq('activity_index', currentActivityIndex)
      .single()
      .then(({ data }) => {
        if (data?.state && 'placements' in (data.state as Record<string, unknown>)) {
          setSortingSharedState(data.state as unknown as SortingSharedState)
        }
      })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, currentActivityIndex, currentMechanicId, currentActivity?.mode, sortingSharedState])

  // ── Sequence shared: fetch from DB on reconnect ──────────────────────────────
  useEffect(() => {
    if (phase !== 'playing' || currentMechanicId !== 'sequence' || currentActivity?.mode !== 'shared' || sequenceSharedState) return
    const supabase = createClient()
    supabase
      .from('shared_activity_state')
      .select('state')
      .eq('session_id', session.id)
      .eq('activity_index', currentActivityIndex)
      .single()
      .then(({ data }) => {
        if (data?.state && 'order' in (data.state as Record<string, unknown>)) {
          setSequenceSharedState(data.state as unknown as SequenceSharedState)
        }
      })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, currentActivityIndex, currentMechanicId, currentActivity?.mode, sequenceSharedState])

  // ── Word Choice shared: fetch from DB on reconnect ───────────────────────────
  useEffect(() => {
    if (phase !== 'playing' || currentMechanicId !== 'word_choice' || currentActivity?.mode !== 'shared' || wordChoiceSharedState) return
    const supabase = createClient()
    supabase
      .from('shared_activity_state')
      .select('state')
      .eq('session_id', session.id)
      .eq('activity_index', currentActivityIndex)
      .single()
      .then(({ data }) => {
        if (data?.state && 'fills' in (data.state as Record<string, unknown>)) {
          setWordChoiceSharedState(data.state as unknown as WordChoiceSharedState)
        }
      })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, currentActivityIndex, currentMechanicId, currentActivity?.mode, wordChoiceSharedState])

  // ── Correct the Mistake shared: fetch from DB on reconnect ──────────────────
  useEffect(() => {
    if (phase !== 'playing' || currentMechanicId !== 'correct_the_mistake' || currentActivity?.mode !== 'shared' || ctmSharedState) return
    const supabase = createClient()
    supabase
      .from('shared_activity_state')
      .select('state')
      .eq('session_id', session.id)
      .eq('activity_index', currentActivityIndex)
      .single()
      .then(({ data }) => {
        if (data?.state && 'fixes' in (data.state as Record<string, unknown>)) {
          setCtmSharedState(data.state as unknown as CorrectTheMistakeSharedState)
        }
      })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, currentActivityIndex, currentMechanicId, currentActivity?.mode, ctmSharedState])

  // ── Correct the Mistake individual (host-paced): fetch from DB on reconnect ─
  useEffect(() => {
    if (phase !== 'playing' || currentMechanicId !== 'correct_the_mistake' || currentActivity?.mode === 'shared' || ctmIndividualState) return
    const supabase = createClient()
    supabase
      .from('shared_activity_state')
      .select('state')
      .eq('session_id', session.id)
      .eq('activity_index', currentActivityIndex)
      .single()
      .then(({ data }) => {
        if (data?.state && 'currentIndex' in (data.state as Record<string, unknown>)) {
          setCtmIndividualState(data.state as unknown as CorrectTheMistakeIndividualState)
        }
      })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, currentActivityIndex, currentMechanicId, currentActivity?.mode, ctmIndividualState])

  // ── Debate Roulette: fetch from DB on reconnect ───────────────────────────────
  useEffect(() => {
    if (phase !== 'playing' || currentMechanicId !== 'debate_roulette' || debateRouletteState) return
    const supabase = createClient()
    supabase
      .from('shared_activity_state')
      .select('state')
      .eq('session_id', session.id)
      .eq('activity_index', currentActivityIndex)
      .single()
      .then(({ data }) => {
        if (data?.state && 'topics' in (data.state as Record<string, unknown>)) {
          setDebateRouletteState(data.state as unknown as DebateRouletteState)
        }
      })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, currentActivityIndex, currentMechanicId, debateRouletteState])

  // ── Hidden Role: fetch from DB on reconnect ───────────────────────────────────
  useEffect(() => {
    if (phase !== 'playing' || currentMechanicId !== 'hidden_role' || hiddenRoleState) return
    const supabase = createClient()
    supabase
      .from('shared_activity_state')
      .select('state')
      .eq('session_id', session.id)
      .eq('activity_index', currentActivityIndex)
      .single()
      .then(({ data }) => {
        if (data?.state && 'assignments' in (data.state as Record<string, unknown>)) {
          const restoredHR = data.state as unknown as HiddenRoleState
          setHiddenRoleState({ ...restoredHR, tutorNickname: restoredHR.tutorNickname ?? null, tutorCandidateIndex: restoredHR.tutorCandidateIndex ?? null })
        }
      })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, currentActivityIndex, currentMechanicId, hiddenRoleState])

  // ── Mission Briefing: fetch from DB on reconnect ─────────────────────────────
  useEffect(() => {
    if (phase !== 'playing' || currentMechanicId !== 'mission_briefing' || missionBriefingState) return
    const supabase = createClient()
    supabase
      .from('shared_activity_state')
      .select('state')
      .eq('session_id', session.id)
      .eq('activity_index', currentActivityIndex)
      .single()
      .then(({ data }) => {
        if (data?.state && 'assignments' in (data.state as Record<string, unknown>)) {
          setMissionBriefingState(data.state as unknown as MissionBriefingState)
        }
      })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, currentActivityIndex, currentMechanicId, missionBriefingState])

  // ── Drama Event: fetch from DB on reconnect ───────────────────────────────────
  useEffect(() => {
    if (phase !== 'playing' || currentMechanicId !== 'drama_event' || dramaEventState) return
    const supabase = createClient()
    supabase
      .from('shared_activity_state')
      .select('state')
      .eq('session_id', session.id)
      .eq('activity_index', currentActivityIndex)
      .single()
      .then(({ data }) => {
        if (data?.state && 'eventHistory' in (data.state as Record<string, unknown>)) {
          setDramaEventState(data.state as unknown as DramaEventState)
        }
      })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, currentActivityIndex, currentMechanicId, dramaEventState])

  // ── Taboo: fetch from DB on reconnect ────────────────────────────────────────
  useEffect(() => {
    if (phase !== 'playing' || currentMechanicId !== 'taboo' || tabooState) return
    const supabase = createClient()
    supabase
      .from('shared_activity_state')
      .select('state')
      .eq('session_id', session.id)
      .eq('activity_index', currentActivityIndex)
      .single()
      .then(({ data }) => {
        if (data?.state && 'cardOrder' in (data.state as Record<string, unknown>)) {
          setTabooState(data.state as unknown as TabooState)
        }
      })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, currentActivityIndex, currentMechanicId, tabooState])

  // ── Elevator Pitch: fetch from DB on reconnect ────────────────────────────────
  useEffect(() => {
    if (phase !== 'playing' || currentMechanicId !== 'elevator_pitch' || elevatorPitchState) return
    const supabase = createClient()
    supabase
      .from('shared_activity_state')
      .select('state')
      .eq('session_id', session.id)
      .eq('activity_index', currentActivityIndex)
      .single()
      .then(({ data }) => {
        if (data?.state && 'currentTopicIndex' in (data.state as Record<string, unknown>)) {
          setElevatorPitchState(data.state as unknown as ElevatorPitchState)
        }
      })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, currentActivityIndex, currentMechanicId, elevatorPitchState])

  // ── Jigsaw Reading: fetch from DB on reconnect ────────────────────────────────
  useEffect(() => {
    if (phase !== 'playing' || currentMechanicId !== 'jigsaw_reading' || jigsawReadingState) return
    const supabase = createClient()
    supabase
      .from('shared_activity_state')
      .select('state')
      .eq('session_id', session.id)
      .eq('activity_index', currentActivityIndex)
      .single()
      .then(({ data }) => {
        if (data?.state && 'phase' in (data.state as Record<string, unknown>)) {
          setJigsawReadingState(data.state as unknown as JigsawReadingState)
        }
      })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, currentActivityIndex, currentMechanicId, jigsawReadingState])

  // ── Case Study: fetch from DB on reconnect ───────────────────────────────────
  useEffect(() => {
    if (phase !== 'playing' || currentMechanicId !== 'case_study' || caseStudyState) return
    createClient()
      .from('shared_activity_state')
      .select('state')
      .eq('session_id', session.id)
      .eq('activity_index', currentActivityIndex)
      .maybeSingle()
      .then(({ data }) => { if (isCaseState(data?.state)) setCaseStudyState(data.state) })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, currentActivityIndex, currentMechanicId, caseStudyState])

  // ── Predict & Verify: fetch from DB on reconnect ─────────────────────────────
  useEffect(() => {
    if (phase !== 'playing' || currentMechanicId !== 'predict_verify' || predictVerifyState) return
    const supabase = createClient()
    supabase
      .from('shared_activity_state')
      .select('state')
      .eq('session_id', session.id)
      .eq('activity_index', currentActivityIndex)
      .single()
      .then(({ data }) => {
        if (data?.state && 'phase' in (data.state as Record<string, unknown>)) {
          setPredictVerifyState(data.state as unknown as PredictVerifyState)
        }
      })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, currentActivityIndex, currentMechanicId, predictVerifyState])

  // ── Speed Debate: fetch from DB on reconnect ──────────────────────────────────
  useEffect(() => {
    if (phase !== 'playing' || currentMechanicId !== 'speed_debate' || speedDebateState) return
    const supabase = createClient()
    supabase
      .from('shared_activity_state')
      .select('state')
      .eq('session_id', session.id)
      .eq('activity_index', currentActivityIndex)
      .single()
      .then(({ data }) => {
        if (data?.state) setSpeedDebateState(data.state as unknown as SpeedDebateState)
      })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, currentActivityIndex, currentMechanicId, speedDebateState])

  // ── Speaking Challenge: fetch from DB on reconnect ───────────────────────────
  useEffect(() => {
    if (phase !== 'playing' || currentMechanicId !== 'speaking_challenge' || speakingChallengeState) return
    const supabase = createClient()
    supabase
      .from('shared_activity_state')
      .select('state')
      .eq('session_id', session.id)
      .eq('activity_index', currentActivityIndex)
      .single()
      .then(({ data }) => {
        if (data?.state) setSpeakingChallengeState(data.state as unknown as SpeakingChallengeState)
      })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, currentActivityIndex, currentMechanicId, speakingChallengeState])

  // ── Roleplay Quest: fetch from DB on reconnect ────────────────────────────────
  useEffect(() => {
    if (phase !== 'playing' || currentMechanicId !== 'roleplay_quest' || roleplayQuestState) return
    const supabase = createClient()
    supabase
      .from('shared_activity_state')
      .select('state')
      .eq('session_id', session.id)
      .eq('activity_index', currentActivityIndex)
      .single()
      .then(({ data }) => {
        if (data?.state) setRoleplayQuestState(data.state as unknown as RoleplayQuestState)
      })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, currentActivityIndex, currentMechanicId, roleplayQuestState])

  // ── Story: fetch participant list when empty (reconnect path) ─────────────────
  useEffect(() => {
    if (!storyState || waitingParticipants.length > 0) return
    const supabase = createClient()
    supabase
      .from('session_participants')
      .select('id, nickname')
      .eq('session_id', session.id)
      .eq('is_host', false)
      .order('joined_at', { ascending: true })
      .then(({ data }) => {
        if (data) setWaitingParticipants(data.map(p => ({ ...p, online: false })))
      })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storyState])

  // ── On mount: reconnect if already joined ────────────────────────────────────
  useEffect(() => {
    const stored = (() => {
      try { return JSON.parse(localStorage.getItem(`participant_${session.id}`) ?? 'null') } catch { return null }
    })()
    if (!stored?.id) return

    const supabase = createClient()

    if (session.status === 'active') {
      setParticipantId(stored.id)
      participantIdRef.current = stored.id
      setNickname(stored.nickname ?? '')

      if (currentMechanicId === 'speed_match') {
        Promise.resolve(
          supabase
            .from('participant_progress')
            .select('score, state')
            .eq('session_id', session.id)
            .eq('participant_id', stored.id)
            .eq('activity_index', session.currentActivityIndex)
            .maybeSingle()
        )
          .then(({ data }) => {
            if (data) {
              const st = data.state as { matched?: number; total?: number; wrongAttempts?: number } | null
              const result: SwipeBattleResult = {
                totalCards: st?.total ?? 0,
                correct: st?.matched ?? 0,
                incorrect: st?.wrongAttempts ?? 0,
                score: data.score,
                swipes: [],
              }
              setLastActivityResult(result)
              setLastActivityMechanicId('speed_match')
              if (isLesson) {
                setTotalScore(data.score)
                setActivityScores([data.score])
                setPhase('activity_transition')
              } else {
                setPhase('finished')
              }
            } else {
              setPhase('playing')
            }
          })
          .catch(() => setPhase('playing'))
        return
      }

      setPhase('playing')
      return
    }

    supabase
      .from('session_participants')
      .select('id, nickname')
      .eq('id', stored.id)
      .single()
      .then(({ data }) => {
        if (!data) return
        setParticipantId(data.id)
        participantIdRef.current = data.id
        setNickname(data.nickname)

        supabase
          .from('session_participants')
          .select('id, nickname')
          .eq('session_id', session.id)
          .eq('is_host', false)
          .order('joined_at', { ascending: true })
          .then(({ data: list }) => {
            if (list) setWaitingParticipants(list.map(p => ({ ...p, online: false })))
          })

        setTimeout(() => {
          channelRef.current?.track({ role: 'player', nickname: data.nickname, participantId: data.id })
        }, 300)

        setPhase('waiting')
      })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ── Invited student (107): join at once under their own name ─────────────────
  // Only when this device hasn't joined yet (the reconnect above handles that).
  // Waits a moment so the realtime channel below is subscribed before the
  // join announces itself; a taken name falls back to the name form.
  const autoJoinTried = useRef(false)
  useEffect(() => {
    if (!joinAs?.auto || autoJoinTried.current) return
    const stored = (() => {
      try { return JSON.parse(localStorage.getItem(`participant_${session.id}`) ?? 'null') } catch { return null }
    })()
    if (stored?.id) return
    const t = window.setTimeout(() => {
      if (autoJoinTried.current) return
      autoJoinTried.current = true
      void joinWithName(joinAs.name)
    }, 700)
    return () => window.clearTimeout(t)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ── Realtime channel ─────────────────────────────────────────────────────────
  useEffect(() => {
    const supabase = createClient()
    const channel = supabase.channel(`session:${session.id}`)
    channelRef.current = channel

    channel
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState<{ role: string; participantId?: string }>()
        const ids = new Set(
          Object.values(state)
            .flat()
            .filter(p => p.role === 'player' && p.participantId)
            .map(p => p.participantId!)
        )
        setOnlineParticipantIds(ids)
      })
      .on('presence', { event: 'join' }, ({ newPresences }) => {
        const players = (newPresences as unknown as Array<{ role: string; participantId?: string; nickname?: string }>)
          .filter(p => p.role === 'player')
        for (const p of players) {
          if (!p.participantId) continue
          setOnlineParticipantIds(prev => new Set([...prev, p.participantId!]))
          setWaitingParticipants(prev => {
            if (prev.some(x => x.id === p.participantId)) return prev
            return [...prev, { id: p.participantId!, nickname: p.nickname ?? 'Student', online: true }]
          })
        }
      })
      .on('presence', { event: 'leave' }, ({ leftPresences }) => {
        const players = (leftPresences as unknown as Array<{ role: string; participantId?: string }>)
          .filter(p => p.role === 'player')
        const leftIds = new Set(players.map(p => p.participantId).filter(Boolean) as string[])
        setOnlineParticipantIds(prev => new Set([...prev].filter(id => !leftIds.has(id))))
      })
      .on('broadcast', { event: 'game_started' }, ({ payload }) => {
        const p = payload as { activityIndex?: number; storyState?: StoryBuilderState; talkTimeState?: TalkTimeState; contentBlockState?: ContentBlockState; voteState?: VoteState; wordBankSharedState?: WordBankSharedState; sortingSharedState?: SortingSharedState; sequenceSharedState?: SequenceSharedState; wordChoiceSharedState?: WordChoiceSharedState; ctmSharedState?: CorrectTheMistakeSharedState; ctmIndividualState?: CorrectTheMistakeIndividualState; debateRouletteState?: DebateRouletteState; hiddenRoleState?: HiddenRoleState; missionBriefingState?: MissionBriefingState; dramaEventState?: DramaEventState; speedDebateState?: SpeedDebateState; roleplayQuestState?: RoleplayQuestState; speakingChallengeState?: SpeakingChallengeState; tabooState?: TabooState; elevatorPitchState?: ElevatorPitchState; jigsawReadingState?: JigsawReadingState; predictVerifyState?: PredictVerifyState; caseStudyState?: CaseStudyState; instructions?: string | null; rightLabel?: string | null; leftLabel?: string | null }
        if (p.activityIndex !== undefined) {
          if (p.activityIndex !== currentActivityIndexRef.current) playCue()
          setCurrentActivityIndex(p.activityIndex)
          currentActivityIndexRef.current = p.activityIndex
        }
        setStoryState(p.storyState ?? null)
        setTalkTimeState(p.talkTimeState ?? null)
        setContentBlockState(p.contentBlockState ?? null)
        setVoteState(p.voteState ?? null)
        setWordBankSharedState(p.wordBankSharedState ?? null)
        setSortingSharedState(p.sortingSharedState ?? null)
        setSequenceSharedState(p.sequenceSharedState ?? null)
        setWordChoiceSharedState(p.wordChoiceSharedState ?? null)
        setCtmSharedState(p.ctmSharedState ?? null)
        setCtmIndividualState(p.ctmIndividualState ?? null)
        setDebateRouletteState(p.debateRouletteState ?? null)
        setHiddenRoleState(p.hiddenRoleState ?? null)
        setMissionBriefingState(p.missionBriefingState ?? null)
        setDramaEventState(p.dramaEventState ?? null)
        setSpeedDebateState(p.speedDebateState ?? null)
        setRoleplayQuestState(p.roleplayQuestState ?? null)
        setSpeakingChallengeState(p.speakingChallengeState ?? null)
        setTabooState(p.tabooState ?? null)
        setElevatorPitchState(p.elevatorPitchState ?? null)
        setJigsawReadingState(p.jigsawReadingState ?? null)
        setPredictVerifyState(p.predictVerifyState ?? null)
        setCaseStudyState(p.caseStudyState ?? null)
        setCurrentInstructions(p.instructions ?? null)
        setCurrentRightLabel(p.rightLabel ?? null)
        setCurrentLeftLabel(p.leftLabel ?? null)
        setPhase('playing')
      })
      .on('broadcast', { event: 'story_state_update' }, ({ payload }) => {
        const p = payload as { state: StoryBuilderState; participantId: string }
        if (p.state && p.participantId !== participantIdRef.current) {
          setStoryState(p.state)
        }
      })
      .on('broadcast', { event: 'talk_time_state_update' }, ({ payload }) => {
        const p = payload as { state: TalkTimeState }
        if (p.state) setTalkTimeState(p.state)
      })
      .on('broadcast', { event: 'vote_state_update' }, ({ payload }) => {
        const p = payload as { state: VoteState }
        if (p.state) setVoteState(p.state)
      })
      .on('broadcast', { event: 'typing_indicator' }, ({ payload }) => {
        const p = payload as { participantId: string; name: string; isTyping: boolean }
        if (p.participantId === participantIdRef.current) return
        setTypingUser(p.isTyping ? { participantId: p.participantId, name: p.name } : null)
      })
      .on('broadcast', { event: 'activity_advance' }, ({ payload }) => {
        const p = payload as { nextIndex: number; storyState?: StoryBuilderState; talkTimeState?: TalkTimeState; contentBlockState?: ContentBlockState; voteState?: VoteState; wordBankSharedState?: WordBankSharedState; sortingSharedState?: SortingSharedState; sequenceSharedState?: SequenceSharedState; wordChoiceSharedState?: WordChoiceSharedState; ctmSharedState?: CorrectTheMistakeSharedState; ctmIndividualState?: CorrectTheMistakeIndividualState; debateRouletteState?: DebateRouletteState; hiddenRoleState?: HiddenRoleState; missionBriefingState?: MissionBriefingState; dramaEventState?: DramaEventState; speedDebateState?: SpeedDebateState; roleplayQuestState?: RoleplayQuestState; speakingChallengeState?: SpeakingChallengeState; tabooState?: TabooState; elevatorPitchState?: ElevatorPitchState; jigsawReadingState?: JigsawReadingState; predictVerifyState?: PredictVerifyState; caseStudyState?: CaseStudyState; instructions?: string | null; rightLabel?: string | null; leftLabel?: string | null }
        if (p.nextIndex !== currentActivityIndexRef.current) playCue()
        setCurrentActivityIndex(p.nextIndex)
        currentActivityIndexRef.current = p.nextIndex
        setStoryState(p.storyState ?? null)
        setTalkTimeState(p.talkTimeState ?? null)
        setContentBlockState(p.contentBlockState ?? null)
        setVoteState(p.voteState ?? null)
        setWordBankSharedState(p.wordBankSharedState ?? null)
        setSortingSharedState(p.sortingSharedState ?? null)
        setSequenceSharedState(p.sequenceSharedState ?? null)
        setWordChoiceSharedState(p.wordChoiceSharedState ?? null)
        setCtmSharedState(p.ctmSharedState ?? null)
        setCtmIndividualState(p.ctmIndividualState ?? null)
        setDebateRouletteState(p.debateRouletteState ?? null)
        setHiddenRoleState(p.hiddenRoleState ?? null)
        setMissionBriefingState(p.missionBriefingState ?? null)
        setDramaEventState(p.dramaEventState ?? null)
        setSpeedDebateState(p.speedDebateState ?? null)
        setRoleplayQuestState(p.roleplayQuestState ?? null)
        setSpeakingChallengeState(p.speakingChallengeState ?? null)
        setTabooState(p.tabooState ?? null)
        setElevatorPitchState(p.elevatorPitchState ?? null)
        setJigsawReadingState(p.jigsawReadingState ?? null)
        setPredictVerifyState(p.predictVerifyState ?? null)
        setCaseStudyState(p.caseStudyState ?? null)
        setCurrentInstructions(p.instructions ?? null)
        setCurrentRightLabel(p.rightLabel ?? null)
        setCurrentLeftLabel(p.leftLabel ?? null)
        setPhase('playing')
      })
      .on('broadcast', { event: 'word_bank_state_update' }, ({ payload }) => {
        const p = payload as { state: WordBankSharedState }
        if (p.state) setWordBankSharedState(p.state)
      })
      .on('broadcast', { event: 'sorting_state_update' }, ({ payload }) => {
        const p = payload as { state: SortingSharedState }
        if (p.state) setSortingSharedState(p.state)
      })
      .on('broadcast', { event: 'sequence_state_update' }, ({ payload }) => {
        const p = payload as { state: SequenceSharedState }
        if (p.state) setSequenceSharedState(p.state)
      })
      .on('broadcast', { event: 'word_choice_state_update' }, ({ payload }) => {
        const p = payload as { state: WordChoiceSharedState }
        if (p.state) setWordChoiceSharedState(p.state)
      })
      .on('broadcast', { event: 'ctm_state_update' }, ({ payload }) => {
        const p = payload as { state: CorrectTheMistakeSharedState }
        if (p.state) setCtmSharedState(p.state)
      })
      .on('broadcast', { event: 'ctm_individual_state_update' }, ({ payload }) => {
        const p = payload as { state: CorrectTheMistakeIndividualState }
        if (p.state) setCtmIndividualState(p.state)
      })
      .on('broadcast', { event: 'debate_roulette_state_update' }, ({ payload }) => {
        const p = payload as { state: DebateRouletteState }
        if (p.state) setDebateRouletteState(p.state)
      })
      .on('broadcast', { event: 'vocabulary' }, ({ payload }) => {
        const p = payload as { entries: VocabEntry[] | null }
        const list = Array.isArray(p.entries) && p.entries.length > 0 ? p.entries : null
        // A cue only when the words newly appear (they are resent to late joiners).
        if (list && !vocabShownRef.current) playCue()
        vocabShownRef.current = !!list
        setVocab(list)
        setVocabOpen(!!list)
        if (list && joinAs) {
          myWordsAmong(list.map(e => e.word)).then(have => setSavedWords(new Set(have))).catch(() => {})
        }
      })
      .on('broadcast', { event: 'content_block_state_update' }, ({ payload }) => {
        const p = payload as { state: ContentBlockState }
        if (p.state) setContentBlockState(p.state)
      })
      .on('broadcast', { event: 'hidden_role_state_update' }, ({ payload }) => {
        const p = payload as { state: HiddenRoleState }
        if (p.state) setHiddenRoleState(p.state)
      })
      .on('broadcast', { event: 'mission_briefing_state_update' }, ({ payload }) => {
        const p = payload as { state: MissionBriefingState }
        if (p.state) setMissionBriefingState(p.state)
      })
      .on('broadcast', { event: 'drama_event_state_update' }, ({ payload }) => {
        const p = payload as { state: DramaEventState }
        if (p.state) setDramaEventState(p.state)
      })
      .on('broadcast', { event: 'taboo_state_update' }, ({ payload }) => {
        const p = payload as { state: TabooState }
        if (p.state) setTabooState(p.state)
      })
      .on('broadcast', { event: 'elevator_pitch_state_update' }, ({ payload }) => {
        const p = payload as { state: ElevatorPitchState }
        if (p.state) setElevatorPitchState(p.state)
      })
      .on('broadcast', { event: 'jigsaw_reading_state_update' }, ({ payload }) => {
        const p = payload as { state: JigsawReadingState }
        if (p.state) setJigsawReadingState(p.state)
      })
      .on('broadcast', { event: 'case_study_state_update' }, ({ payload }) => {
        const p = payload as { state?: unknown }
        if (isCaseState(p.state)) setCaseStudyState(p.state)
      })
      .on('broadcast', { event: 'predict_verify_state_update' }, ({ payload }) => {
        const p = payload as { state: PredictVerifyState }
        if (p.state) setPredictVerifyState(p.state)
      })
      .on('broadcast', { event: 'drama_event_ended' }, ({ payload }) => {
        const p = payload as { state: DramaEventState }
        if (p.state) setDramaEventState(p.state)
      })
      .on('broadcast', { event: 'speed_debate_state_update' }, ({ payload }) => {
        const p = payload as { state: SpeedDebateState }
        if (p.state) setSpeedDebateState(p.state)
      })
      .on('broadcast', { event: 'roleplay_quest_state_update' }, ({ payload }) => {
        const p = payload as { state: RoleplayQuestState }
        if (p.state) setRoleplayQuestState(p.state)
      })
      .on('broadcast', { event: 'speaking_challenge_state_update' }, ({ payload }) => {
        const p = payload as { state: SpeakingChallengeState }
        if (p.state) setSpeakingChallengeState(p.state)
      })
      .on('broadcast', { event: 'lesson_complete' }, async () => {
        setLessonComplete(true)
        setPhase('finished')
        const pid = participantIdRef.current
        const [individualResults, teamResults] = await Promise.all([
          pid ? getSessionResults(session.id, pid) : Promise.resolve([]),
          getTeamActivityResults(session.id),
        ])
        setCompletionData(individualResults)
        if (teamResults.length > 0) setTeamCompletionData(teamResults)
      })
      .on('broadcast', { event: 'game_ended' }, () => {
        setHostEnded(true)
        setPhase('finished')
      })
      .on('broadcast', { event: 'board_opened' }, () => {
        setBoardOpen(true)
      })
      .on('broadcast', { event: 'board_closed' }, () => {
        setBoardOpen(false)
      })
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.id])

  // ── Unified panel completion handler ─────────────────────────────────────────
  // Called by whichever mechanic panel finishes — updates lesson state and phase.
  const handlePanelComplete = useCallback((result: {
    score: number
    correct: number
    incorrect: number
    totalCards: number
    swipes?: Array<{ word: string; translation: string; correct: boolean; swipedRight: boolean }>
    rightLabel?: string
    leftLabel?: string
  }) => {
    setLastActivityResult({
      score: result.score,
      correct: result.correct,
      incorrect: result.incorrect,
      totalCards: result.totalCards,
      swipes: result.swipes ?? [],
      rightLabel: result.rightLabel,
      leftLabel: result.leftLabel,
    })
    setLastActivityMechanicId(lesson?.activities[currentActivityIndexRef.current]?.mechanic_id ?? null)
    const answered = result.correct + result.incorrect
    playFinish(result.totalCards > 0 && answered > 0 ? result.correct / Math.max(result.totalCards, answered) : null)
    if (isLesson) {
      setTotalScore(prev => prev + result.score)
      setActivityScores(prev => [...prev, result.score])
      setPhase('activity_transition')
    } else {
      setPhase('finished')
    }
  }, [isLesson])

  // ── Join handler ─────────────────────────────────────────────────────────────
  async function handleJoin(e: React.FormEvent) {
    e.preventDefault()
    await joinWithName(nickname.trim())
  }

  async function joinWithName(name: string) {
    if (!name) { setNicknameError('Please enter your name'); return }
    if (name.length > 30) { setNicknameError('Name must be 30 characters or less'); return }

    setIsJoining(true)
    setNicknameError('')

    const supabase = createClient()

    const stored = (() => {
      try { return JSON.parse(localStorage.getItem(`participant_${session.id}`) ?? 'null') } catch { return null }
    })()

    if (stored?.id && stored?.nickname === name) {
      const { data: existingRow } = await supabase
        .from('session_participants')
        .select('id')
        .eq('id', stored.id)
        .single()

      if (existingRow) {
        setParticipantId(stored.id)
        participantIdRef.current = stored.id
        await channelRef.current?.track({ role: 'player', nickname: name, participantId: stored.id })

        const { data: list } = await supabase
          .from('session_participants')
          .select('id, nickname')
          .eq('session_id', session.id)
          .eq('is_host', false)
          .order('joined_at', { ascending: true })

        setWaitingParticipants(list?.map(p => ({ ...p, online: false })) ?? [])
        setPhase('waiting')
        setIsJoining(false)
        return
      }
    }

    const { data: currentSession } = await supabase
      .from('sessions')
      .select('status')
      .eq('id', session.id)
      .single()

    if (!currentSession) {
      setNicknameError('This session has already ended.')
      setIsJoining(false)
      return
    }

    if (currentSession.status === 'finished') {
      trackStudentJoinFailed(session.id, 'ended').catch(() => {})
      setNicknameError('This session has already ended.')
      setIsJoining(false)
      return
    }

    const { data: existing } = await supabase
      .from('session_participants')
      .select('id')
      .eq('session_id', session.id)
      .eq('is_host', false)

    if (existing && existing.length >= MAX_PARTICIPANTS) {
      trackStudentJoinFailed(session.id, 'full').catch(() => {})
      setNicknameError(`Session is full (max ${MAX_PARTICIPANTS} students).`)
      setIsJoining(false)
      return
    }

    const { data: participant, error } = await supabase
      .from('session_participants')
      .insert({ session_id: session.id, nickname: name, is_host: false })
      .select('id')
      .single()

    if (error || !participant) {
      trackStudentJoinFailed(session.id, error?.code === '23505' ? 'name_taken' : 'insert_failed').catch(() => {})
      if (error?.code === '23505') {
        setNicknameError('That name is taken. Please choose another.')
      } else {
        setNicknameError('Failed to join. Please try again.')
      }
      setIsJoining(false)
      return
    }

    setParticipantId(participant.id)
    participantIdRef.current = participant.id
    // Funnel: student_joined + (first one) session_with_students — IDs only.
    trackStudentJoined(session.id, participant.id).catch(() => {})

    await channelRef.current?.track({ role: 'player', nickname: name, participantId: participant.id })

    const { data: list } = await supabase
      .from('session_participants')
      .select('id, nickname')
      .eq('session_id', session.id)
      .eq('is_host', false)
      .order('joined_at', { ascending: true })

    setWaitingParticipants(list?.map(p => ({ ...p, online: false })) ?? [])
    // Late join: session already running — skip waiting room and play immediately.
    setPhase(currentSession.status === 'active' ? 'playing' : 'waiting')
    setIsJoining(false)

    try {
      localStorage.setItem(`participant_${session.id}`, JSON.stringify({ id: participant.id, nickname: name }))
    } catch { /* ignore */ }
  }

  // ── Derived for render ───────────────────────────────────────────────────────
  // Always show every activity in the lesson, even ones with no DB row yet
  // (0 pts) — falls back to the locally-tracked scores only if the DB read
  // itself never came back (completionData still null).
  const completionEntries = isLesson && completionData
    ? lesson.activities.map((_, i) => completionData.find(d => d.activityIndex === i) ?? {
        activityIndex: i, score: 0, correct: 0, incorrect: 0, totalCards: 0,
      })
    : activityScores.map((s, i) => ({
        activityIndex: i, score: s, correct: 0, incorrect: 0, totalCards: 0,
      }))
  // Only activities with right / wrong answers, shown as «N of M» (owner,
  // 2026-12-25: points meant nothing to students). Reading, the board and
  // speaking activities are left out; no such activity → no block.
  const answerEntries = completionEntries.filter(e => e.totalCards > 0 || e.correct + e.incorrect > 0)
  const answersCorrect = answerEntries.reduce((n, e) => n + e.correct, 0)
  const answersTotal = answerEntries.reduce((n, e) => n + Math.max(e.totalCards, e.correct + e.incorrect), 0)
  const completionTotal = answersTotal ? Math.round((answersCorrect / answersTotal) * 100) : 0

  const displayParticipants: Array<WaitingParticipant & { isSelf: boolean }> =
    waitingParticipants.map((p, i) => ({
      ...p,
      online: onlineParticipantIds.has(p.id),
      isSelf: p.id === participantId,
      _index: i,
    }))

  const coverUrl = isLessonImageUrl(lesson?.coverImageUrl) ? lesson.coverImageUrl : null
  const sceneState =
    currentMechanicId === 'hidden_role' ? hiddenRoleState
    : currentMechanicId === 'mission_briefing' ? missionBriefingState
    : currentMechanicId === 'drama_event' ? dramaEventState
    : currentMechanicId === 'roleplay_quest' ? roleplayQuestState
    : null

  const lightNow = isLightNow(lessonTheme, phase === 'playing' ? (boardOpen ? 'lesson_board' : currentMechanicId) : null, currentActivity?.mode)

  // ── Render ───────────────────────────────────────────────────────────────────
  return (
    <main className={`play-brand min-h-screen pb-14 bg-slate-900 text-white flex flex-col${lightNow ? ' play-light' : ''}`}>

      {/* ── NICKNAME ─────────────────────────────────────────────────────────── */}
      {phase === 'nickname' && (
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="w-full max-w-sm space-y-6">
            <div className="text-center space-y-2">
              {coverUrl ? (
                <LessonCoverBanner src={coverUrl} sizes="384px" className="rounded-2xl text-left mb-4">
                  <h1 className="text-xl font-bold leading-snug line-clamp-4">{lesson?.title}</h1>
                </LessonCoverBanner>
              ) : (
                <>
                  <div className="text-violet-400">{isLesson ? <BookOpen className="w-10 h-10 inline" /> : <Target className="w-10 h-10 inline" />}</div>
                  <h1 className="text-2xl font-bold">
                    {isLesson ? lesson.title : 'Join session'}
                  </h1>
                </>
              )}
              {isLesson && (
                <p className="text-slate-400 text-sm">
                  {lesson.activities.length} {lesson.activities.length === 1 ? 'activity' : 'activities'}
                </p>
              )}
              <p className="text-slate-400">
                Code: <span className="font-mono text-violet-400 font-bold">{session.code}</span>
              </p>
            </div>

            {session.status === 'active' && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-sm">
                <Rocket className="w-4 h-4 shrink-0" />
                <span>Session in progress — you can still join!</span>
              </div>
            )}

            <form onSubmit={handleJoin} className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm text-slate-300">Your name</label>
                <input
                  type="text"
                  value={nickname}
                  onChange={e => setNickname(e.target.value)}
                  placeholder="e.g. Alex"
                  maxLength={30}
                  autoFocus
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-3
                    text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-500
                    focus:ring-2 focus:ring-violet-500/20 text-lg"
                />
                {nicknameError && (
                  <p className="text-red-400 text-sm">{nicknameError}</p>
                )}
              </div>

              <button
                type="submit"
                disabled={isJoining || !nickname.trim()}
                className="w-full bg-violet-600 hover:bg-violet-700 disabled:opacity-50
                  disabled:cursor-not-allowed text-white font-bold py-3 rounded-xl
                  text-base transition-colors"
              >
                {isJoining ? 'Joining...' : 'Join →'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ── WAITING ──────────────────────────────────────────────────────────── */}
      {phase === 'waiting' && (
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="w-full max-w-sm space-y-6">
            <div className="text-center space-y-2">
              {coverUrl ? (
                <LessonCoverBanner src={coverUrl} sizes="384px" className="rounded-2xl text-left mb-4">
                  <p className="text-lg font-bold leading-snug line-clamp-4">{lesson?.title}</p>
                </LessonCoverBanner>
              ) : (
                <div className="text-4xl">⏳</div>
              )}
              <h2 className="text-xl font-bold">Waiting for teacher to start...</h2>
              {isLesson && (
                <p className="text-slate-400 text-sm">
                  {lesson.activities.length} {lesson.activities.length === 1 ? 'activity' : 'activities'}
                  {' · '}{lesson.activities.reduce((n, a) => n + a.items.length, 0)} cards
                </p>
              )}
            </div>

            <div className="bg-slate-800/60 rounded-2xl border border-slate-700/50 p-4 space-y-3">
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide">
                In this room ({displayParticipants.length})
              </p>
              <div className="space-y-2">
                <AnimatePresence initial={false}>
                  {displayParticipants.map((p, i) => (
                    <motion.div
                      key={p.id}
                      initial={{ opacity: 0, x: -16 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 16 }}
                      transition={{ duration: 0.25, delay: i * 0.05 }}
                      className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition-colors ${
                        p.isSelf
                          ? 'bg-violet-600/20 border border-violet-500/40'
                          : 'bg-slate-700/40'
                      }`}
                    >
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center
                        font-bold text-sm text-white shrink-0 ${avatarBg(i)}`}>
                        {p.nickname[0].toUpperCase()}
                      </div>
                      <span className={`flex-1 font-semibold text-sm ${p.isSelf ? 'text-white' : 'text-slate-200'}`}>
                        {p.nickname}
                        {p.isSelf && <span className="ml-1.5 text-violet-300 text-xs font-normal">(you)</span>}
                      </span>
                      <span className={`w-2 h-2 rounded-full shrink-0 ${
                        p.online ? 'bg-emerald-400' : 'bg-slate-600'
                      }`} />
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            </div>

            <div className="flex justify-center gap-1.5">
              {[0, 1, 2].map(i => (
                <span
                  key={i}
                  className="w-2.5 h-2.5 rounded-full bg-violet-400 animate-bounce"
                  style={{ animationDelay: `${i * 0.2}s` }}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── PLAYING — dispatched to the active mechanic's panel ──────────────── */}
      {/* Hidden (not just covered) while the tutor's floating board is open —
          matches session-host-view.tsx unmounting its own mechanic panel, so
          nothing here is still ticking/interactive behind the board. */}
      {phase === 'playing' && !boardOpen && (
        <ErrorBoundary fallback="This activity encountered an error. Please wait for the tutor to continue.">
        <>
          {currentInstructions && (
            <div className="sticky top-0 z-10 bg-slate-800/95 backdrop-blur-sm border-b border-slate-700/60 px-4 py-2.5">
              <p className="text-sm text-slate-200 text-center max-w-xl mx-auto">
                <span className="font-semibold text-violet-400">Task: </span>
                {currentInstructions}
              </p>
            </div>
          )}
          {/* Scene image — above a simulation's panel, only while that panel shows the
              scenario (Drama Event: nothing until the tutor starts) */}
          {isSceneImageVisible(currentMechanicId, 'student', sceneState) && (
            <SceneImage src={currentActivity?.sceneImageUrl} className="px-4 pt-4" />
          )}
          {/* «Watch again» — the video this exercise is made from */}
          <WatchAgain key={currentActivityIndex} url={currentActivity?.videoUrl} className="px-4 pt-3" />
          {/* Story Builder */}
          {currentMechanicId === 'story_builder' && participantId && (
            storyState
              ? (
                <StoryBuilderPlayerPanel
                  sessionId={session.id}
                  activityIndex={currentActivityIndex}
                  participantId={participantId}
                  nickname={nickname}
                  storyState={storyState}
                  participants={waitingParticipants}
                  channelRef={channelRef}
                  onStateUpdate={setStoryState}
                  typingUser={typingUser}
                />
              )
              : (
                <div className="flex-1 flex items-center justify-center p-6">
                  <div className="text-center space-y-3">
                    <div className="text-slate-400 animate-pulse"><BookText className="w-8 h-8 inline" /></div>
                    <p className="text-slate-400">Loading story...</p>
                  </div>
                </div>
              )
          )}

          {/* Speed Match */}
          {currentMechanicId === 'speed_match' && participantId && (
            <SpeedMatchPlayerPanel
              sessionId={session.id}
              activityIndex={currentActivityIndex}
              participantId={participantId}
              nickname={nickname}
              isLesson={isLesson}
              hostEnded={hostEnded}
              items={currentItems.map(i => ({
                id: i.id,
                front: i.front || i.word,
                back: i.back || i.translation,
              }))}
              channelRef={channelRef}
              onFinish={(score, stats) => handlePanelComplete({
                score,
                correct: stats.matched,
                incorrect: stats.wrongAttempts,
                totalCards: stats.total,
              })}
            />
          )}

          {/* Content Block */}
          {currentMechanicId === 'content_block' && participantId && (
            contentBlockState
              ? (
                <ContentBlockPlayerPanel
                  participantId={participantId}
                  state={contentBlockState}
                  onGotIt={() => {
                    channelRef.current?.send({
                      type: 'broadcast',
                      event: 'content_block_viewed',
                      payload: { participantId },
                    })
                  }}
                  channelRef={channelRef}
                />
              )
              : (
                <div className="flex-1 flex items-center justify-center p-6">
                  <div className="text-center space-y-3">
                    <div className="text-slate-400 animate-pulse"><BookOpen className="w-8 h-8 inline" /></div>
                    <p className="text-slate-400">Loading content...</p>
                  </div>
                </div>
              )
          )}

          {/* Talk Time */}
          {currentMechanicId === 'talk_time' && participantId && (
            talkTimeState
              ? (
                <TalkTimePlayerPanel
                  participantId={participantId}
                  nickname={nickname}
                  state={talkTimeState}
                  participants={waitingParticipants}
                  instructions={currentInstructions}
                />
              )
              : (
                <div className="flex-1 flex items-center justify-center p-6">
                  <div className="text-center space-y-3">
                    <div className="text-slate-400 animate-pulse"><BookOpen className="w-8 h-8 inline" /></div>
                    <p className="text-slate-400">Loading Talk Time...</p>
                  </div>
                </div>
              )
          )}

          {/* True or False — individual mode */}
          {currentMechanicId === 'true_false' && currentActivity?.mode !== 'vote' && participantId && (
            <TrueFalsePlayerPanel
              sessionId={session.id}
              activityIndex={currentActivityIndex}
              participantId={participantId}
              nickname={nickname}
              items={currentItems.map(i => ({
                id: i.id,
                statement: i.statement ?? '',
                isTrue: i.isTrue ?? true,
              }))}
              channelRef={channelRef}
              isLesson={isLesson}
              hostEnded={hostEnded}
              accumulatedScore={totalScore}
              totalActivities={isLesson ? lesson.activities.length : 1}
              onComplete={handlePanelComplete}
            />
          )}

          {/* True or False — vote mode */}
          {currentMechanicId === 'true_false' && currentActivity?.mode === 'vote' && participantId && (
            voteState
              ? (
                <TrueFalseVotePlayerPanel
                  participantId={participantId}
                  voteState={voteState}
                  items={currentItems.map(i => ({ statement: i.statement ?? '', isTrue: i.isTrue ?? true }))}
                  participants={waitingParticipants}
                  channelRef={channelRef}
                />
              )
              : (
                <div className="flex-1 flex items-center justify-center p-6">
                  <p className="text-slate-400 animate-pulse">Loading vote...</p>
                </div>
              )
          )}

          {/* Multiple Choice — individual mode */}
          {currentMechanicId === 'multiple_choice' && currentActivity?.mode !== 'vote' && participantId && (
            <MultipleChoicePlayerPanel
              sessionId={session.id}
              activityIndex={currentActivityIndex}
              participantId={participantId}
              nickname={nickname}
              items={currentItems.map(i => ({
                id: i.id,
                question: i.question ?? '',
                options: i.options ?? [],
                correctIndex: i.correctIndex ?? 0,
              }))}
              channelRef={channelRef}
              isLesson={isLesson}
              hostEnded={hostEnded}
              accumulatedScore={totalScore}
              totalActivities={isLesson ? lesson.activities.length : 1}
              onComplete={handlePanelComplete}
            />
          )}

          {/* Fill the Gap */}
          {currentMechanicId === 'fill_the_gap' && participantId && (
            <FillTheGapPlayerPanel
              sessionId={session.id}
              activityIndex={currentActivityIndex}
              participantId={participantId}
              nickname={nickname}
              items={currentItems.map(i => ({
                id: i.id,
                sentence: i.sentence ?? '',
                blanks: i.blanks ?? [],
              }))}
              channelRef={channelRef}
              isLesson={isLesson}
              hostEnded={hostEnded}
              accumulatedScore={totalScore}
              totalActivities={isLesson ? lesson.activities.length : 1}
              onComplete={handlePanelComplete}
            />
          )}

          {/* Sentence Builder */}
          {currentMechanicId === 'sentence_builder' && participantId && (
            <SentenceBuilderPlayerPanel
              sessionId={session.id}
              activityIndex={currentActivityIndex}
              participantId={participantId}
              nickname={nickname}
              channelRef={channelRef}
              isLesson={isLesson}
              hostEnded={hostEnded}
              accumulatedScore={totalScore}
              totalActivities={isLesson ? lesson.activities.length : 1}
              onComplete={handlePanelComplete}
              items={currentItems.map(i => ({ id: i.id, sentence: i.sentence ?? '', extras: i.extras ?? [], prompt: i.prompt }))}
            />
          )}

          {/* Odd One Out / Word Formation / Rephrase */}
          {currentMechanicId === 'odd_one_out' && participantId && (
            <OddOneOutPlayerPanel
              sessionId={session.id}
              activityIndex={currentActivityIndex}
              participantId={participantId}
              nickname={nickname}
              channelRef={channelRef}
              isLesson={isLesson}
              hostEnded={hostEnded}
              accumulatedScore={totalScore}
              totalActivities={isLesson ? lesson.activities.length : 1}
              onComplete={handlePanelComplete}
              items={currentItems.map(i => ({ id: i.id, options: i.options ?? [], correctIndex: i.correctIndex ?? 0, explanation: i.explanation }))}
            />
          )}
          {currentMechanicId === 'word_formation' && participantId && (
            <WordFormationPlayerPanel
              sessionId={session.id}
              activityIndex={currentActivityIndex}
              participantId={participantId}
              nickname={nickname}
              channelRef={channelRef}
              isLesson={isLesson}
              hostEnded={hostEnded}
              accumulatedScore={totalScore}
              totalActivities={isLesson ? lesson.activities.length : 1}
              onComplete={handlePanelComplete}
              items={currentItems.map(i => ({ id: i.id, sentence: i.sentence ?? '', answer: i.answer ?? '', base: i.base }))}
            />
          )}
          {currentMechanicId === 'rephrase' && participantId && (
            <RephrasePlayerPanel
              sessionId={session.id}
              activityIndex={currentActivityIndex}
              participantId={participantId}
              nickname={nickname}
              channelRef={channelRef}
              isLesson={isLesson}
              hostEnded={hostEnded}
              accumulatedScore={totalScore}
              totalActivities={isLesson ? lesson.activities.length : 1}
              onComplete={handlePanelComplete}
              items={currentItems.map(i => ({ id: i.id, sentence: i.sentence ?? '', answer: i.answer ?? '', original: i.original, keyword: i.keyword }))}
            />
          )}

          {/* Complete the Chat */}
          {currentMechanicId === 'dialogue_path' && participantId && (
            <DialoguePathPlayerPanel
              sessionId={session.id}
              activityIndex={currentActivityIndex}
              participantId={participantId}
              nickname={nickname}
              channelRef={channelRef}
              isLesson={isLesson}
              hostEnded={hostEnded}
              accumulatedScore={totalScore}
              totalActivities={isLesson ? lesson.activities.length : 1}
              onComplete={handlePanelComplete}
              items={currentItems.filter(i => i.dialogue).map(i => ({ id: i.id, dialogue: i.dialogue! }))}
            />
          )}

          {currentMechanicId === 'complete_chat' && participantId && (
            <CompleteChatPlayerPanel
              sessionId={session.id}
              activityIndex={currentActivityIndex}
              participantId={participantId}
              nickname={nickname}
              channelRef={channelRef}
              isLesson={isLesson}
              hostEnded={hostEnded}
              accumulatedScore={totalScore}
              totalActivities={isLesson ? lesson.activities.length : 1}
              onComplete={handlePanelComplete}
              items={currentItems.map(i => ({ id: i.id, chat: i.chat ?? [], options: i.options, correctIndex: i.correctIndex, answer: i.answer }))}
            />
          )}

          {/* Label It */}
          {currentMechanicId === 'label_it' && participantId && (
            <LabelItPlayerPanel
              sessionId={session.id}
              activityIndex={currentActivityIndex}
              participantId={participantId}
              nickname={nickname}
              channelRef={channelRef}
              isLesson={isLesson}
              hostEnded={hostEnded}
              accumulatedScore={totalScore}
              totalActivities={isLesson ? lesson.activities.length : 1}
              onComplete={handlePanelComplete}
              items={currentItems.filter(i => i.label_point).map(i => ({ id: i.id, text: i.text ?? '', ...i.label_point!, image_url: i.image_url, extras: i.extras }))}
            />
          )}

          {/* Translate It */}
          {currentMechanicId === 'translate_it' && participantId && (
            <TranslateItPlayerPanel
              sessionId={session.id}
              activityIndex={currentActivityIndex}
              participantId={participantId}
              nickname={nickname}
              channelRef={channelRef}
              isLesson={isLesson}
              hostEnded={hostEnded}
              accumulatedScore={totalScore}
              totalActivities={isLesson ? lesson.activities.length : 1}
              onComplete={handlePanelComplete}
              items={currentItems.map(i => ({ id: i.id, source: i.source ?? '', text: i.text ?? '', tiles: i.tiles, extras: i.extras ?? [] }))}
            />
          )}

          {/* Listen & Type */}
          {currentMechanicId === 'listen_type' && participantId && (
            <ListenTypePlayerPanel
              sessionId={session.id}
              activityIndex={currentActivityIndex}
              participantId={participantId}
              nickname={nickname}
              channelRef={channelRef}
              isLesson={isLesson}
              hostEnded={hostEnded}
              accumulatedScore={totalScore}
              totalActivities={isLesson ? lesson.activities.length : 1}
              onComplete={handlePanelComplete}
              items={currentItems.map(i => ({ id: i.id, text: i.text ?? '', audio_url: i.audio_url, tiles: i.tiles, extras: i.extras ?? [] }))}
            />
          )}

          {/* Listening Quiz */}
          {(currentMechanicId === 'listen_quiz' || currentMechanicId === 'listen_choose') && participantId && (
            <ListenQuizPlayerPanel
              sessionId={session.id}
              activityIndex={currentActivityIndex}
              participantId={participantId}
              nickname={nickname}
              channelRef={channelRef}
              isLesson={isLesson}
              hostEnded={hostEnded}
              accumulatedScore={totalScore}
              totalActivities={isLesson ? lesson.activities.length : 1}
              onComplete={handlePanelComplete}
              items={currentItems.map(i => ({ id: i.id, question: i.question ?? '', options: i.options ?? [], correctIndex: i.correctIndex ?? 0, audio_url: i.audio_url, image_url: i.image_url, clip_start: currentMechanicId === 'listen_choose' || i.clip_start }))}
            />
          )}

          {/* Listen & Match */}
          {currentMechanicId === 'listen_match' && participantId && (
            <ListenMatchPlayerPanel
              sessionId={session.id}
              activityIndex={currentActivityIndex}
              participantId={participantId}
              nickname={nickname}
              channelRef={channelRef}
              isLesson={isLesson}
              hostEnded={hostEnded}
              accumulatedScore={totalScore}
              totalActivities={isLesson ? lesson.activities.length : 1}
              onComplete={handlePanelComplete}
              items={currentItems.map(i => ({ id: i.id, target: matchTarget(i), audio_url: i.audio_url }))}
            />
          )}

          {/* Find the Mistake */}
          {currentMechanicId === 'find_the_mistake' && participantId && (
            <FindTheMistakePlayerPanel
              sessionId={session.id}
              activityIndex={currentActivityIndex}
              participantId={participantId}
              nickname={nickname}
              channelRef={channelRef}
              isLesson={isLesson}
              hostEnded={hostEnded}
              accumulatedScore={totalScore}
              totalActivities={isLesson ? lesson.activities.length : 1}
              onComplete={handlePanelComplete}
              items={currentItems.map(i => ({ id: i.id, incorrect: i.incorrect ?? '', correct: i.correct ?? '' }))}
            />
          )}

          {/* Word Choice — individual mode */}
          {currentMechanicId === 'word_choice' && currentActivity?.mode !== 'shared' && participantId && (
            <WordChoicePlayerPanel
              sessionId={session.id}
              activityIndex={currentActivityIndex}
              participantId={participantId}
              nickname={nickname}
              items={currentItems.map(i => ({
                id: i.id,
                sentence: i.sentence ?? '',
                blanks: (i.blanks ?? []).map((b: { options?: string[]; correctIndex?: number }) => ({
                  options: (b.options ?? []) as string[],
                  correctIndex: (b.correctIndex ?? 0) as number,
                })),
              }))}
              channelRef={channelRef}
              isLesson={isLesson}
              hostEnded={hostEnded}
              accumulatedScore={totalScore}
              totalActivities={isLesson ? lesson.activities.length : 1}
              onComplete={handlePanelComplete}
            />
          )}

          {/* Word Choice — shared mode */}
          {currentMechanicId === 'word_choice' && currentActivity?.mode === 'shared' && participantId && (
            wordChoiceSharedState
              ? (
                <WordChoiceSharedPlayerPanel
                  sessionId={session.id}
                  activityIndex={currentActivityIndex}
                  participantId={participantId}
                  items={currentItems.map(i => ({
                    id: i.id,
                    sentence: i.sentence ?? '',
                    blanks: (i.blanks ?? []).map((b: { options?: string[]; correctIndex?: number }) => ({
                      options: (b.options ?? []) as string[],
                      correctIndex: (b.correctIndex ?? 0) as number,
                    })),
                  }))}
                  channelRef={channelRef}
                  sharedState={wordChoiceSharedState}
                />
              )
              : <div className="flex-1 flex items-center justify-center"><div className="w-8 h-8 border-2 border-sky-500 border-t-transparent rounded-full animate-spin" /></div>
          )}

          {/* Word Bank — individual mode */}
          {currentMechanicId === 'word_bank' && currentActivity?.mode !== 'shared' && participantId && (
            <WordBankPlayerPanel
              sessionId={session.id}
              activityIndex={currentActivityIndex}
              participantId={participantId}
              nickname={nickname}
              items={currentItems.map(i => ({
                id: i.id,
                text: i.text ?? '',
                blanks: (i.blanks ?? []).map(b => ({ answer: b.answer })),
                wordBank: i.wordBank ?? [],
              }))}
              channelRef={channelRef}
              isLesson={isLesson}
              hostEnded={hostEnded}
              accumulatedScore={totalScore}
              totalActivities={isLesson ? lesson.activities.length : 1}
              onComplete={handlePanelComplete}
            />
          )}

          {/* Word Bank — shared mode */}
          {currentMechanicId === 'word_bank' && currentActivity?.mode === 'shared' && participantId && (
            wordBankSharedState
              ? (
                <WordBankSharedPlayerPanel
                  sessionId={session.id}
                  activityIndex={currentActivityIndex}
                  participantId={participantId}
                  items={currentItems.map(i => ({
                    id: i.id,
                    text: i.text ?? '',
                    blanks: (i.blanks ?? []).map(b => ({ answer: b.answer })),
                    wordBank: i.wordBank ?? [],
                  }))}
                  channelRef={channelRef}
                  sharedState={wordBankSharedState}
                />
              )
              : (
                <div className="flex-1 flex items-center justify-center p-6">
                  <p className="text-slate-400 animate-pulse">Loading shared board...</p>
                </div>
              )
          )}

          {/* Sorting — individual mode */}
          {currentMechanicId === 'sorting' && currentActivity?.mode !== 'shared' && participantId && (
            <SortingPlayerPanel
              sessionId={session.id}
              activityIndex={currentActivityIndex}
              participantId={participantId}
              nickname={nickname}
              categories={currentItems.map(i => ({ id: i.id, name: i.name ?? '' }))}
              blocks={currentItems.flatMap(i => (i.blocks ?? []).map((text, idx) => ({ id: `${i.id}-${idx}`, text, categoryId: i.id })))}
              channelRef={channelRef}
              isLesson={isLesson}
              hostEnded={hostEnded}
              accumulatedScore={totalScore}
              totalActivities={isLesson ? lesson.activities.length : 1}
              onComplete={handlePanelComplete}
            />
          )}

          {/* Sorting — shared mode */}
          {currentMechanicId === 'sorting' && currentActivity?.mode === 'shared' && participantId && (
            sortingSharedState
              ? (
                <SortingSharedPlayerPanel
                  sessionId={session.id}
                  activityIndex={currentActivityIndex}
                  participantId={participantId}
                  categories={currentItems.map(i => ({ id: i.id, name: i.name ?? '' }))}
                  blocks={currentItems.flatMap(i => (i.blocks ?? []).map((text, idx) => ({ id: `${i.id}-${idx}`, text, categoryId: i.id })))}
                  channelRef={channelRef}
                  sharedState={sortingSharedState}
                />
              )
              : (
                <div className="flex-1 flex items-center justify-center p-6">
                  <p className="text-slate-400 animate-pulse">Loading shared board...</p>
                </div>
              )
          )}

          {/* Sequence — individual mode */}
          {currentMechanicId === 'sequence' && currentActivity?.mode !== 'shared' && participantId && (
            <SequencePlayerPanel
              sessionId={session.id}
              activityIndex={currentActivityIndex}
              participantId={participantId}
              nickname={nickname}
              items={currentItems.map(i => ({ id: i.id, text: i.text ?? '' }))}
              channelRef={channelRef}
              isLesson={isLesson}
              hostEnded={hostEnded}
              accumulatedScore={totalScore}
              totalActivities={isLesson ? lesson.activities.length : 1}
              onComplete={handlePanelComplete}
            />
          )}

          {/* Sequence — shared mode */}
          {currentMechanicId === 'sequence' && currentActivity?.mode === 'shared' && participantId && (
            sequenceSharedState
              ? (
                <SequenceSharedPlayerPanel
                  sessionId={session.id}
                  activityIndex={currentActivityIndex}
                  participantId={participantId}
                  items={currentItems.map(i => ({ id: i.id, text: i.text ?? '' }))}
                  channelRef={channelRef}
                  sharedState={sequenceSharedState}
                />
              )
              : (
                <div className="flex-1 flex items-center justify-center p-6">
                  <p className="text-slate-400 animate-pulse">Loading shared board...</p>
                </div>
              )
          )}

          {/* Word Cards — individual mode */}
          {currentMechanicId === 'word_cards' && participantId && (
            <WordCardsPlayerPanel
              sessionId={session.id}
              activityIndex={currentActivityIndex}
              participantId={participantId}
              nickname={nickname}
              items={currentItems.map(i => ({ id: i.id, front: i.front ?? i.word ?? '', back: i.back ?? i.translation ?? '' }))}
              channelRef={channelRef}
              isLesson={isLesson}
              hostEnded={hostEnded}
              accumulatedScore={totalScore}
              totalActivities={isLesson ? lesson.activities.length : 1}
              onComplete={handlePanelComplete}
            />
          )}

          {/* Use the Word — individual, answered aloud */}
          {currentMechanicId === 'use_the_word' && participantId && (
            <UseTheWordPlayerPanel
              sessionId={session.id}
              activityIndex={currentActivityIndex}
              participantId={participantId}
              nickname={nickname}
              items={currentItems.map(i => ({ id: i.id, word: i.word ?? '', task: i.task ?? '' }))}
              channelRef={channelRef}
              isLesson={isLesson}
              hostEnded={hostEnded}
              accumulatedScore={totalScore}
              totalActivities={isLesson ? lesson.activities.length : 1}
              onComplete={handlePanelComplete}
            />
          )}

          {/* Speed Debate */}
          {currentMechanicId === 'speed_debate' && participantId && (
            speedDebateState
              ? (
                <SpeedDebatePlayerPanel
                  participantId={participantId}
                  nickname={nickname}
                  state={speedDebateState}
                  participants={waitingParticipants}
                />
              )
              : (
                <div className="flex-1 flex items-center justify-center p-6">
                  <p className="text-slate-400 animate-pulse">Loading debate…</p>
                </div>
              )
          )}

          {/* Speaking Challenge */}
          {currentMechanicId === 'speaking_challenge' && participantId && (
            speakingChallengeState
              ? (
                <SpeakingChallengePlayerPanel
                  participantId={participantId}
                  state={speakingChallengeState}
                  participants={waitingParticipants}
                />
              )
              : (
                <div className="flex-1 flex items-center justify-center p-6">
                  <p className="text-slate-400 animate-pulse">Loading challenge…</p>
                </div>
              )
          )}

          {/* Roleplay Quest */}
          {currentMechanicId === 'roleplay_quest' && participantId && (
            roleplayQuestState
              ? (
                <RoleplayQuestPlayerPanel
                  sessionId={session.id}
                  activityIndex={currentActivityIndex}
                  participantId={participantId}
                  nickname={nickname}
                  state={roleplayQuestState}
                  participants={waitingParticipants}
                  channelRef={channelRef}
                />
              )
              : (
                <div className="flex-1 flex items-center justify-center p-6">
                  <p className="text-slate-400 animate-pulse">Loading roleplay…</p>
                </div>
              )
          )}

          {/* Multiple Choice — vote mode */}
          {currentMechanicId === 'multiple_choice' && currentActivity?.mode === 'vote' && participantId && (
            voteState
              ? (
                <MultipleChoiceVotePlayerPanel
                  participantId={participantId}
                  voteState={voteState}
                  items={currentItems.map(i => ({ question: i.question ?? '', options: i.options ?? [], correctIndex: i.correctIndex ?? 0 }))}
                  participants={waitingParticipants}
                  channelRef={channelRef}
                />
              )
              : (
                <div className="flex-1 flex items-center justify-center p-6">
                  <p className="text-slate-400 animate-pulse">Loading vote...</p>
                </div>
              )
          )}

          {/* Correct the Mistake — individual mode (host-paced) */}
          {currentMechanicId === 'correct_the_mistake' && currentActivity?.mode !== 'shared' && participantId && (
            ctmIndividualState
              ? (
                <CorrectTheMistakePlayerPanel
                  sessionId={session.id}
                  activityIndex={currentActivityIndex}
                  participantId={participantId}
                  nickname={nickname}
                  items={currentItems.map(i => ({ id: i.id, incorrect: i.incorrect ?? '', correct: i.correct ?? '' }))}
                  channelRef={channelRef}
                  individualState={ctmIndividualState}
                  isLesson={isLesson}
                  hostEnded={hostEnded}
                  accumulatedScore={totalScore}
                  totalActivities={isLesson ? lesson.activities.length : 1}
                  onComplete={handlePanelComplete}
                />
              )
              : (
                <div className="flex-1 flex items-center justify-center p-6">
                  <p className="text-slate-400 animate-pulse">Loading…</p>
                </div>
              )
          )}

          {/* Correct the Mistake — shared mode */}
          {currentMechanicId === 'correct_the_mistake' && currentActivity?.mode === 'shared' && participantId && (
            ctmSharedState
              ? (
                <CorrectTheMistakeSharedPlayerPanel
                  sessionId={session.id}
                  activityIndex={currentActivityIndex}
                  participantId={participantId}
                  items={currentItems.map(i => ({ id: i.id, incorrect: i.incorrect ?? '', correct: i.correct ?? '' }))}
                  channelRef={channelRef}
                  sharedState={ctmSharedState}
                />
              )
              : (
                <div className="flex-1 flex items-center justify-center p-6">
                  <p className="text-slate-400 animate-pulse">Loading shared board...</p>
                </div>
              )
          )}

          {/* Debate Roulette */}
          {currentMechanicId === 'debate_roulette' && participantId && (
            debateRouletteState
              ? (
                <DebateRoulettePlayerPanel
                  participantId={participantId}
                  state={debateRouletteState}
                  participants={waitingParticipants}
                  channelRef={channelRef}
                />
              )
              : (
                <div className="flex-1 flex items-center justify-center p-6">
                  <p className="text-slate-400 animate-pulse">Loading roulette…</p>
                </div>
              )
          )}

          {/* Hidden Role */}
          {currentMechanicId === 'hidden_role' && participantId && (
            hiddenRoleState
              ? (
                <HiddenRolePlayerPanel
                  participantId={participantId}
                  state={hiddenRoleState}
                  items={currentItems as unknown as HiddenRoleItem[]}
                  participants={waitingParticipants}
                  channelRef={channelRef}
                />
              )
              : (
                <div className="flex-1 flex items-center justify-center p-6">
                  <p className="text-slate-400 animate-pulse">Loading…</p>
                </div>
              )
          )}

          {/* Mission Briefing */}
          {currentMechanicId === 'mission_briefing' && participantId && (
            missionBriefingState
              ? (
                <MissionBriefingPlayerPanel
                  participantId={participantId}
                  state={missionBriefingState}
                  items={currentItems as unknown as MissionBriefingItem[]}
                  participants={waitingParticipants}
                  channelRef={channelRef}
                />
              )
              : (
                <div className="flex-1 flex items-center justify-center p-6">
                  <p className="text-slate-400 animate-pulse">Loading briefing…</p>
                </div>
              )
          )}

          {/* Drama Event */}
          {currentMechanicId === 'drama_event' && (
            dramaEventState
              ? (
                <DramaEventPlayerPanel
                  state={dramaEventState}
                  channelRef={channelRef}
                />
              )
              : (
                <div className="flex-1 flex items-center justify-center p-6">
                  <p className="text-slate-400 animate-pulse">Loading scenario…</p>
                </div>
              )
          )}

          {/* Elevator Pitch */}
          {currentMechanicId === 'elevator_pitch' && participantId && (
            elevatorPitchState
              ? (
                <ElevatorPitchPlayerPanel
                  participantId={participantId}
                  nickname={nickname}
                  state={elevatorPitchState}
                  items={currentItems as unknown as ElevatorPitchItem[]}
                  participants={waitingParticipants}
                  channelRef={channelRef}
                  activityIndex={currentActivityIndex}
                />
              )
              : (
                <div className="flex-1 flex items-center justify-center p-6">
                  <p className="text-slate-400 animate-pulse">Loading…</p>
                </div>
              )
          )}

          {/* Jigsaw Reading */}
          {currentMechanicId === 'jigsaw_reading' && participantId && (
            jigsawReadingState
              ? (
                <JigsawReadingPlayerPanel
                  participantId={participantId}
                  state={jigsawReadingState}
                  items={currentItems as unknown as JigsawReadingItem[]}
                  participants={waitingParticipants}
                  channelRef={channelRef}
                  activityIndex={currentActivityIndex}
                />
              )
              : (
                <div className="flex-1 flex items-center justify-center p-6">
                  <p className="text-slate-400 animate-pulse">Loading…</p>
                </div>
              )
          )}

          {/* Taboo */}
          {currentMechanicId === 'taboo' && participantId && (
            tabooState
              ? (
                <TabooPlayerPanel
                  participantId={participantId}
                  nickname={nickname}
                  state={tabooState}
                  items={currentItems as unknown as TabooItem[]}
                  participants={waitingParticipants}
                  channelRef={channelRef}
                  activityIndex={currentActivityIndex}
                />
              )
              : (
                <div className="flex-1 flex items-center justify-center p-6">
                  <p className="text-slate-400 animate-pulse">Loading…</p>
                </div>
              )
          )}

          {/* Case Study */}
          {currentMechanicId === 'case_study' && participantId && (
            caseStudyState
              ? (
                <CaseStudyPlayerPanel
                  participantId={participantId}
                  nickname={nickname}
                  state={caseStudyState}
                  items={currentItems.flatMap(i => i.case_part ? [i.case_part] : [])}
                  channelRef={channelRef}
                  activityIndex={currentActivityIndex}
                />
              )
              : (
                <div className="flex-1 flex items-center justify-center p-6">
                  <p className="text-slate-400 animate-pulse">Loading…</p>
                </div>
              )
          )}

          {/* Predict & Verify */}
          {currentMechanicId === 'predict_verify' && participantId && (
            predictVerifyState
              ? (
                <PredictVerifyPlayerPanel
                  participantId={participantId}
                  state={predictVerifyState}
                  items={currentItems as unknown as PredictVerifyItem[]}
                  participants={waitingParticipants}
                  channelRef={channelRef}
                  activityIndex={currentActivityIndex}
                />
              )
              : (
                <div className="flex-1 flex items-center justify-center p-6">
                  <p className="text-slate-400 animate-pulse">Loading…</p>
                </div>
              )
          )}

          {/* Lesson Board */}
          {currentMechanicId === 'lesson_board' && participantId && (
            <LessonBoardPlayerPanel sessionId={session.id} activityIndex={currentActivityIndex} participantId={participantId} />
          )}

          {/* Swipe Battle — default for swipe_battle and any unrecognised mechanic */}
          {!['story_builder', 'speed_match', 'talk_time', 'content_block', 'true_false', 'multiple_choice', 'fill_the_gap', 'sentence_builder', 'translate_it', 'label_it', 'complete_chat', 'dialogue_path', 'odd_one_out', 'word_formation', 'rephrase', 'find_the_mistake', 'listen_type', 'listen_quiz', 'listen_choose', 'listen_match', 'use_the_word', 'word_bank', 'word_choice', 'correct_the_mistake', 'debate_roulette', 'hidden_role', 'mission_briefing', 'drama_event', 'taboo', 'elevator_pitch', 'jigsaw_reading', 'speed_debate', 'roleplay_quest', 'speaking_challenge', 'predict_verify', 'case_study', 'lesson_board', 'sorting', 'sequence', 'word_cards'].includes(currentMechanicId) && currentActivity?.mode !== 'vote' && participantId && (
            <SwipeBattlePlayerPanel
              sessionId={session.id}
              activityIndex={currentActivityIndex}
              participantId={participantId}
              nickname={nickname}
              items={currentItems}
              rightLabel={currentRightLabel ?? currentActivity?.rightLabel ?? DEFAULT_RIGHT_LABEL}
              leftLabel={currentLeftLabel ?? currentActivity?.leftLabel ?? DEFAULT_LEFT_LABEL}
              channelRef={channelRef}
              isLesson={isLesson}
              hostEnded={hostEnded}
              accumulatedScore={totalScore}
              totalActivities={isLesson ? lesson.activities.length : 1}
              onComplete={handlePanelComplete}
            />
          )}
        </>
        </ErrorBoundary>
      )}

      {/* ── ACTIVITY TRANSITION (lesson only) ────────────────────────────────── */}
      {phase === 'activity_transition' && isLesson && (
        <ActivityDone
          result={lastActivityResult}
          mechanicId={lastActivityMechanicId}
          activityIndex={currentActivityIndex}
          totalActivities={lesson.activities.length}
        />
      )}

      {/* ── FINISHED ─────────────────────────────────────────────────────────── */}
      {phase === 'finished' && (
        <div className="flex-1 flex flex-col items-center justify-center p-6">
          <div className={`w-full ${isLesson && lessonComplete ? 'max-w-md' : 'max-w-sm'} space-y-6`}>
            {isLesson && lessonComplete ? (
              <LessonComplete
                student={!!joinAs}
                rows={answerEntries.map(e => ({
                  key: e.activityIndex,
                  label: lesson.activities[e.activityIndex]?.content_set_title ?? `Activity ${e.activityIndex + 1}`,
                  correct: e.correct,
                  total: Math.max(e.totalCards, e.correct + e.incorrect),
                }))}
                team={teamCompletionData.map(r => ({
                  key: r.activityIndex,
                  label: lesson.activities[r.activityIndex]?.content_set_title ?? `Activity ${r.activityIndex + 1}`,
                  used: r.usedWordsCount,
                  total: r.totalWords,
                }))}
              />
            ) : lastActivityResult ? (
              <>
                <div className="text-center space-y-2">
                  <div className="text-amber-400">
                    {lastActivityResult.correct / Math.max(lastActivityResult.totalCards, 1) >= 0.8
                      ? <Trophy className="w-12 h-12 inline" />
                      : lastActivityResult.correct / Math.max(lastActivityResult.totalCards, 1) >= 0.5
                      ? <PartyPopper className="w-12 h-12 inline text-violet-400" />
                      : <Dumbbell className="w-12 h-12 inline text-slate-400" />}
                  </div>
                  <h2 className="text-2xl font-bold">
                    {lastActivityResult.correct} of {lastActivityResult.totalCards} {resultLabels(lastActivityMechanicId).heading}
                  </h2>
                </div>

                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="bg-emerald-500/10 rounded-xl p-3 border border-emerald-500/20">
                    <div className="text-2xl font-bold text-emerald-400">{lastActivityResult.correct}</div>
                    <div className="text-xs text-emerald-500 mt-0.5">{resultLabels(lastActivityMechanicId).correct}</div>
                  </div>
                  <div className="bg-red-500/10 rounded-xl p-3 border border-red-500/20">
                    <div className="text-2xl font-bold text-red-400">{lastActivityResult.incorrect}</div>
                    <div className="text-xs text-red-400 mt-0.5">{resultLabels(lastActivityMechanicId).incorrect}</div>
                  </div>
                  <div className="bg-violet-500/10 rounded-xl p-3 border border-violet-500/20">
                    <div className="text-2xl font-bold text-violet-400">
                      {lastActivityResult.totalCards > 0
                        ? Math.round((lastActivityResult.correct / lastActivityResult.totalCards) * 100)
                        : 0}%
                    </div>
                    <div className="text-xs text-violet-400 mt-0.5">Accuracy</div>
                  </div>
                </div>

                {lastActivityResult.swipes.filter(s => !s.correct).length > 0 && (
                  <div className="bg-slate-800 rounded-2xl p-4 space-y-2">
                    <p className="text-xs text-slate-400 font-semibold uppercase tracking-wide">
                      Review these ({lastActivityResult.swipes.filter(s => !s.correct).length})
                    </p>
                    <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                      {lastActivityResult.swipes.filter(s => !s.correct).map((s, i) => {
                        const right = lastActivityResult.rightLabel ?? DEFAULT_RIGHT_LABEL
                        const left = lastActivityResult.leftLabel ?? DEFAULT_LEFT_LABEL
                        return (
                          <div key={i} className="bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2 space-y-0.5">
                            <div className="flex items-center gap-2 text-sm">
                              <XCircle className="w-4 h-4 text-red-400 shrink-0" />
                              <span className="text-white font-medium truncate">{s.word}</span>
                              {s.translation && (
                                <>
                                  <span className="text-slate-500 shrink-0">→</span>
                                  <span className="text-slate-300 truncate">{s.translation}</span>
                                </>
                              )}
                            </div>
                            <p className="text-xs text-slate-400 pl-6">
                              You answered <span className="text-red-300 font-medium">{s.swipedRight ? right : left}</span>
                              {' · '}Correct: <span className="text-emerald-300 font-medium">{s.swipedRight ? left : right}</span>
                            </p>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="text-center space-y-3">
                <div className="text-4xl">🏁</div>
                <h2 className="text-xl font-bold">Session ended</h2>
                <p className="text-slate-400">Wait for a new round!</p>
              </div>
            )}

            {hostEnded && !joinAs && (
              <p className="text-center text-slate-500 text-sm">
                Teacher ended the session. Wait for a new round!
              </p>
            )}

            {/* A signed-in student goes back to their cabinet (owner, 2026-12-25). */}
            {joinAs && hostEnded && !(isLesson && lessonComplete) && <BackToCabinet />}
          </div>
        </div>
      )}

      {/* ── Sound on / off for the answer sounds (kept on this device) ───────── */}
      {phase !== 'nickname' && <PlayerSoundToggle />}
      <PlayerThemeToggle alone={phase === 'nickname'} />

      {/* ── Lesson words, while the host shows them (111) ──────────────────── */}
      {vocab && phase !== 'nickname' && (vocabOpen ? (
        <VocabularyOverlay
          entries={vocab}
          title="Lesson words"
          closeLabel="Закрити"
          onClose={() => setVocabOpen(false)}
          myWords={joinAs ? {
            saved: savedWords,
            busy: false,
            // Saved at once on screen (owner, 2027-01-01: the button reacted slowly);
            // taken back with a message if the server refuses.
            onAdd: (entries) => {
              const keys = entries.map(e => e.word.toLowerCase())
              setSavedWords(prev => new Set([...prev, ...keys]))
              const undo = (msg: string) => {
                setSavedWords(prev => { const n = new Set(prev); keys.forEach(k => n.delete(k)); return n })
                toast.error(msg)
              }
              addLessonWords(entries, lesson?.id ?? null)
                .then(res => { if (!res.ok) undo(res.error) })
                .catch(() => undo('Не вдалося зберегти. Спробуйте ще раз.'))
            },
          } : undefined}
          signInHint={!joinAs}
        />
      ) : (
        <button
          type="button"
          onClick={() => setVocabOpen(true)}
          className="fixed bottom-4 right-4 z-[100] px-4 py-2.5 rounded-full bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold shadow-lg"
        >
          📖 Lesson words
        </button>
      ))}

      {/* ── Floating Lesson Board overlay ───────────────────────────────────── */}
      {/* Shown only via the tutor's board_opened broadcast — students have no
          control over it (no toggle, no close button). */}
      {boardOpen && (
        <div className="fixed inset-0 z-[110] bg-slate-900 flex flex-col">
          <div className="flex items-center gap-3 px-5 py-3 border-b border-slate-800 bg-slate-950 shrink-0">
            <span className="text-lg leading-none">📋</span>
            <p className="text-white font-semibold text-sm">Lesson Board</p>
            <span className="text-xs text-slate-500 ml-auto">Waiting for the tutor to close this</span>
          </div>
          <div className="flex-1 relative bg-white">
            <ErrorBoundary fallback="The board view crashed — try again to reload it.">
              <LessonBoardRoom sessionId={session.id} activityIndex={lessonBoardActivityIndex} participantId={participantId ?? ''} initialSnapshot={null}>
                <FloatingBoardPlayerCanvasSync />
              </LessonBoardRoom>
            </ErrorBoundary>
          </div>
        </div>
      )}
    </main>
  )
}
