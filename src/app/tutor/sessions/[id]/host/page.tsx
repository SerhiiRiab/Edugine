import { createClient } from '@/lib/supabase/server'
import { readActivityVideo } from '@/lib/mechanics/activity-video'
import { readChat } from '@/lib/mechanics/complete-chat/core'
import { dialogueOf } from '@/lib/mechanics/dialogue-path/core'
import { casePartOf } from '@/lib/mechanics/case-study/core'
import { labelPoint } from '@/lib/mechanics/label-it/core'
import { sourceText } from '@/lib/mechanics/translate-it/core'
import { redirect } from 'next/navigation'
import { SessionHostView } from '@/components/tutor/session-host-view'
import { pickSwipeLabel } from '@/lib/swipe-labels'
import { CONTENT_BLOCK_ID, contentDisplayTypeFromItems } from '@/lib/mechanics/content-block/display-type'
import { getCurrentProfile } from '@/lib/auth/current-profile'
import { loadHostTipPrefs } from '@/lib/actions/host-tips'
import { canInviteStudentsToSession, canUseSchoolCabinet } from '@/lib/auth/roles'
import { readVocabulary, readVocabularyAfter } from '@/lib/lesson-vocabulary'
import { loadInviteOptions, loadSessionInvites } from '@/lib/session-invites/server'
import { SessionInvitePanel } from '@/components/tutor/session-invite-panel'
import { loadSessionCallLink } from '@/lib/call-links-server'

type RawActivity = {
  id: string
  mechanic_id: string
  mode: string
  position: number
  config: Record<string, unknown>
  content_sets: {
    id: string
    title: string
    scene_image_url: string | null
    swipe_left_label: string | null
    swipe_right_label: string | null
    content_items: { id: string; position: number; data: Record<string, unknown> }[]
  } | null
}

export default async function HostPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: session } = await supabase
    .from('sessions')
    .select('*, content_sets(id, title, scene_image_url, swipe_left_label, swipe_right_label)')
    .eq('id', id)
    .eq('host_id', user.id)
    .single()

  // Session already ended (or never belonged to this tutor) — send them
  // somewhere useful instead of a bare 404, since they're still logged in.
  if (!session) redirect('/tutor/dashboard')

  // "Invite students" in the waiting room (107): admin only for now.
  const invitePanel = await buildInvitePanel(session.id, session.status)

  // ── Lesson mode ─────────────────────────────────────────────────────────────
  if (session.lesson_id) {
    const { data: lessonData } = await supabase
      .from('lessons')
      .select(`
        id, title, cover_image_url,
        lesson_activities(
          id, mechanic_id, mode, position, config,
          content_sets(id, title, scene_image_url, swipe_left_label, swipe_right_label, content_items(id, position, data))
        )
      `)
      .eq('id', session.lesson_id)
      .single()

    if (!lessonData) redirect('/tutor/dashboard')

    // The lesson's words (111) for «Vocabulary». On its own: an empty list
    // before the migration, and only the host's page gets them.
    const { data: vocabRow } = await supabase.from('lessons').select('vocabulary').eq('id', session.lesson_id).maybeSingle()
    const vocabulary = readVocabulary(vocabRow?.vocabulary)
    // After which activity the words get their own step (115; default 1 =
    // after the warm-up, also before the migration).
    const { data: afterRow } = await supabase.from('lessons').select('vocabulary_after').eq('id', session.lesson_id).maybeSingle()
    const vocabularyAfter = readVocabularyAfter((afterRow as { vocabulary_after?: unknown } | null)?.vocabulary_after)

    const activities = ((lessonData.lesson_activities ?? []) as unknown as RawActivity[])
      .sort((a, b) => a.position - b.position)
      .map((act) => ({
        id: act.id,
        mechanic_id: act.mechanic_id,
        mode: act.mode as 'individual' | 'shared' | 'vote',
        content_set_title: act.content_sets?.title ?? '(deleted)',
        displayType: act.mechanic_id === CONTENT_BLOCK_ID
          ? contentDisplayTypeFromItems(act.content_sets?.content_items)
          : undefined,
        sceneImageUrl: act.content_sets?.scene_image_url ?? undefined,
        videoUrl: readActivityVideo(act.config as Record<string, unknown> | null, act.mechanic_id),
        instructions: ((act.config as Record<string, unknown> | null)?.instructions as string | undefined) ?? undefined,
        // content_sets label → legacy activity config label → default (in SessionHostView)
        rightLabel: pickSwipeLabel(act.content_sets?.swipe_right_label, (act.config as Record<string, unknown> | null)?.rightLabel),
        leftLabel: pickSwipeLabel(act.content_sets?.swipe_left_label, (act.config as Record<string, unknown> | null)?.leftLabel),
        items: (act.content_sets?.content_items ?? [])
          .sort((a, b) => a.position - b.position)
          .map((i) => ({
            id: i.id,
            word: (i.data.word as string | undefined) ?? (i.data.front as string | undefined) ?? '',
            translation: (i.data.translation as string | undefined) ?? (i.data.back as string | undefined) ?? '',
            explanation: i.data.explanation as string | undefined,
            isCorrect: (i.data.isCorrect as boolean | undefined) ?? true,
            statement: i.data.statement as string | undefined,
            isTrue: i.data.isTrue as boolean | undefined,
            question: i.data.question as string | undefined,
            options: i.data.options as string[] | undefined,
            correctIndex: i.data.correctIndex as number | undefined,
            sentence: i.data.sentence as string | undefined,
            blanks: i.data.blanks as Array<{ answer: string; options?: string[] }> | undefined,
            text: i.data.text as string | undefined,
            wordBank: i.data.wordBank as string[] | undefined,
            name: i.data.name as string | undefined,
            blocks: i.data.blocks as string[] | undefined,
            incorrect: i.data.incorrect as string | undefined,
            correct: i.data.correct as string | undefined,
            topic: i.data.topic as string | undefined,
            roleName: i.data.roleName as string | undefined,
            roleDescription: i.data.roleDescription as string | undefined,
            secretGoal: i.data.secretGoal as string | undefined,
            isSpy: i.data.isSpy as boolean | undefined,
            languageConstraints: i.data.languageConstraints as string[] | undefined,
            playerLabel: i.data.playerLabel as string | undefined,
            briefing: i.data.briefing as string | undefined,
            forbiddenWords: i.data.forbiddenWords as string[] | undefined,
            context: i.data.context as string | undefined,
            headline: i.data.headline as string | undefined,
            prompt: i.data.prompt as string | undefined,
            extras: i.data.extras as string[] | undefined,
            audio_url: i.data.audio_url as string | undefined,
            tiles: i.data.tiles as boolean | undefined,
            source: sourceText(i.data.source) || undefined,
            label_point: labelPoint(i.data),
            chat: Array.isArray(i.data.chat) ? readChat(i.data.chat) : undefined,
            dialogue: dialogueOf(i.data),
            case_part: casePartOf(i.data, false),
            answer: typeof i.data.answer === 'string' ? i.data.answer : undefined,
            base: typeof i.data.base === 'string' ? i.data.base : undefined,
            original: typeof i.data.original === 'string' ? i.data.original : undefined,
            keyword: typeof i.data.keyword === 'string' ? i.data.keyword : undefined,
            image_url: i.data.image_url as string | undefined,
            match: i.data.match as string | undefined,
            task: i.data.task as string | undefined,
            script: i.data.script as string | undefined,
          })),
      }))

    return (
      <SessionHostView
        session={{
          id: session.id,
          code: session.code,
          status: session.status as 'waiting' | 'active' | 'paused' | 'finished',
          set_id: session.set_id ?? '',
          setTitle: lessonData.title,
          setId: '',
        }}
        lesson={{
          id: lessonData.id,
          title: lessonData.title,
          coverImageUrl: lessonData.cover_image_url ?? undefined,
          activities,
          initialActivityIndex: session.current_activity_index ?? 0,
        }}
        invitePanel={invitePanel}
        vocabulary={vocabulary}
        vocabularyAfter={vocabularyAfter}
        hostTips={await loadHostTipPrefs()}
      />
    )
  }

  // ── Single content set mode ──────────────────────────────────────────────────
  const { data: items } = await supabase
    .from('content_items')
    .select('id, position, data')
    .eq('set_id', session.set_id)
    .order('position', { ascending: true })

  const cs = session.content_sets as { id: string; title: string; scene_image_url: string | null; swipe_left_label: string | null; swipe_right_label: string | null }
  const sessionConfig = (session.config as Record<string, unknown> | null) ?? {}
  const singleInstructions = sessionConfig.instructions as string | undefined
  // content_sets label → legacy sessions.config label → default (in SessionHostView)
  const singleRightLabel = pickSwipeLabel(cs.swipe_right_label, sessionConfig.rightLabel)
  const singleLeftLabel = pickSwipeLabel(cs.swipe_left_label, sessionConfig.leftLabel)
  const singleVoteMode = sessionConfig.voteMode === true
  const singleSharedMode = sessionConfig.sharedMode === true

  const mappedItems = (items ?? []).map((i) => ({
    id: i.id,
    word: (i.data as { word?: string; front?: string }).word ?? (i.data as { front?: string }).front ?? '',
    translation: (i.data as { translation?: string; back?: string }).translation ?? (i.data as { back?: string }).back ?? '',
    explanation: (i.data as { explanation?: string }).explanation,
    isCorrect: (i.data as { isCorrect?: boolean }).isCorrect ?? true,
    // Same fields as the lesson mapping above, so a single activity's host
    // panels see what they see in a lesson (sentence, options, statement…).
    statement: (i.data as { statement?: string }).statement,
    isTrue: (i.data as { isTrue?: boolean }).isTrue,
    question: (i.data as { question?: string }).question,
    options: (i.data as { options?: string[] }).options,
    correctIndex: (i.data as { correctIndex?: number }).correctIndex,
    sentence: (i.data as { sentence?: string }).sentence,
    headline: (i.data as { headline?: string }).headline,
    text: (i.data as { text?: string }).text,
    blanks: (i.data as { blanks?: Array<{ answer: string; options?: string[] }> }).blanks,
    wordBank: (i.data as { wordBank?: string[] }).wordBank,
    name: (i.data as { name?: string }).name,
    blocks: (i.data as { blocks?: string[] }).blocks,
    incorrect: (i.data as { incorrect?: string }).incorrect,
    correct: (i.data as { correct?: string }).correct,
    roleName: (i.data as { roleName?: string }).roleName,
    roleDescription: (i.data as { roleDescription?: string }).roleDescription,
    secretGoal: (i.data as { secretGoal?: string }).secretGoal,
    isSpy: (i.data as { isSpy?: boolean }).isSpy,
    languageConstraints: (i.data as { languageConstraints?: string[] }).languageConstraints,
    playerLabel: (i.data as { playerLabel?: string }).playerLabel,
    briefing: (i.data as { briefing?: string }).briefing,
    forbiddenWords: (i.data as { forbiddenWords?: string[] }).forbiddenWords,
    topic: (i.data as { topic?: string }).topic,
    context: (i.data as { context?: string }).context,
    prompt: (i.data as { prompt?: string }).prompt,
    extras: (i.data as { extras?: string[] }).extras,
    audio_url: (i.data as { audio_url?: string }).audio_url,
    tiles: (i.data as { tiles?: boolean }).tiles,
    source: sourceText((i.data as { source?: unknown }).source) || undefined,
    label_point: labelPoint(i.data as Record<string, unknown>),
    chat: Array.isArray((i.data as { chat?: unknown }).chat) ? readChat((i.data as { chat?: unknown }).chat) : undefined,
    dialogue: dialogueOf(i.data),
    case_part: casePartOf(i.data, false),
    answer: typeof (i.data as { answer?: unknown }).answer === 'string' ? (i.data as { answer: string }).answer : undefined,
    base: (i.data as { base?: string }).base,
    original: (i.data as { original?: string }).original,
    keyword: (i.data as { keyword?: string }).keyword,
    image_url: (i.data as { image_url?: string }).image_url,
    match: (i.data as { match?: string }).match,
    task: (i.data as { task?: string }).task,
    script: (i.data as { script?: string }).script,
  }))

  return (
    <SessionHostView
      session={{
        id: session.id,
        code: session.code,
        status: session.status as 'waiting' | 'active' | 'paused' | 'finished',
        set_id: session.set_id,
        setTitle: cs.title,
        setId: cs.id,
      }}
      lesson={{
        id: '',
        title: cs.title,
        activities: [{
          id: '',
          mechanic_id: session.mechanic_id,
          mode: (singleVoteMode ? 'vote' : singleSharedMode ? 'shared' : 'individual') as 'individual' | 'shared' | 'vote',
          content_set_title: cs.title,
          sceneImageUrl: cs.scene_image_url ?? undefined,
          instructions: singleInstructions,
          rightLabel: singleRightLabel,
          leftLabel: singleLeftLabel,
          items: mappedItems,
        }],
        initialActivityIndex: 0,
      }}
      invitePanel={invitePanel}
      hostTips={await loadHostTipPrefs()}
    />
  )
}

async function buildInvitePanel(sessionId: string, status: string) {
  if (status === 'finished') return null
  const me = await getCurrentProfile()
  if (!me || !canInviteStudentsToSession(me.role)) return null
  const [{ groups, students }, invited, sessionLink] = await Promise.all([
    loadInviteOptions(me),
    loadSessionInvites(sessionId),
    loadSessionCallLink(sessionId),
  ])
  // A tutor with no students from the school (most self-signed-up tutors)
  // doesn't get the panel at all; school staff always do.
  if (!canUseSchoolCabinet(me.role) && groups.length === 0 && students.length === 0) return null
  return <SessionInvitePanel sessionId={sessionId} groups={groups} students={students} initialInvited={invited} sessionLink={sessionLink} />
}
