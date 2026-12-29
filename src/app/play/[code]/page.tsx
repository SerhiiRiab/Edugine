import type { Metadata } from 'next'
import { readChat } from '@/lib/mechanics/complete-chat/core'
import { dialogueOf } from '@/lib/mechanics/dialogue-path/core'
import { casePartOf } from '@/lib/mechanics/case-study/core'
import { labelPoint } from '@/lib/mechanics/label-it/core'
import { sourceText } from '@/lib/mechanics/translate-it/core'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { SCENE_IMAGE_MECHANICS } from '@/lib/lesson-images'
import { pickSwipeLabel } from '@/lib/swipe-labels'
import { XCircle } from 'lucide-react'
import { PlayerView } from '@/components/play/player-view'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { getCurrentProfile } from '@/lib/auth/current-profile'
import { SelfTestPlayer, AdaptiveTestPlayer } from '@/components/play/self-test-player'
import { adaptiveStep, loadAdaptiveLesson } from '@/lib/self-test/adaptive'
import { toSelfTestActivity, type SelfTestActivity } from '@/lib/self-test/safe-items'
import { readRetake, retakePositions } from '@/lib/homework/attempts'
import { matchToken } from '@/lib/self-test/match-token'
import { isInvitedToSession } from '@/lib/session-invites/server'
import { readActivityVideo } from '@/lib/mechanics/activity-video'

interface Props {
  params: Promise<{ code: string }>
}

// Live session codes are ephemeral and single-use — never search content.
export const metadata: Metadata = {
  robots: { index: false, follow: false },
}

const CODE_REGEX = /^[A-HJ-NP-Z2-9]{6}$/

type RawItem = { id: string; position: number; data: Record<string, unknown> }

export default async function PlayPage({ params }: Props) {
  const { code } = await params
  const upperCode = code.toUpperCase()

  if (!CODE_REGEX.test(upperCode)) {
    return <InvalidCodePage code={code} />
  }

  const supabase = await createClient()

  const { data: session } = await supabase
    .from('sessions')
    .select('id, status, mechanic_id, set_id, lesson_id, current_activity_index, code, config, student_id')
    .eq('code', upperCode)
    .single()

  if (!session) {
    return <InvalidCodePage code={upperCode} />
  }

  // ── Self-paced test (087): a registered student runs it alone ─────────────
  if (session.student_id) {
    return <SelfTestPage session={session as SelfSession} />
  }

  if (session.status === 'finished') {
    return (
      <main className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <div className="text-center text-white space-y-3">
          <div className="text-5xl">🏁</div>
          <h1 className="text-2xl font-bold">Session ended</h1>
          <p className="text-slate-400">This game session has already finished.</p>
        </div>
      </main>
    )
  }

  // A signed-in student joins under their own name; one invited to this
  // session (107) joins at once, no name to type.
  const joinAs = await studentJoin(session.id)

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

    if (!lessonData) return <InvalidCodePage code={upperCode} />

    type RawAct = {
      id: string; mechanic_id: string; mode: string; position: number; config: Record<string, unknown> | null
      content_sets: { id: string; title: string; scene_image_url: string | null; swipe_left_label: string | null; swipe_right_label: string | null; content_items: RawItem[] } | null
    }

    const activities = ((lessonData.lesson_activities ?? []) as unknown as RawAct[])
      .sort((a, b) => a.position - b.position)
      .map((act) => ({
        id: act.id,
        mechanic_id: act.mechanic_id,
        mode: act.mode as 'individual' | 'shared' | 'vote',
        content_set_title: act.content_sets?.title ?? '(deleted)',
        sceneImageUrl: act.content_sets?.scene_image_url ?? undefined,
        videoUrl: readActivityVideo(act.config, act.mechanic_id),
        // content_sets label → legacy activity config label → default (in PlayerView)
        rightLabel: pickSwipeLabel(act.content_sets?.swipe_right_label, act.config?.rightLabel),
        leftLabel: pickSwipeLabel(act.content_sets?.swipe_left_label, act.config?.leftLabel),
        items: (act.content_sets?.content_items ?? [])
          .sort((a, b) => a.position - b.position)
          .map((i) => ({
            id: i.id,
            word: (i.data.word as string | undefined) ?? (i.data.front as string | undefined) ?? '',
            translation: (i.data.translation as string | undefined) ?? (i.data.back as string | undefined) ?? '',
            explanation: i.data.explanation as string | undefined,
            isCorrect: (i.data.isCorrect as boolean | undefined) ?? true,
            front: (i.data.front as string | undefined) ?? (i.data.word as string | undefined) ?? '',
            back: (i.data.back as string | undefined) ?? (i.data.translation as string | undefined) ?? '',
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
            extras: i.data.extras as string[] | undefined,
            audio_url: i.data.audio_url as string | undefined,
            tiles: i.data.tiles as boolean | undefined,
            source: sourceText(i.data.source) || undefined,
            label_point: labelPoint(i.data),
            chat: Array.isArray(i.data.chat) ? readChat(i.data.chat) : undefined,
            dialogue: dialogueOf(i.data),
            case_part: casePartOf(i.data, true),
            answer: typeof i.data.answer === 'string' ? i.data.answer : undefined,
            base: typeof i.data.base === 'string' ? i.data.base : undefined,
            original: typeof i.data.original === 'string' ? i.data.original : undefined,
            keyword: typeof i.data.keyword === 'string' ? i.data.keyword : undefined,
            image_url: i.data.image_url as string | undefined,
            match: i.data.match as string | undefined,
            task: i.data.task as string | undefined,
            clip_start: typeof i.data.script === 'string' && i.data.script.trim() !== '' ? true : undefined,
            prompt: i.data.prompt as string | undefined,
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
          })),
      }))

    return (
      <PlayerView
        joinAs={joinAs}
        session={{
          id: session.id,
          code: session.code,
          status: session.status as 'waiting' | 'active',
          currentActivityIndex: session.current_activity_index ?? 0,
        }}
        lesson={{
          id: lessonData.id,
          title: lessonData.title,
          coverImageUrl: lessonData.cover_image_url ?? undefined,
          activities,
        }}
      />
    )
  }

  // ── Single mode ──────────────────────────────────────────────────────────────
  const { data: items } = await supabase
    .from('content_items')
    .select('id, position, data')
    .eq('set_id', session.set_id)
    .order('position', { ascending: true })

  const mappedItems = (items ?? []).map((i) => {
    const d = i.data as Record<string, unknown>
    return {
      id: i.id,
      word: (d.word as string | undefined) ?? (d.front as string | undefined) ?? '',
      translation: (d.translation as string | undefined) ?? (d.back as string | undefined) ?? '',
      explanation: d.explanation as string | undefined,
      isCorrect: (d.isCorrect as boolean | undefined) ?? true,
      front: (d.front as string | undefined) ?? (d.word as string | undefined) ?? '',
      back: (d.back as string | undefined) ?? (d.translation as string | undefined) ?? '',
      statement: d.statement as string | undefined,
      isTrue: d.isTrue as boolean | undefined,
      question: d.question as string | undefined,
      options: d.options as string[] | undefined,
      correctIndex: d.correctIndex as number | undefined,
      sentence: d.sentence as string | undefined,
      blanks: d.blanks as Array<{ answer: string; options?: string[] }> | undefined,
      title: d.title as string | undefined,
      text: d.text as string | undefined,
      wordBank: d.wordBank as string[] | undefined,
      name: d.name as string | undefined,
      blocks: d.blocks as string[] | undefined,
      incorrect: d.incorrect as string | undefined,
      extras: d.extras as string[] | undefined,
      audio_url: d.audio_url as string | undefined,
      tiles: d.tiles as boolean | undefined,
      source: sourceText(d.source) || undefined,
      label_point: labelPoint(d),
      chat: Array.isArray(d.chat) ? readChat(d.chat) : undefined,
      dialogue: dialogueOf(d),
      case_part: casePartOf(d, true),
      answer: typeof d.answer === 'string' ? d.answer : undefined,
      base: typeof d.base === 'string' ? d.base : undefined,
      original: typeof d.original === 'string' ? d.original : undefined,
      keyword: typeof d.keyword === 'string' ? d.keyword : undefined,
      image_url: d.image_url as string | undefined,
      match: d.match as string | undefined,
      task: d.task as string | undefined,
      clip_start: typeof d.script === 'string' && d.script.trim() !== '' ? true : undefined,
      prompt: d.prompt as string | undefined,
      correct: d.correct as string | undefined,
      topic: d.topic as string | undefined,
      roleName: d.roleName as string | undefined,
      roleDescription: d.roleDescription as string | undefined,
      secretGoal: d.secretGoal as string | undefined,
      isSpy: d.isSpy as boolean | undefined,
      languageConstraints: d.languageConstraints as string[] | undefined,
      playerLabel: d.playerLabel as string | undefined,
      briefing: d.briefing as string | undefined,
      forbiddenWords: d.forbiddenWords as string[] | undefined,
      context: d.context as string | undefined,
      headline: d.headline as string | undefined,
    }
  })

  // Students can't read content_sets in a standalone session (RLS only opens it
  // for lesson sessions), so this one column of this session's own set is read
  // with the service role, server-side. Keyed on session.set_id from the row
  // above, never on anything the visitor sends.
  let sceneImageUrl: string | undefined
  if (session.set_id && SCENE_IMAGE_MECHANICS.has(session.mechanic_id ?? '')) {
    const { data: scene } = await createAdminClient()
      .from('content_sets')
      .select('scene_image_url')
      .eq('id', session.set_id)
      .maybeSingle()
    sceneImageUrl = scene?.scene_image_url ?? undefined
  }

  // Swipe labels live on content_sets too — same service-role read, same key,
  // only the two label columns.
  let swipeLabels: { swipe_left_label: string | null; swipe_right_label: string | null } | null = null
  if (session.set_id && (session.mechanic_id ?? 'swipe_battle') === 'swipe_battle') {
    const { data } = await createAdminClient()
      .from('content_sets')
      .select('swipe_left_label, swipe_right_label')
      .eq('id', session.set_id)
      .maybeSingle()
    swipeLabels = data
  }

  const sessionConfig = (session.config as Record<string, unknown> | null) ?? {}

  return (
    <PlayerView
      joinAs={joinAs}
      session={{
        id: session.id,
        code: session.code,
        status: session.status as 'waiting' | 'active',
        currentActivityIndex: 0,
      }}
      lesson={{
        id: '',
        title: '',
        activities: [{
          id: '',
          mechanic_id: session.mechanic_id ?? 'swipe_battle',
          mode: (sessionConfig.voteMode === true ? 'vote' : sessionConfig.sharedMode === true ? 'shared' : 'individual') as 'individual' | 'shared' | 'vote',
          // content_sets label → legacy sessions.config label → default (in PlayerView)
          rightLabel: pickSwipeLabel(swipeLabels?.swipe_right_label, sessionConfig.rightLabel),
          leftLabel: pickSwipeLabel(swipeLabels?.swipe_left_label, sessionConfig.leftLabel),
          sceneImageUrl,
          items: mappedItems,
        }],
      }}
    />
  )
}

function InvalidCodePage({ code }: { code: string }) {
  return (
    <main className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <div className="text-center text-white space-y-3">
        <div className="text-red-500"><XCircle className="w-12 h-12 inline" /></div>
        <h1 className="text-2xl font-bold">Invalid code</h1>
        <p className="text-slate-400">
          <span className="font-mono bg-slate-800 px-2 py-0.5 rounded">{code}</span> is not a valid session code.
        </p>
        <p className="text-slate-500 text-sm">Ask your teacher for the correct code.</p>
      </div>
    </main>
  )
}

async function studentJoin(sessionId: string): Promise<{ name: string; auto: boolean } | undefined> {
  const profile = await getCurrentProfile()
  if (!profile || profile.role !== 'student') return undefined
  // A student with no name still gets «Add to My Vocabulary»; they type a
  // name to join, so no auto-join without one.
  const name = (profile.fullName ?? '').trim().slice(0, 30)
  return {
    name,
    auto: name !== '' && await isInvitedToSession(sessionId, profile.user.id),
  }
}

// ── Self-paced test ───────────────────────────────────────────────────────────

interface SelfSession {
  id: string
  status: string
  lesson_id: string | null
  current_activity_index: number | null
  config: Record<string, unknown> | null
  student_id: string
}

async function SelfTestPage({ session }: { session: SelfSession }) {
  const profile = await getCurrentProfile()
  if (!profile || profile.user.id !== session.student_id) {
    return (
      <main className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <div className="text-center text-white space-y-3 max-w-sm">
          <h1 className="text-2xl font-bold">Це особистий тест</h1>
          <p className="text-slate-400">Він прив’язаний до іншого акаунта. Увійдіть під своїм email, щоб продовжити.</p>
          <Link href="/start/login" className="inline-block mt-2 px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 font-semibold">
            Увійти
          </Link>
        </div>
      </main>
    )
  }
  // Homework (137): read on its own so /play works before 137.
  const { data: hw } = await createAdminClient().from('sessions').select('homework_id, homework_attempt, config').eq('id', session.id).maybeSingle()
  const homeworkId = (hw?.homework_id as string | null | undefined) ?? null
  // A retake (156) of only the activities with mistakes.
  const retake = homeworkId ? readRetake(hw?.config) : null
  const attempt = homeworkId ? ((hw?.homework_attempt as number | undefined) ?? 1) : 1
  if (session.status === 'finished' || !session.lesson_id) redirect(homeworkId ? `/student/homework/${homeworkId}` : '/student?test=done')

  // Service role, scoped to this session's lesson — the student owns the
  // session (checked above). Item codes (item_code/cluster_code) are not
  // selected, and toSelfTestActivity drops the correct answers, so neither
  // reaches the browser.
  const admin = createAdminClient()

  // Adaptive (the item bank lesson, docs/karta/adaptive.md): one item at a
  // time, picked on the server from the answers so far.
  const adaptive = homeworkId ? null : await loadAdaptiveLesson(admin, session.lesson_id)
  if (adaptive) {
    const [{ data: lessonRow }, { count }, firstStep, { data: topic }] = await Promise.all([
      admin.from('lessons').select('title').eq('id', session.lesson_id).single(),
      admin.from('item_responses').select('id', { count: 'exact', head: true }).eq('session_id', session.id),
      adaptiveStep(admin, session.id, adaptive),
      // «Перевірити» (125): the topic's name; read on its own so /play works before 125.
      admin.from('sessions').select('focus_cluster, map_clusters(name)').eq('id', session.id).maybeSingle(),
    ])
    const topicName = (topic as { map_clusters?: { name?: string } | null } | null)?.map_clusters?.name ?? null
    return (
      <AdaptiveTestPlayer
        sessionId={session.id}
        title={topicName ? `Перевірка теми: ${topicName}` : (lessonRow?.title as string | undefined) ?? ''}
        topicCheck={!!topicName}
        intro={(count ?? 0) === 0 ? adaptive.intro : null}
        firstStep={firstStep}
      />
    )
  }

  const [{ data: lessonData }, { data: answered }] = await Promise.all([
    admin
      .from('lessons')
      .select('id, title, lesson_activities(mechanic_id, position, config, content_sets(title, content_items(id, position, data)))')
      .eq('id', session.lesson_id)
      .single(),
    admin.from('item_responses').select('item_id').eq('session_id', session.id),
  ])
  if (!lessonData) redirect('/student')

  type Act = { mechanic_id: string; position: number; config: Record<string, unknown> | null; content_sets: { title: string | null; content_items: RawItem[] } | null }
  const acts = ((lessonData.lesson_activities ?? []) as unknown as Act[]).sort((a, b) => a.position - b.position)
  const built: SelfTestActivity[] = acts.map(act => toSelfTestActivity(
    act.mechanic_id,
    (act.content_sets?.content_items ?? []).sort((a, b) => a.position - b.position),
    itemId => matchToken(session.id, itemId),
  ))
  const keep = retake?.activities ? retakePositions(acts.map((a, i) => ({ position: a.position, kind: built[i].kind })), retake.activities) : null
  const activities: SelfTestActivity[] = built.map((a, i) => keep && !keep.has(acts[i].position) ? { kind: 'skip', mechanic_id: a.mechanic_id } : a)
  const activityTitles = acts.map((a, i) => a.content_sets?.title?.trim() || (built[i].kind === 'content' ? 'Текст' : `Вправа ${i + 1}`))

  return (
    <SelfTestPlayer
      sessionId={session.id}
      title={lessonData.title as string}
      activities={activities}
      startIndex={session.current_activity_index ?? 0}
      answeredItemIds={(answered ?? []).map(r => r.item_id as string).filter(Boolean)}
      homeworkId={homeworkId ?? undefined}
      activityTitles={homeworkId ? activityTitles : undefined}
      attempt={attempt}
      activityVideos={acts.map(a => readActivityVideo(a.config, a.mechanic_id) ?? null)}
    />
  )
}
