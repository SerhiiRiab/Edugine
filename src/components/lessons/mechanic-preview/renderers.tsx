import { readCaseStudy } from '@/lib/mechanics/case-study/core'
import { Check, X, Video, PenTool } from 'lucide-react'
import type { OddOneOutItem } from '@/lib/mechanics/odd-one-out/types'
import type { MechanicId } from '@/lib/mechanics/types'
import { BulletList, FormattedText, InlineText } from '@/components/ui/formatted-text'
import { ScenarioBlock, NumberedList, EmptyNote, TrueFalseTag, type RendererProps } from './atoms'

import type { SwipeBattleItem } from '@/lib/mechanics/swipe-battle/types'
import type { TalkTimeItem } from '@/lib/mechanics/talk-time/types'
import type { MissionBriefingItem } from '@/lib/mechanics/mission-briefing/types'
import type { DebateRouletteItem } from '@/lib/mechanics/debate-roulette/types'
import type { SpeedDebateItem } from '@/lib/mechanics/speed-debate/types'
import type { JigsawReadingItem } from '@/lib/mechanics/jigsaw-reading/types'
import { EVENT_CONFIG, type DramaEventItem } from '@/lib/mechanics/drama-event/types'
import type { HiddenRoleItem } from '@/lib/mechanics/hidden-role/types'
import type { RoleplayQuestItem } from '@/lib/mechanics/roleplay-quest/types'
import type { WordChoiceItem } from '@/lib/mechanics/word-choice/types'
import type { TrueFalseItem } from '@/lib/mechanics/true-false/types'
import type { FillTheGapItem } from '@/lib/mechanics/fill-the-gap/types'
import type { CorrectTheMistakeItem } from '@/lib/mechanics/correct-the-mistake/types'
import type { SentenceBuilderItem } from '@/lib/mechanics/sentence-builder/types'
import type { TranslateItItem } from '@/lib/mechanics/translate-it/types'
import type { LabelItItem } from '@/lib/mechanics/label-it/types'
import type { CompleteChatItem } from '@/lib/mechanics/complete-chat/types'
import { readChat } from '@/lib/mechanics/complete-chat/core'
import { ChatView } from '@/lib/mechanics/complete-chat/chat-view'
import { readDialoguePath, isEnding as isDialogueEnding } from '@/lib/mechanics/dialogue-path/core'
import { labelItPictures } from '@/lib/mechanics/label-it/core'
import { LabelPicture } from '@/lib/mechanics/label-it/picture'
import { sourceText } from '@/lib/mechanics/translate-it/core'
import type { ListenTypeItem } from '@/lib/mechanics/listen-type/types'
import { isLessonImageUrl } from '@/lib/lesson-images'
import type { ListenQuizItem } from '@/lib/mechanics/listen-quiz/types'
import { clipStarts } from '@/lib/mechanics/listen-quiz/core'
import { matchTarget } from '@/lib/mechanics/listen-match/core'
import { isLessonAudioUrl } from '@/lib/lesson-audio'
import { displayAnswer, findTheMistakeWords, mistakeWordIndexes, sentenceTiles } from '@/lib/self-test/grading'
import type { MultipleChoiceItem } from '@/lib/mechanics/multiple-choice/types'
import type { ContentBlockItem } from '@/lib/mechanics/content-block/types'
import { ContentBlockText, InstructionCard, usesMarkdown } from '@/lib/mechanics/content-block/reading-text'
import { hasVisibleVideoIntro, primaryContentBlockItem } from '@/lib/mechanics/content-block/display-type'
import type { ElevatorPitchItem } from '@/lib/mechanics/elevator-pitch/types'
import type { TabooItem } from '@/lib/mechanics/taboo/types'
import type { SpeedMatchItem } from '@/lib/mechanics/speed-match/types'
import type { StoryBuilderItem } from '@/lib/mechanics/story-builder/types'
import type { SpeakingChallengeItem } from '@/lib/mechanics/speaking-challenge/types'
import { parsePredictVerifyDescription, type PredictVerifyItem } from '@/lib/mechanics/predict-verify/types'
import type { WordBankItem } from '@/lib/mechanics/word-bank/types'
import type { WordCardsItem } from '@/lib/mechanics/word-cards/types'
import type { SequenceItem } from '@/lib/mechanics/sequence/types'
import type { SortingCategoryItem } from '@/lib/mechanics/sorting/types'

type RendererFn = (props: RendererProps) => React.ReactElement

/** Stable order (no Math.random → no hydration mismatch). */
function previewShuffle<T>(xs: T[], seed: number): T[] {
  const out = [...xs]
  let h = seed * 2654435761 + 1
  for (let i = out.length - 1; i > 0; i--) {
    h = (h * 1103515245 + 12345) & 0x7fffffff
    const j = h % (i + 1)
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

const BLANK = <span className="mx-1 inline-block min-w-[3rem] border-b-2 border-slate-300 align-baseline">&nbsp;</span>


function SwipeBattle({ items, hideAnswers }: RendererProps) {
  const cards = items.map(i => i.data as unknown as SwipeBattleItem)
  if (!cards.length) return <EmptyNote />
  return (
    <ul className="space-y-2">
      {cards.map((it, i) => (
        <li key={i} className="flex items-start gap-2.5 p-3 rounded-lg border border-slate-100 bg-slate-50/50">
          {hideAnswers
            ? <span className="w-1.5 h-1.5 rounded-full bg-slate-300 mt-2 shrink-0" />
            : it.isCorrect
              ? <Check className="w-4 h-4 text-emerald-500 mt-0.5 shrink-0" />
              : <X className="w-4 h-4 text-rose-400 mt-0.5 shrink-0" />}
          <div className="min-w-0">
            <p className="font-medium text-slate-800 text-sm">{it.word}</p>
            {it.translation && <p className="text-xs text-slate-400">{it.translation}</p>}
            {!hideAnswers && it.explanation && <p className="text-xs text-slate-400 mt-1 italic">{it.explanation}</p>}
          </div>
        </li>
      ))}
    </ul>
  )
}

function TalkTime({ items }: RendererProps) {
  const prompts = items.map(i => (i.data as unknown as TalkTimeItem).prompt)
  if (!prompts.length) return <EmptyNote />
  return <NumberedList items={prompts} />
}

function MissionBriefing({ description, items }: RendererProps) {
  const roles = items.map(i => i.data as unknown as MissionBriefingItem)
  return (
    <div>
      <ScenarioBlock text={description} />
      {roles.length === 0 ? <EmptyNote /> : (
        <ul className="space-y-2">
          {roles.map((r, i) => (
            <li key={i} className="p-3 rounded-lg border border-slate-100">
              <p className="font-semibold text-slate-800 text-sm mb-1">{r.playerLabel}</p>
              <FormattedText text={r.briefing} className="text-sm text-slate-600" />
              {r.languageConstraints && r.languageConstraints.filter(Boolean).length > 0 && (
                <div className="text-xs text-slate-400 mt-1.5">
                  <p>Must use:</p>
                  <BulletList items={r.languageConstraints.filter(Boolean)} />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function DebateRoulette({ description, items }: RendererProps) {
  const topics = items.map(i => (i.data as unknown as DebateRouletteItem).topic)
  const phrases = (description ?? '').split('\n').map(s => s.trim()).filter(Boolean)
  return (
    <div className="space-y-3">
      <NumberedList label="Useful phrases" items={phrases} />
      {topics.length === 0 ? <EmptyNote /> : <NumberedList items={topics} />}
    </div>
  )
}

function SpeedDebate({ description, items }: RendererProps) {
  const statements = items.map(i => i.data as unknown as SpeedDebateItem)
  const phrases = (description ?? '').split('\n').map(s => s.trim()).filter(Boolean)
  return (
    <div className="space-y-3">
      <NumberedList label="Useful phrases" items={phrases} />
      {statements.length === 0 ? <EmptyNote /> : (
        <ol className="space-y-2 list-decimal list-inside text-sm text-slate-700">
          {statements.map((s, i) => (
            <li key={i}>
              {s.statement}
              {s.usefulPhrases && s.usefulPhrases.length > 0 && (
                <span className="block text-xs text-slate-400 ml-5">{s.usefulPhrases.join(', ')}</span>
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}

function JigsawReading({ description, items, hideAnswers }: RendererProps) {
  const fragments = items.map(i => i.data as unknown as JigsawReadingItem)
  // Questions are "Question | suggested answer" lines; the answer is a key —
  // never shown when answers are hidden (guests, share links).
  const questions = (description ?? '').split('\n').map(s => s.trim()).filter(Boolean).map(line => {
    const pipe = line.indexOf('|')
    if (pipe < 0) return { q: line, a: '' }
    return { q: line.slice(0, pipe).trim(), a: line.slice(pipe + 1).trim() }
  })
  return (
    <div className="space-y-3">
      {fragments.length === 0 ? <EmptyNote /> : fragments.map((f, i) => (
        <div key={i} className="p-3 rounded-lg border border-slate-100">
          <p className="font-semibold text-slate-800 text-sm mb-1">{f.title}</p>
          <FormattedText text={f.text} className="text-sm text-slate-600" />
        </div>
      ))}
      {questions.length > 0 && (
        <div>
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-1.5">Comprehension questions</p>
          <ol className="space-y-1.5 list-decimal list-inside text-sm text-slate-700">
            {questions.map((x, i) => (
              <li key={i}>
                {x.q}
                {!hideAnswers && x.a && <span className="block text-xs text-slate-400 ml-5">{x.a}</span>}
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  )
}

function DramaEvent({ description, items }: RendererProps) {
  // The editor also stores two non-card items in the set: 'wordlist' (the
  // useful phrases, one per line) and 'settings' (which built-in cards are off).
  const data = items.map(i => i.data as unknown as DramaEventItem | { eventType: 'wordlist' | 'settings'; text?: string })
  const cards = data.filter((c): c is DramaEventItem => c.eventType !== 'wordlist' && c.eventType !== 'settings')
  const wordlist = data.find(c => c.eventType === 'wordlist')
  const phrases = (wordlist?.text ?? '').split('\n').map(s => s.trim()).filter(Boolean)
  return (
    <div className="space-y-3">
      <ScenarioBlock text={description} />
      <NumberedList label="Useful phrases" items={phrases} />
      {cards.length === 0 ? <EmptyNote /> : (
        <ul className="space-y-2">
          {cards.map((c, i) => {
            const meta = EVENT_CONFIG[c.eventType]
            return (
              <li key={i} className="p-3 rounded-lg border border-slate-100 flex items-start gap-2.5">
                <span className="text-lg leading-none shrink-0">{meta?.emoji ?? '🎲'}</span>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: meta?.color }}>
                    {meta?.label ?? c.eventType}
                  </p>
                  <FormattedText text={c.text} className="text-sm text-slate-700" />
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

function HiddenRole({ description, items }: RendererProps) {
  const roles = items.map(i => i.data as unknown as HiddenRoleItem)
  return (
    <div>
      <ScenarioBlock text={description} />
      {roles.length === 0 ? <EmptyNote /> : (
        <ul className="space-y-2">
          {roles.map((r, i) => (
            <li key={i} className="p-3 rounded-lg border border-slate-100">
              <div className="flex items-center gap-2 mb-1">
                <p className="font-semibold text-slate-800 text-sm">{r.roleName}</p>
                {r.isSpy && <span className="text-xs font-bold px-1.5 py-0.5 rounded bg-rose-100 text-rose-600">Spy</span>}
              </div>
              <FormattedText text={r.roleDescription} className="text-sm text-slate-600" />
              <p className="text-xs text-slate-500 mt-1.5 whitespace-pre-line"><span className="font-semibold">Secret goal:</span> <InlineText text={r.secretGoal} /></p>
              {r.languageConstraints?.filter(Boolean).length > 0 && (
                <div className="text-xs text-slate-400 mt-1">
                  <p>Must use:</p>
                  <BulletList items={r.languageConstraints.filter(Boolean)} />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function RoleplayQuest({ description, items }: RendererProps) {
  const roles = items.map(i => i.data as unknown as RoleplayQuestItem)
  return (
    <div>
      <ScenarioBlock text={description} />
      {roles.length === 0 ? <EmptyNote /> : (
        <ul className="space-y-2">
          {roles.map((r, i) => (
            <li key={i} className="p-3 rounded-lg border border-slate-100">
              <p className="font-semibold text-slate-800 text-sm mb-1">{r.roleName}</p>
              <FormattedText text={r.roleDescription} className="text-sm text-slate-600" />
              <p className="text-xs text-slate-500 mt-1.5 whitespace-pre-line"><span className="font-semibold">Secret goal:</span> <InlineText text={r.secretGoal} /></p>
              {r.usefulPhrases && r.usefulPhrases.length > 0 && (
                <div className="text-xs text-slate-400 mt-1">
                  <p>Useful phrases:</p>
                  <BulletList items={r.usefulPhrases} />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function WordChoice({ items, hideAnswers }: RendererProps) {
  const sentences = items.map(i => i.data as unknown as WordChoiceItem)
  if (!sentences.length) return <EmptyNote />
  return (
    <ul className="space-y-3">
      {sentences.map((s, si) => {
        const parts = s.sentence.split('___')
        return (
          <li key={si} className="text-sm text-slate-700 leading-relaxed">
            {parts.map((part, pi) => (
              <span key={pi}>
                {part}
                {pi < parts.length - 1 && s.blanks[pi] && hideAnswers && (
                  <span className="mx-1 text-slate-500">
                    ({previewShuffle(s.blanks[pi].options, si * 31 + pi + 1).join(' / ')})
                  </span>
                )}
                {pi < parts.length - 1 && s.blanks[pi] && !hideAnswers && (
                  <span className="mx-1">
                    {s.blanks[pi].options.map((opt, oi) => (
                      <span
                        key={oi}
                        className={`mr-1.5 ${oi === s.blanks[pi].correctIndex
                          ? 'underline decoration-emerald-500 decoration-2 font-semibold text-emerald-700'
                          : 'text-slate-400'}`}
                      >
                        {opt}
                      </span>
                    ))}
                  </span>
                )}
              </span>
            ))}
          </li>
        )
      })}
    </ul>
  )
}

function TrueFalse({ items, hideAnswers }: RendererProps) {
  const rows = items.map(i => i.data as unknown as TrueFalseItem)
  if (!rows.length) return <EmptyNote />
  return (
    <ul className="space-y-2">
      {rows.map((r, i) => (
        <li key={i} className="flex items-center justify-between gap-3 p-2.5 rounded-lg border border-slate-100">
          <span className="text-sm text-slate-700">{r.statement}</span>
          {!hideAnswers && <TrueFalseTag value={r.isTrue} />}
        </li>
      ))}
    </ul>
  )
}

function FillTheGap({ items, hideAnswers }: RendererProps) {
  const rows = items.map(i => i.data as unknown as FillTheGapItem)
  if (!rows.length) return <EmptyNote />
  return (
    <ul className="space-y-2.5">
      {rows.map((r, i) => {
        const parts = r.sentence.split('___')
        return (
          <li key={i} className="text-sm text-slate-700 leading-relaxed">
            {parts.map((part, pi) => (
              <span key={pi}>
                {part}
                {pi < parts.length - 1 && r.blanks[pi] && hideAnswers && BLANK}
                {pi < parts.length - 1 && r.blanks[pi] && !hideAnswers && (
                  <span className="mx-1 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold">
                    {displayAnswer(r.blanks[pi].answer)}
                  </span>
                )}
              </span>
            ))}
          </li>
        )
      })}
    </ul>
  )
}

function CorrectTheMistake({ items, hideAnswers }: RendererProps) {
  const rows = items.map(i => i.data as unknown as CorrectTheMistakeItem)
  if (!rows.length) return <EmptyNote />
  return (
    <ul className="space-y-2">
      {rows.map((r, i) => (
        <li key={i} className="p-2.5 rounded-lg border border-slate-100 text-sm">
          {hideAnswers
            ? <p className="text-slate-700">{r.incorrect}</p>
            : <>
                <p className="text-rose-500 line-through decoration-rose-300">{r.incorrect}</p>
                <p className="text-emerald-700 font-medium mt-0.5">{displayAnswer(r.correct)}</p>
              </>}
        </li>
      ))}
    </ul>
  )
}

function FindTheMistake({ items, hideAnswers }: RendererProps) {
  const rows = items.map(i => i.data as unknown as CorrectTheMistakeItem)
  if (!rows.length) return <EmptyNote />
  return (
    <ul className="space-y-2">
      {rows.map((r, i) => {
        const words = findTheMistakeWords(r.incorrect ?? '')
        const wrong = new Set(hideAnswers ? [] : mistakeWordIndexes(r.incorrect ?? '', r.correct ?? ''))
        return (
          <li key={i} className="p-2.5 rounded-lg border border-slate-100 text-sm">
            <p className="leading-relaxed text-slate-700">
              {words.map((w, wi) => (
                <span key={wi}>
                  {wi > 0 && ' '}
                  {wrong.has(wi)
                    ? <span className="px-1 py-0.5 rounded bg-rose-50 text-rose-600 font-semibold line-through decoration-rose-300">{w}</span>
                    : w}
                </span>
              ))}
            </p>
            {!hideAnswers && (
              <p className="text-emerald-700 font-medium mt-1 flex items-start gap-1.5">
                <Check className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                <span>{displayAnswer(r.correct ?? '')}</span>
              </p>
            )}
          </li>
        )
      })}
    </ul>
  )
}

function ListenType({ items, hideAnswers }: RendererProps) {
  const rows = items.map(i => i.data as unknown as ListenTypeItem)
  if (!rows.length) return <EmptyNote />
  return (
    <ul className="space-y-2.5">
      {rows.map((r, i) => {
        const audio = isLessonAudioUrl(r.audio_url) ? r.audio_url : null
        return (
          <li key={i} className="p-3 rounded-lg border border-slate-100 bg-slate-50/50 text-sm space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-semibold text-slate-400">{i + 1}</span>
              {audio
                ? <audio controls preload="none" src={audio} className="h-8 max-w-full" />
                : <span className="text-xs text-slate-400 italic">{hideAnswers ? 'The teacher reads it aloud' : 'No recording yet — the teacher reads it aloud'}</span>}
              {r.tiles && <span className="text-[11px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-500">tiles</span>}
            </div>
            {!hideAnswers && (
              <p className="text-emerald-700 font-medium flex items-start gap-1.5">
                <Check className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                <span>{displayAnswer(r.text ?? '')}</span>
                {(r.extras ?? []).length > 0 && <span className="text-slate-400 font-normal">· extra tiles: {(r.extras ?? []).join(', ')}</span>}
              </p>
            )}
            {!hideAnswers && r.note && <p className="text-xs text-slate-400">Recording: {r.note}</p>}
          </li>
        )
      })}
    </ul>
  )
}

function ListenQuiz({ items, hideAnswers }: RendererProps) {
  const rows = items.map(i => i.data as unknown as ListenQuizItem)
  if (!rows.length) return <EmptyNote />
  const starts = clipStarts(rows)
  return (
    <div className="space-y-4">
      {[...new Set(starts)].map((s, c) => {
        const head = rows[s]
        const audio = isLessonAudioUrl(head.audio_url) ? head.audio_url : null
        return (
          <div key={s} className="p-3 rounded-lg border border-slate-100 bg-slate-50/50 text-sm space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-semibold text-slate-400">Recording {c + 1}</span>
              {audio
                ? <audio controls preload="none" src={audio} className="h-8 max-w-full" />
                : <span className="text-xs text-slate-400 italic">{hideAnswers ? 'The teacher reads it aloud' : 'No recording yet — the teacher reads the script aloud'}</span>}
            </div>
            {isLessonImageUrl(head.image_url) && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={head.image_url} alt="" className="w-full max-w-sm max-h-48 object-cover rounded-lg border border-slate-100" />
            )}
            {!hideAnswers && head.script && <p className="whitespace-pre-line text-xs text-slate-500 border-l-2 border-slate-200 pl-2">{head.script}</p>}
            <ol className="space-y-1.5 list-decimal pl-5">
              {rows.map((r, i) => starts[i] !== s ? null : (
                <li key={i}>
                  <span className="text-slate-700">{r.question}</span>
                  <span className="block text-xs text-slate-500">
                    {(hideAnswers ? [...(r.options ?? [])].map((o, k) => ({ o, k })).sort((a, b) => a.o.localeCompare(b.o)) : (r.options ?? []).map((o, k) => ({ o, k }))).map(({ o, k }, n) => (
                      <span key={k} className={!hideAnswers && k === r.correctIndex ? 'text-emerald-700 font-semibold' : ''}>{n > 0 ? ' · ' : ''}{o}</span>
                    ))}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        )
      })}
    </div>
  )
}

/** Listen & Choose: every phrase is its own recording (the phrase = its script). */
function ListenChoose(props: RendererProps) {
  const { items } = props
  return <ListenQuiz {...props} items={items.map(i => ({ ...i, data: { ...i.data, script: i.data.text, question: (i.data.question as string) || 'What did you hear?' } }))} />
}

function ListenMatch({ items, hideAnswers }: RendererProps) {
  const rows = items.map(i => i.data as { text?: string; match?: string; audio_url?: string })
  if (!rows.length) return <EmptyNote />
  const targets = rows.map(r => matchTarget(r)).sort((a, b) => a.localeCompare(b))
  return (
    <div className="space-y-3 text-sm">
      <ol className="space-y-2">
        {rows.map((r, i) => (
          <li key={i} className="flex items-center gap-2 flex-wrap p-2 rounded-lg border border-slate-100 bg-slate-50/50">
            <span className="text-xs font-semibold text-slate-400">{i + 1}</span>
            {isLessonAudioUrl(r.audio_url)
              ? <audio controls preload="none" src={r.audio_url} className="h-8 max-w-full" />
              : <span className="text-xs text-slate-400 italic">{hideAnswers ? 'The teacher reads it aloud' : `No recording yet — "${r.text}"`}</span>}
            {!hideAnswers && <span className="text-emerald-700 font-medium">→ {matchTarget(r)}</span>}
          </li>
        ))}
      </ol>
      {hideAnswers && <p className="text-xs text-slate-500">Match with: {targets.join(' · ')}</p>}
    </div>
  )
}

function UseTheWord({ items }: RendererProps) {
  const cards = items.map(i => i.data as { word?: string; task?: string })
  if (!cards.length) return <EmptyNote />
  return (
    <ol className="space-y-2 text-sm">
      {cards.map((c, i) => (
        <li key={i} className="p-2 rounded-lg border border-slate-100 bg-slate-50/50">
          <span className="font-semibold text-amber-700">{c.word}</span>
          <span className="text-slate-600"> — {c.task}</span>
        </li>
      ))}
    </ol>
  )
}

function OddOneOut({ items, hideAnswers }: RendererProps) {
  const rows = items.map(i => i.data as unknown as OddOneOutItem)
  if (!rows.length) return <EmptyNote />
  return (
    <ul className="space-y-2.5">
      {rows.map((r, i) => (
        <li key={i} className="p-3 rounded-lg border border-slate-100 bg-slate-50/50 text-sm space-y-1.5">
          <div className="flex flex-wrap gap-1.5">
            {(r.options ?? []).map((w, k) => (
              <span key={k} className={!hideAnswers && k === r.correctIndex
                ? 'px-2 py-0.5 rounded-md border border-rose-300 bg-rose-50 text-rose-700 text-xs font-semibold line-through'
                : 'px-2 py-0.5 rounded-md border border-slate-200 bg-white text-slate-700 text-xs font-medium shadow-sm'}>{w}</span>
            ))}
          </div>
          {!hideAnswers && r.explanation && <p className="text-xs text-slate-500">{r.explanation}</p>}
        </li>
      ))}
    </ul>
  )
}

function GapItems({ items, hideAnswers, kind }: RendererProps & { kind: 'word_formation' | 'rephrase' }) {
  const rows = items.map(i => i.data as Record<string, unknown>)
  if (!rows.length) return <EmptyNote />
  return (
    <ul className="space-y-2.5">
      {rows.map((r, i) => (
        <li key={i} className="p-3 rounded-lg border border-slate-100 bg-slate-50/50 text-sm space-y-1">
          {kind === 'rephrase' && <p className="text-slate-600">{String(r.original ?? '')}</p>}
          <p className="text-slate-800">
            {String(r.sentence ?? '').replace('___', '_____')}{' '}
            <span className="ml-1 rounded bg-amber-300 px-1.5 py-0.5 text-[11px] font-black text-slate-900">{String((kind === 'word_formation' ? r.base : r.keyword) ?? '')}</span>
          </p>
          {!hideAnswers && <p className="text-emerald-700 font-medium">{displayAnswer(String(r.answer ?? ''))}</p>}
        </li>
      ))}
    </ul>
  )
}
const WordFormation = (p: RendererProps) => <GapItems {...p} kind="word_formation" />
const Rephrase = (p: RendererProps) => <GapItems {...p} kind="rephrase" />

function CompleteChat({ items, hideAnswers }: RendererProps) {
  const rows = items.map(i => i.data as unknown as CompleteChatItem)
  if (!rows.length) return <EmptyNote />
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {rows.map((r, i) => (
        <li key={i} className="space-y-2">
          <ChatView dark={false} chat={readChat(r.chat)} />
          {Array.isArray(r.options) ? (
            <ul className="space-y-1 text-sm">
              {r.options.map((o, k) => (
                <li key={k} className={!hideAnswers && k === r.correctIndex ? 'text-emerald-700 font-medium' : 'text-slate-600'}>
                  {!hideAnswers && k === r.correctIndex ? '✓ ' : '• '}{o}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-500">Students write the reply{hideAnswers ? '' : <>: <span className="text-emerald-700 font-medium">{displayAnswer(r.answer ?? '')}</span></>}</p>
          )}
        </li>
      ))}
    </ul>
  )
}

function DialoguePath({ items, hideAnswers }: RendererProps) {
  const path = readDialoguePath(items.map(i => i.data))
  if (!path.length) return <EmptyNote />
  const mark = { best: '★', ok: '◐', poor: '✕' } as const
  const colour = { best: 'text-emerald-700', ok: 'text-amber-700', poor: 'text-red-600' } as const
  return (
    <ol className="space-y-3">
      {path.map((d, i) => isDialogueEnding(d) ? (
        <li key={i} className={`rounded-xl border px-3 py-2 text-sm ${d.ending === 'good' ? 'border-emerald-200 bg-emerald-50' : d.ending === 'ok' ? 'border-amber-200 bg-amber-50' : 'border-red-200 bg-red-50'}`}>
          <span className="text-xs font-semibold uppercase text-slate-500">Ending{d.key ? ` #${d.key}` : ''} · </span>
          <span className="font-semibold text-slate-800">{d.title}</span> <span className="text-slate-600">{d.line}</span>
        </li>
      ) : (
        <li key={i} className="space-y-1.5">
          {d.scene && <p className="text-xs italic text-slate-500">{d.scene}</p>}
          <p className="text-sm text-slate-800">{d.key ? <span className="text-xs text-brand-500">#{d.key} </span> : null}<span className="font-semibold">{d.speaker}:</span> {d.line}</p>
          <ul className="space-y-0.5 pl-3 text-sm">
            {d.choices.map((c, k) => (
              <li key={k} className={hideAnswers ? 'text-slate-600' : colour[c.quality]}>
                {hideAnswers ? '• ' : `${mark[c.quality]} `}{c.text}
                {!hideAnswers && c.reaction ? <span className="text-slate-400"> — {c.reaction}</span> : null}
                {!hideAnswers && c.go ? <span className="text-brand-500"> → #{c.go}</span> : null}
              </li>
            ))}
          </ul>
          {!hideAnswers && d.tip && <p className="text-xs text-slate-500 pl-3">💡 {d.tip}</p>}
        </li>
      ))}
    </ol>
  )
}

function CaseStudy({ items, hideAnswers }: RendererProps) {
  const { caseItem, stages } = readCaseStudy(items.map(i => i.data))
  if (!caseItem && !stages.length) return <EmptyNote />
  return (
    <div className="space-y-3">
      {caseItem && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 space-y-1.5 text-sm">
          <p className="text-xs font-semibold uppercase text-amber-700">The case</p>
          <p className="font-semibold text-slate-900">{caseItem.title}</p>
          <p className="text-slate-700 whitespace-pre-wrap">{caseItem.situation}</p>
          {caseItem.facts && <ul className="list-disc pl-5 text-slate-700">{caseItem.facts.map((f, k) => <li key={k}>{f}</li>)}</ul>}
          {caseItem.role && <p className="font-medium text-amber-800">{caseItem.role}</p>}
        </div>
      )}
      <ol className="space-y-2">
        {stages.map((st, i) => (
          <li key={i} className="rounded-xl border border-slate-200 px-4 py-3 space-y-1 text-sm">
            <p className="font-semibold text-slate-800">Stage {i + 1} · {st.title}</p>
            <p className="text-slate-700">{st.task}</p>
            {st.info && <ul className="list-disc pl-5 text-slate-600">{st.info.map((f, k) => <li key={k}>{f}</li>)}</ul>}
            {st.phrases && <p className="text-slate-500">{st.phrases.join(' · ')}</p>}
            {!hideAnswers && st.tip && <p className="text-xs text-slate-500">💡 {st.tip}</p>}
          </li>
        ))}
      </ol>
    </div>
  )
}

function LabelIt({ items, hideAnswers }: RendererProps) {
  const rows = items.map(i => i.data as unknown as LabelItItem)
  if (!rows.length) return <EmptyNote />
  const pictures = labelItPictures(rows)
  return (
    <div className="space-y-4">
      {pictures.map(pic => (
        <div key={pic.start} className="space-y-2">
          <div className="max-w-xl">
            <LabelPicture dark={false} imageUrl={pic.image_url} points={pic.items}
              labels={hideAnswers ? undefined : pic.items.map(i => displayAnswer(i.text))} />
          </div>
          <p className="text-xs text-slate-500">
            {pic.type ? 'Students type the word for each number.' : 'Students pick the word for each number from the bank:'}
          </p>
          {!pic.type && (
            <div className="flex flex-wrap gap-1.5">
              {previewShuffle(pic.bank, pic.start + 1).map(w => (
                <span key={w} className="px-2 py-0.5 rounded-md border border-slate-200 bg-white text-slate-700 text-xs font-medium shadow-sm">{w}</span>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

function TranslateIt({ items, hideAnswers }: RendererProps) {
  const rows = items.map(i => i.data as unknown as TranslateItItem)
  if (!rows.length) return <EmptyNote />
  return (
    <ul className="space-y-2.5">
      {rows.map((r, i) => {
        const tiles = r.tiles === false ? [] : previewShuffle(
          [...sentenceTiles(r.text ?? '').map(t => ({ t, extra: false })), ...(r.extras ?? []).filter(Boolean).map(t => ({ t, extra: true }))],
          i + 1,
        )
        return (
          <li key={i} className="p-3 rounded-lg border border-slate-100 bg-slate-50/50 text-sm">
            <p className="text-slate-800 font-medium mb-2">{sourceText(r.source)}</p>
            {r.tiles === false
              ? <p className="text-xs text-slate-400 italic">Students type it in English</p>
              : (
                <div className="flex flex-wrap gap-1.5">
                  {tiles.map((x, ti) => (
                    <span key={ti}
                      className={x.extra && !hideAnswers
                        ? 'px-2 py-0.5 rounded-md border border-dashed border-slate-300 text-slate-400 text-xs'
                        : 'px-2 py-0.5 rounded-md border border-slate-200 bg-white text-slate-700 text-xs font-medium shadow-sm'}
                      title={x.extra && !hideAnswers ? 'Extra tile' : undefined}>
                      {x.t}
                    </span>
                  ))}
                </div>
              )}
            {!hideAnswers && <p className="text-emerald-700 font-medium mt-2">{displayAnswer(r.text ?? '')}</p>}
          </li>
        )
      })}
    </ul>
  )
}

function SentenceBuilder({ items, hideAnswers }: RendererProps) {
  const rows = items.map(i => i.data as unknown as SentenceBuilderItem)
  if (!rows.length) return <EmptyNote />
  return (
    <ul className="space-y-2.5">
      {rows.map((r, i) => {
        const extras = (r.extras ?? []).filter(Boolean)
        const tiles = previewShuffle(
          [...sentenceTiles(r.sentence ?? '').map(t => ({ t, extra: false })), ...extras.map(t => ({ t, extra: true }))],
          i + 1,
        )
        return (
          <li key={i} className="p-3 rounded-lg border border-slate-100 bg-slate-50/50 text-sm">
            {r.prompt && <p className="text-slate-600 italic mb-2"><InlineText text={r.prompt} /></p>}
            <div className="flex flex-wrap gap-1.5">
              {tiles.map((x, ti) => (
                <span
                  key={ti}
                  className={x.extra && !hideAnswers
                    ? 'px-2 py-0.5 rounded-md border border-dashed border-slate-300 text-slate-400 text-xs'
                    : 'px-2 py-0.5 rounded-md border border-slate-200 bg-white text-slate-700 text-xs font-medium shadow-sm'}
                  title={x.extra && !hideAnswers ? 'Extra tile' : undefined}
                >
                  {x.t}
                </span>
              ))}
            </div>
            {!hideAnswers && (
              <p className="text-emerald-700 font-medium mt-2 flex items-start gap-1.5">
                <Check className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                <span>{displayAnswer(r.sentence ?? '')}</span>
              </p>
            )}
          </li>
        )
      })}
    </ul>
  )
}

function MultipleChoice({ items, hideAnswers }: RendererProps) {
  const rows = items.map(i => i.data as unknown as MultipleChoiceItem)
  if (!rows.length) return <EmptyNote />
  return (
    <ul className="space-y-3">
      {rows.map((r, i) => (
        <li key={i}>
          <p className="text-sm font-medium text-slate-800 mb-1.5">{r.question}</p>
          <ul className="space-y-1">
            {r.options.map((opt, oi) => (
              <li
                key={oi}
                className={`text-sm px-2.5 py-1 rounded-lg border ${
                  !hideAnswers && oi === r.correctIndex
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700 font-semibold'
                    : 'border-slate-100 text-slate-600'}`}
              >
                {opt}
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  )
}

function ContentBlock({ items, hideAnswers }: RendererProps) {
  const c = primaryContentBlockItem(items)?.data as unknown as ContentBlockItem | undefined
  if (!c) return <EmptyNote />
  return (
    <div className="space-y-3">
      {c.text && c.type !== 'video' && (
        <ContentBlockText text={c.text} markdown={usesMarkdown(c.text, c.textFormat)} className="text-sm text-slate-700" />
      )}
      {/* Video intro: only once saved from the Markdown editor, same as in sessions. */}
      {c.type === 'video' && hasVisibleVideoIntro(c) && <InstructionCard text={c.text} tone="light" />}
      {c.type === 'video' && c.videoUrl && (
        <a
          href={c.videoUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-sm text-brand-600 hover:underline"
        >
          <Video className="w-4 h-4" /> Watch video
        </a>
      )}
      {c.type === 'grammar_table' && c.grammarTable?.rows?.length > 0 && (
        <div className="overflow-x-auto">
          {c.grammarTable.whenToUse && <FormattedText text={c.grammarTable.whenToUse} className="text-xs text-slate-400 mb-1.5" />}
          <table className="w-full text-sm border border-slate-100 rounded-lg overflow-hidden">
            <tbody>
              {c.grammarTable.rows.map((row, i) => (
                <tr key={i} className="border-b border-slate-100 last:border-0">
                  <td className="px-3 py-1.5 font-medium text-slate-800">{row.form}</td>
                  <td className="px-3 py-1.5 text-slate-600">{row.example}</td>
                  <td className="px-3 py-1.5 text-slate-400 text-xs">{row.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {c.type === 'vocab_cards' && c.vocabCards?.cards?.length > 0 && (
        <ul className="grid sm:grid-cols-2 gap-2">
          {c.vocabCards.cards.map((v, i) => (
            <li key={i} className="p-2.5 rounded-lg border border-slate-100">
              <p className="font-semibold text-slate-800 text-sm">
                {v.word} <span className="text-xs text-slate-400 font-normal">{v.pos}</span>
              </p>
              <FormattedText text={v.definition} className="text-xs text-slate-600 mt-0.5" />
              {v.example && <p className="text-xs text-slate-400 italic mt-0.5">{v.example}</p>}
            </li>
          ))}
        </ul>
      )}
      <NumberedList label="Discussion questions" items={c.discussionQuestions ?? []} />
      {c.trueFalseCards?.length > 0 && (
        <ul className="space-y-1.5">
          {c.trueFalseCards.map((tf, i) => (
            <li key={i} className="flex items-center justify-between gap-3 p-2 rounded-lg border border-slate-100 text-sm">
              <span className="text-slate-700">{tf.statement}</span>
              {!hideAnswers && <TrueFalseTag value={tf.isTrue} />}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function ElevatorPitch({ description, items }: RendererProps) {
  const topics = items.map(i => i.data as unknown as ElevatorPitchItem)
  const phrases = (description ?? '').split('\n').map(s => s.trim()).filter(Boolean)
  return (
    <div className="space-y-3">
      <NumberedList label="Useful phrases" items={phrases} />
      {topics.length === 0 ? <EmptyNote /> : (
        <ul className="space-y-2">
          {topics.map((t, i) => (
            <li key={i} className="p-2.5 rounded-lg border border-slate-100 text-sm">
              <p className="text-slate-800 font-medium">{t.topic}</p>
              {t.context && <p className="text-xs text-slate-400 mt-0.5">{t.context}</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function Taboo({ items }: RendererProps) {
  const cards = items.map(i => i.data as unknown as TabooItem)
  if (!cards.length) return <EmptyNote />
  return (
    <ul className="grid sm:grid-cols-2 gap-2">
      {cards.map((c, i) => (
        <li key={i} className="p-3 rounded-lg border border-slate-100">
          <p className="font-bold text-slate-800 text-sm mb-1.5">{c.word}</p>
          <ul className="space-y-0.5">
            {c.forbiddenWords.map((w, wi) => <li key={wi} className="text-xs text-rose-500">{w}</li>)}
          </ul>
        </li>
      ))}
    </ul>
  )
}

function SpeedMatch({ items, hideAnswers }: RendererProps) {
  const pairs = items.map(i => i.data as unknown as SpeedMatchItem)
  if (!pairs.length) return <EmptyNote />
  if (hideAnswers) {
    const backs = previewShuffle(pairs.map(p => p.back), pairs.length + 7)
    return (
      <div className="grid grid-cols-2 gap-2 text-sm">
        <ul className="space-y-1.5">
          {pairs.map((p, i) => <li key={i} className="p-2 rounded-lg border border-slate-100 font-medium text-slate-800">{p.front}</li>)}
        </ul>
        <ul className="space-y-1.5">
          {backs.map((b, i) => <li key={i} className="p-2 rounded-lg border border-slate-100 text-slate-600">{b}</li>)}
        </ul>
      </div>
    )
  }
  return (
    <ul className="grid sm:grid-cols-2 gap-2">
      {pairs.map((p, i) => (
        <li key={i} className="p-2.5 rounded-lg border border-slate-100 text-sm flex items-center justify-between gap-2">
          <span className="font-medium text-slate-800">{p.front}</span>
          <span className="text-slate-400">→</span>
          <span className="text-slate-600">{p.back}</span>
        </li>
      ))}
    </ul>
  )
}

function StoryBuilder({ description, items }: RendererProps) {
  const words = items.map(i => (i.data as unknown as StoryBuilderItem).word)
  return (
    <div>
      {description?.trim() && (
        <div className="mb-3">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-1">Story prompt</p>
          <FormattedText text={description} className="text-sm text-slate-700" />
        </div>
      )}
      {words.length === 0 ? <EmptyNote /> : (
        <div className="flex flex-wrap gap-1.5">
          {words.map((w, i) => (
            <span key={i} className="px-2.5 py-1 rounded-full bg-teal-50 text-teal-700 text-sm font-medium">{w}</span>
          ))}
        </div>
      )}
    </div>
  )
}

function SpeakingChallenge({ description, items }: RendererProps) {
  const words = items.map(i => (i.data as unknown as SpeakingChallengeItem).word)
  return (
    <div>
      {description?.trim() && <p className="text-sm text-slate-500 mb-2">{description}</p>}
      {words.length === 0 ? <EmptyNote /> : (
        <div className="flex flex-wrap gap-1.5">
          {words.map((w, i) => (
            <span key={i} className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-sm font-medium">{w}</span>
          ))}
        </div>
      )}
    </div>
  )
}

function PredictVerify({ description, items }: RendererProps) {
  const { questions } = parsePredictVerifyDescription(description ?? '')
  const articles = items.map(i => i.data as unknown as PredictVerifyItem)
  const questionList = questions.split('\n').map(s => s.trim()).filter(Boolean)
  return (
    <div className="space-y-3">
      <NumberedList label="Prediction questions" items={questionList} />
      {articles.length === 0 ? <EmptyNote /> : (
        <ul className="space-y-2">
          {articles.map((a, i) => (
            <li key={i} className="p-2.5 rounded-lg border border-slate-100">
              <p className="font-semibold text-slate-800 text-sm">{a.headline}</p>
              <p className="text-xs text-slate-500 mt-1 line-clamp-3">{a.text}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function WordBank({ items, hideAnswers }: RendererProps) {
  const rows = items.map(i => i.data as unknown as WordBankItem)
  if (!rows.length) return <EmptyNote />
  return (
    <ul className="space-y-3">
      {rows.map((r, i) => (
        <li key={i}>
          <p className="text-sm text-slate-700 whitespace-pre-line mb-1.5">{r.text}</p>
          <div className="flex flex-wrap gap-1.5">
            {(hideAnswers ? previewShuffle(r.wordBank, i + 3) : r.wordBank).map((w, wi) => (
              <span key={wi} className="px-2 py-0.5 rounded-full bg-brand-50 text-brand-700 text-xs font-medium">{w}</span>
            ))}
          </div>
        </li>
      ))}
    </ul>
  )
}

function WordCards({ items }: RendererProps) {
  const cards = items.map(i => i.data as unknown as WordCardsItem)
  if (!cards.length) return <EmptyNote />
  return (
    <ul className="space-y-2">
      {cards.map((c, i) => (
        <li key={i} className="flex items-center gap-3 p-2.5 rounded-lg border border-slate-100 text-sm">
          <span className="font-medium text-slate-800 flex-1 min-w-0">{c.front}</span>
          <span className="text-slate-300 shrink-0">|</span>
          <span className="text-slate-600 flex-1 min-w-0">{c.back}</span>
        </li>
      ))}
    </ul>
  )
}

function Sequence({ items, hideAnswers }: RendererProps) {
  const steps = items.map(i => (i.data as unknown as SequenceItem).text)
  if (!steps.length) return <EmptyNote />
  if (hideAnswers) {
    return (
      <ul className="space-y-1.5 text-sm text-slate-700">
        {previewShuffle(steps, steps.length + 11).map((t, i) => (
          <li key={i} className="p-2 rounded-lg border border-slate-100">{t}</li>
        ))}
      </ul>
    )
  }
  return <NumberedList items={steps} />
}

function Sorting({ items, hideAnswers }: RendererProps) {
  const categories = items.map(i => i.data as unknown as SortingCategoryItem)
  if (!categories.length) return <EmptyNote />
  if (hideAnswers) {
    const blocks = previewShuffle(categories.flatMap(c => c.blocks ?? []), categories.length + 5)
    return (
      <div className="space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {categories.map((c, i) => (
            <span key={i} className="px-2.5 py-1 rounded-lg border border-slate-200 text-slate-800 text-sm font-semibold">{c.name}</span>
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {blocks.map((b, i) => (
            <span key={i} className="px-2 py-0.5 rounded-full bg-brand-50 text-brand-700 text-xs font-medium">{b}</span>
          ))}
        </div>
      </div>
    )
  }
  return (
    <div className="grid sm:grid-cols-2 gap-3">
      {categories.map((c, i) => (
        <div key={i} className="p-3 rounded-lg border border-slate-100">
          <p className="font-semibold text-slate-800 text-sm mb-1.5">{c.name}</p>
          <div className="flex flex-wrap gap-1.5">
            {c.blocks.map((b, bi) => (
              <span key={bi} className="px-2 py-0.5 rounded-full bg-brand-50 text-brand-700 text-xs font-medium">{b}</span>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

function LessonBoard() {
  return (
    <div className="flex items-center gap-2 text-sm text-slate-500 italic p-3 rounded-lg bg-slate-50 border border-slate-100">
      <PenTool className="w-4 h-4 shrink-0" />
      Interactive whiteboard — available during live session
    </div>
  )
}

export const RENDERERS: Partial<Record<MechanicId, RendererFn>> = {
  swipe_battle: SwipeBattle,
  talk_time: TalkTime,
  mission_briefing: MissionBriefing,
  debate_roulette: DebateRoulette,
  speed_debate: SpeedDebate,
  jigsaw_reading: JigsawReading,
  drama_event: DramaEvent,
  hidden_role: HiddenRole,
  roleplay_quest: RoleplayQuest,
  word_choice: WordChoice,
  true_false: TrueFalse,
  fill_the_gap: FillTheGap,
  correct_the_mistake: CorrectTheMistake,
  find_the_mistake: FindTheMistake,
  sentence_builder: SentenceBuilder,
  translate_it: TranslateIt,
  label_it: LabelIt,
  complete_chat: CompleteChat,
  dialogue_path: DialoguePath,
  case_study: CaseStudy,
  odd_one_out: OddOneOut,
  word_formation: WordFormation,
  rephrase: Rephrase,
  listen_type: ListenType,
  listen_quiz: ListenQuiz,
  listen_choose: ListenChoose,
  listen_match: ListenMatch,
  use_the_word: UseTheWord,
  multiple_choice: MultipleChoice,
  content_block: ContentBlock,
  elevator_pitch: ElevatorPitch,
  taboo: Taboo,
  speed_match: SpeedMatch,
  story_builder: StoryBuilder,
  speaking_challenge: SpeakingChallenge,
  predict_verify: PredictVerify,
  word_bank: WordBank,
  word_cards: WordCards,
  sequence: Sequence,
  sorting: Sorting,
  lesson_board: LessonBoard,
}
