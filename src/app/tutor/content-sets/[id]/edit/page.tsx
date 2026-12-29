import { createClient } from '@/lib/supabase/server'
import { RephraseContentEditor } from '@/lib/mechanics/rephrase/ContentEditor'
import { WordFormationContentEditor } from '@/lib/mechanics/word-formation/ContentEditor'
import { OddOneOutContentEditor } from '@/lib/mechanics/odd-one-out/ContentEditor'
import { CompleteChatContentEditor } from '@/lib/mechanics/complete-chat/ContentEditor'
import { DialoguePathContentEditor } from '@/lib/mechanics/dialogue-path/ContentEditor'
import { CaseStudyContentEditor } from '@/lib/mechanics/case-study/ContentEditor'
import { LabelItContentEditor } from '@/lib/mechanics/label-it/ContentEditor'
import { redirect } from 'next/navigation'
import { ContentSetEditor } from '@/components/tutor/content-set-editor'
import { StoryBuilderContentEditor } from '@/lib/mechanics/story-builder/ContentEditor'
import { SpeedMatchContentEditorPage } from '@/lib/mechanics/speed-match/ContentEditor'
import { TalkTimeContentEditor } from '@/lib/mechanics/talk-time/ContentEditor'
import { ContentBlockContentEditorPage } from '@/lib/mechanics/content-block/ContentEditor'
import { TrueFalseContentEditor } from '@/lib/mechanics/true-false/ContentEditor'
import { MultipleChoiceContentEditorPage } from '@/lib/mechanics/multiple-choice/ContentEditor'
import { FillTheGapContentEditor } from '@/lib/mechanics/fill-the-gap/ContentEditor'
import { WordBankContentEditor } from '@/lib/mechanics/word-bank/ContentEditor'
import { SpeedDebateContentEditor } from '@/lib/mechanics/speed-debate/ContentEditor'
import { RoleplayQuestContentEditor } from '@/lib/mechanics/roleplay-quest/ContentEditor'
import { SpeakingChallengeContentEditor } from '@/lib/mechanics/speaking-challenge/ContentEditor'
import { WordChoiceContentEditor } from '@/lib/mechanics/word-choice/ContentEditor'
import { CorrectTheMistakeContentEditor } from '@/lib/mechanics/correct-the-mistake/ContentEditor'
import { SentenceBuilderContentEditor } from '@/lib/mechanics/sentence-builder/ContentEditor'
import { ListenTypeContentEditor } from '@/lib/mechanics/listen-type/ContentEditor'
import { TranslateItContentEditor } from '@/lib/mechanics/translate-it/ContentEditor'
import { ListenQuizContentEditor } from '@/lib/mechanics/listen-quiz/ContentEditor'
import { ListenChooseContentEditor } from '@/lib/mechanics/listen-choose/ContentEditor'
import { ListenMatchContentEditor } from '@/lib/mechanics/listen-match/ContentEditor'
import { UseTheWordContentEditor } from '@/lib/mechanics/use-the-word/ContentEditor'
import { DebateRouletteContentEditor } from '@/lib/mechanics/debate-roulette/ContentEditor'
import { HiddenRoleContentEditor } from '@/lib/mechanics/hidden-role/ContentEditor'
import { MissionBriefingContentEditor } from '@/lib/mechanics/mission-briefing/ContentEditor'
import { DramaEventContentEditor } from '@/lib/mechanics/drama-event/ContentEditor'
import { TabooContentEditor } from '@/lib/mechanics/taboo/ContentEditor'
import { ElevatorPitchContentEditor } from '@/lib/mechanics/elevator-pitch/ContentEditor'
import { JigsawReadingContentEditor } from '@/lib/mechanics/jigsaw-reading/ContentEditor'
import { PredictVerifyContentEditor } from '@/lib/mechanics/predict-verify/ContentEditor'
import { LessonBoardContentEditor } from '@/lib/mechanics/lesson-board/ContentEditor'
import { SortingContentEditor } from '@/lib/mechanics/sorting/ContentEditor'
import { SequenceContentEditor } from '@/lib/mechanics/sequence/ContentEditor'
import { WordCardsContentEditorPage } from '@/lib/mechanics/word-cards/ContentEditor'
import { LessonReturnBanner } from '@/components/tutor/lesson-return-banner'
import { BackToLessonBanner } from '@/components/tutor/back-to-lesson-banner'
import { ActivitySettingsPanel } from '@/components/tutor/activity-settings-panel'
import { SceneImagePanel } from '@/components/tutor/scene-image-panel'
import { SCENE_IMAGE_MECHANICS } from '@/lib/lesson-images'
import { ErrorBoundary } from '@/components/error-boundary'
import { AddToLessonPrompt } from '@/components/tutor/add-to-lesson-prompt'
import { ActivityLessonsPanel } from '@/components/tutor/activity-lessons-panel'
import { isAdminEmail } from '@/lib/auth/admin'
import type { AiFill } from '@/lib/ai/fill-editor-props'

export default async function EditContentSetPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ lessonId?: string; justCreated?: string; returnToLesson?: string; activityId?: string }>
}) {
  const { id } = await params
  const { lessonId, justCreated, returnToLesson, activityId } = await searchParams
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { data: set, error } = await supabase
    .from('content_sets')
    .select('*')
    .eq('id', id)
    .eq('owner_id', user!.id)
    .single()

  // Deleted, or never belonged to this tutor — send them back to the list
  // instead of a bare 404, since they're still logged in.
  if (error || !set) redirect('/tutor/content-sets')

  const { data: items } = await supabase
    .from('content_items')
    .select('*')
    .eq('set_id', id)
    .order('position', { ascending: true })

  // Always fetch: linked lessons + all tutor lessons (for Lessons panel)
  const returnLessonId = returnToLesson ?? lessonId

  const [lessonResult, returnLessonResult, justCreatedLessonsResult, linkedRaw, allLessonsRaw, lessonBoardLessonsRaw, activityResult] = await Promise.all([
    lessonId
      ? supabase.from('lessons').select('id, title').eq('id', lessonId).single()
      : Promise.resolve({ data: null }),
    returnToLesson && !lessonId
      ? supabase.from('lessons').select('id, title').eq('id', returnToLesson).single()
      : Promise.resolve({ data: null }),
    justCreated === '1'
      ? supabase.from('lessons').select('id, title').eq('owner_id', user!.id).order('updated_at', { ascending: false }).limit(20)
      : Promise.resolve({ data: null }),
    supabase
      .from('lesson_activities')
      .select('id, lesson_id, lessons(id, title)')
      .eq('content_set_id', id),
    supabase
      .from('lessons')
      .select('id, title')
      .eq('owner_id', user!.id)
      .order('created_at', { ascending: false }),
    // Only needed so the "Add to a lesson?" dialog can disable lessons that
    // already have a Lesson Board — assertNoDuplicateLessonBoard in
    // src/lib/actions/lessons.ts is the actual enforcement.
    justCreated === '1' && set.mechanic_id === 'lesson_board'
      ? supabase.from('lesson_activities').select('lesson_id').eq('mechanic_id', 'lesson_board')
      : Promise.resolve({ data: null }),
    activityId
      ? supabase.from('lesson_activities').select('id, mode, config').eq('id', activityId).eq('content_set_id', id).single()
      : Promise.resolve({ data: null }),
  ])

  const lessonInfo = lessonResult.data as { id: string; title: string } | null
  const returnLessonInfo = (returnLessonResult.data ?? lessonInfo) as { id: string; title: string } | null
  const tutorLessons = (justCreatedLessonsResult.data ?? []) as { id: string; title: string }[]
  const lessonBoardLessonIds = ((lessonBoardLessonsRaw.data ?? []) as { lesson_id: string }[]).map(r => r.lesson_id)
  const activityInfo = activityResult.data as { id: string; mode: 'individual' | 'shared' | 'vote'; config: Record<string, unknown> } | null

  const linked = (linkedRaw.data ?? []).map(la => ({
    activityId: la.id,
    lessonId: la.lesson_id,
    lessonTitle: (la.lessons as unknown as { id: string; title: string } | null)?.title ?? '',
  }))
  const allLessons = (allLessonsRaw.data ?? []) as { id: string; title: string }[]

  // "Fill with AI" is admin-only — the platform owner is the only person who
  // authors lessons directly, and the Anthropic key behind it is billed to one
  // account. Regular tutors never see the button.
  const aiFill: AiFill = {
    enabled: isAdminEmail(user?.email),
    lessonId: returnLessonId ?? null,
  }

  function Editor() {
    if (set.mechanic_id === 'story_builder') return <StoryBuilderContentEditor set={set} initialItems={items ?? []} />
    if (set.mechanic_id === 'speed_match')   return <SpeedMatchContentEditorPage set={set} initialItems={items ?? []} />
    if (set.mechanic_id === 'talk_time')     return <TalkTimeContentEditor set={set} initialItems={items ?? []} />
    if (set.mechanic_id === 'content_block') return <ContentBlockContentEditorPage set={set} initialItems={items ?? []} aiFill={aiFill} />
    if (set.mechanic_id === 'true_false')    return <TrueFalseContentEditor set={set} initialItems={items ?? []} />
    if (set.mechanic_id === 'multiple_choice') return <MultipleChoiceContentEditorPage set={set} initialItems={items ?? []} />
    if (set.mechanic_id === 'fill_the_gap')  return <FillTheGapContentEditor set={set} initialItems={items ?? []} />
    if (set.mechanic_id === 'word_bank')     return <WordBankContentEditor set={set} initialItems={items ?? []} />
    if (set.mechanic_id === 'speed_debate')   return <SpeedDebateContentEditor set={set} initialItems={items ?? []} />
    if (set.mechanic_id === 'roleplay_quest')     return <RoleplayQuestContentEditor set={set} initialItems={items ?? []} />
    if (set.mechanic_id === 'speaking_challenge') return <SpeakingChallengeContentEditor set={set} initialItems={items ?? []} />
    if (set.mechanic_id === 'word_choice')          return <WordChoiceContentEditor set={set} initialItems={items ?? []} />
    if (set.mechanic_id === 'correct_the_mistake' || set.mechanic_id === 'find_the_mistake') return <CorrectTheMistakeContentEditor set={set} initialItems={items ?? []} />
    if (set.mechanic_id === 'sentence_builder')     return <SentenceBuilderContentEditor set={set} initialItems={items ?? []} />
    if (set.mechanic_id === 'listen_type')          return <ListenTypeContentEditor set={set} initialItems={items ?? []} />
    if (set.mechanic_id === 'translate_it')         return <TranslateItContentEditor set={set} initialItems={items ?? []} />
    if (set.mechanic_id === 'label_it')             return <LabelItContentEditor set={set} initialItems={items ?? []} />
    if (set.mechanic_id === 'complete_chat')        return <CompleteChatContentEditor set={set} initialItems={items ?? []} />
    if (set.mechanic_id === 'dialogue_path')        return <DialoguePathContentEditor set={set} initialItems={items ?? []} />
    if (set.mechanic_id === 'case_study')           return <CaseStudyContentEditor set={set} initialItems={items ?? []} />
    if (set.mechanic_id === 'odd_one_out') return <OddOneOutContentEditor set={set} initialItems={items ?? []} />
    if (set.mechanic_id === 'word_formation') return <WordFormationContentEditor set={set} initialItems={items ?? []} />
    if (set.mechanic_id === 'rephrase') return <RephraseContentEditor set={set} initialItems={items ?? []} />
    if (set.mechanic_id === 'listen_quiz')          return <ListenQuizContentEditor set={set} initialItems={items ?? []} />
    if (set.mechanic_id === 'listen_choose')        return <ListenChooseContentEditor set={set} initialItems={items ?? []} />
    if (set.mechanic_id === 'listen_match')         return <ListenMatchContentEditor set={set} initialItems={items ?? []} />
    if (set.mechanic_id === 'use_the_word')         return <UseTheWordContentEditor set={set} initialItems={items ?? []} />
    if (set.mechanic_id === 'debate_roulette')      return <DebateRouletteContentEditor set={set} initialItems={items ?? []} aiFill={aiFill} />
    if (set.mechanic_id === 'hidden_role')          return <HiddenRoleContentEditor set={set} initialItems={items ?? []} />
    if (set.mechanic_id === 'mission_briefing')     return <MissionBriefingContentEditor set={set} initialItems={items ?? []} aiFill={aiFill} />
    if (set.mechanic_id === 'drama_event')          return <DramaEventContentEditor set={set} initialItems={items ?? []} />
    if (set.mechanic_id === 'taboo')                return <TabooContentEditor set={set} initialItems={items ?? []} />
    if (set.mechanic_id === 'elevator_pitch')       return <ElevatorPitchContentEditor set={set} initialItems={items ?? []} aiFill={aiFill} />
    if (set.mechanic_id === 'jigsaw_reading')       return <JigsawReadingContentEditor set={set} initialItems={items ?? []} />
    if (set.mechanic_id === 'predict_verify')       return <PredictVerifyContentEditor set={set} initialItems={items ?? []} />
    if (set.mechanic_id === 'lesson_board')         return <LessonBoardContentEditor set={set} initialItems={items ?? []} />
    if (set.mechanic_id === 'sorting')              return <SortingContentEditor set={set} initialItems={items ?? []} />
    if (set.mechanic_id === 'sequence')             return <SequenceContentEditor set={set} initialItems={items ?? []} />
    if (set.mechanic_id === 'word_cards')           return <WordCardsContentEditorPage set={set} initialItems={items ?? []} />
    return (
      <ContentSetEditor
        set={set}
        initialItems={items ?? []}
        aiFill={aiFill}
        activity={activityInfo ? { id: activityInfo.id, config: activityInfo.config ?? {} } : undefined}
      />
    )
  }

  return (
    <>
      {returnToLesson && returnLessonInfo && (
        <BackToLessonBanner lessonId={returnToLesson} lessonTitle={returnLessonInfo.title} />
      )}
      {lessonId && lessonInfo && (
        <LessonReturnBanner contentSetId={id} lessonId={lessonId} lessonTitle={lessonInfo.title} />
      )}
      {activityInfo && set.mechanic_id !== 'lesson_board' && (
        <ActivitySettingsPanel
          activityId={activityInfo.id}
          mechanicId={set.mechanic_id}
          initialMode={activityInfo.mode}
          initialConfig={activityInfo.config ?? {}}
        />
      )}
      {SCENE_IMAGE_MECHANICS.has(set.mechanic_id) && (
        <SceneImagePanel contentSetId={id} initialUrl={set.scene_image_url ?? null} />
      )}
      <ErrorBoundary fallback="Editor failed to load. Please refresh the page.">
        <Editor />
      </ErrorBoundary>
      {justCreated === '1' && (
        <AddToLessonPrompt
          contentSetId={id}
          lessons={tutorLessons}
          mechanicId={set.mechanic_id}
          lessonBoardLessonIds={lessonBoardLessonIds}
        />
      )}
      <ActivityLessonsPanel
        contentSetId={id}
        initialLinked={linked}
        allLessons={allLessons}
      />
    </>
  )
}
