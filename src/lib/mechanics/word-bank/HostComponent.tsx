'use client'

import { ChevronDown, Eye, KeyRound, StopCircle, Users, CheckCircle2 } from 'lucide-react'
import type { MechanicHostProps } from '@/lib/mechanics/types'
import type { WordBankIndividualState, WordBankSharedState, WordBankBlank } from './types'
import { avatarBg } from '@/lib/avatar-colors'
import { hardestGaps, isWordBankFillCorrect, wordBankExtras, wordBankGapStats } from './host-view'

export function WordBankHostComponent(_props: MechanicHostProps<WordBankIndividualState>) {
  return null
}

// ── Internal types ────────────────────────────────────────────────────────────

interface WBItem {
  text: string
  blanks: WordBankBlank[]
  wordBank: string[]
}

// ── NavButtons ────────────────────────────────────────────────────────────────

interface NavProps {
  isLesson: boolean
  isLastActivity: boolean
  isAdvancing: boolean
  onNextActivity: () => void
  onEndLesson: () => void
  onEndGame: () => void
}

function NavButtons({ isLesson, isLastActivity, isAdvancing, onNextActivity, onEndLesson, onEndGame }: NavProps) {
  if (isLesson) {
    return (
      <div className="flex gap-3">
        <button
          onClick={onEndLesson}
          disabled={isAdvancing}
          className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl
            border border-slate-200 bg-white hover:bg-red-50 hover:border-red-200
            hover:text-red-600 text-slate-400 text-sm font-semibold
            disabled:opacity-50 transition-colors"
        >
          <StopCircle className="w-4 h-4" />End lesson
        </button>
        {!isLastActivity && (
          <button
            onClick={onNextActivity}
            disabled={isAdvancing}
            className="flex-1 flex items-center justify-center gap-2 bg-violet-600
              hover:bg-violet-700 disabled:opacity-50 text-white font-bold
              py-3 rounded-xl text-sm transition-colors shadow-sm"
          >
            {isAdvancing ? 'Loading...' : 'Next activity →'}
          </button>
        )}
        {isLastActivity && (
          <button
            onClick={onEndLesson}
            disabled={isAdvancing}
            className="flex-1 flex items-center justify-center gap-2 bg-emerald-500
              hover:bg-emerald-600 disabled:opacity-50 text-white font-bold
              py-3 rounded-xl text-sm transition-colors shadow-sm"
          >
            {isAdvancing ? 'Finishing...' : 'Finish lesson!'}
          </button>
        )}
      </div>
    )
  }
  return (
    <button
      onClick={onEndGame}
      disabled={isAdvancing}
      className="w-full flex items-center justify-center gap-2 py-3 rounded-xl
        border border-slate-200 bg-white hover:bg-red-50 hover:border-red-200
        hover:text-red-600 text-slate-400 text-sm font-semibold
        disabled:opacity-50 transition-colors"
    >
      <StopCircle className="w-4 h-4" />End game
    </button>
  )
}

// ── Avatar helpers ────────────────────────────────────────────────────────────

// ── HostParticipant ───────────────────────────────────────────────────────────

interface HostParticipant {
  id: string
  nickname: string
  online: boolean
  cardIndex: number
  score: number
  correctCount: number
  totalSwipes: number
  wbFills?: (string | null)[]
  wbResults?: boolean[]
  wbLive?: (string | null)[]  // what's placed before Submit (word_bank_individual_fill)
}

// ── Passage with numbered gaps ────────────────────────────────────────────────

type GapLook = 'empty' | 'placed' | 'right' | 'wrong' | 'key'

function Gap({ n, word, look, answer, dark }: {
  n: number; word: string | null; look: GapLook; answer?: string; dark: boolean
}) {
  const tone = dark
    ? {
        empty: 'border-dashed border-slate-500 text-slate-500',
        placed: 'border-sky-500 bg-sky-900/40 text-sky-100',
        right: 'border-emerald-500 bg-emerald-900/50 text-emerald-200',
        wrong: 'border-rose-500 bg-rose-900/40 text-rose-200',
        key: 'border-emerald-500 bg-emerald-900/50 text-emerald-200',
      }
    : {
        empty: 'border-dashed border-slate-300 text-slate-300',
        placed: 'border-sky-300 bg-sky-50 text-sky-800',
        right: 'border-emerald-300 bg-emerald-50 text-emerald-800',
        wrong: 'border-rose-300 bg-rose-50 text-rose-700',
        key: 'border-emerald-300 bg-emerald-50 text-emerald-800',
      }
  return (
    <span className={`inline-flex items-baseline gap-1 mx-0.5 px-1.5 py-px rounded-md border text-[0.92em] font-semibold align-baseline ${tone[look]}`}>
      <sup className={`text-[9px] font-bold ${dark ? 'text-slate-400' : 'text-slate-400'}`}>{n}</sup>
      {look === 'wrong'
        ? <><span className="line-through decoration-2 opacity-80">{word || '—'}</span><span className={dark ? 'text-emerald-300' : 'text-emerald-600'}>→ {answer}</span></>
        : <span className={look === 'empty' ? 'min-w-[2.5rem] inline-block' : ''}>{word ?? '\u00a0'}</span>}
    </span>
  )
}

/** The text with each ___ as a numbered gap. */
function Passage({ text, gaps, dark = false, className = '' }: {
  text: string
  gaps: { word: string | null; look: GapLook; answer?: string }[]
  dark?: boolean
  className?: string
}) {
  const parts = text.split('___')
  return (
    <p className={`leading-loose whitespace-pre-wrap ${dark ? 'text-slate-100' : 'text-slate-700'} ${className}`}>
      {parts.map((part, i) => (
        <span key={i}>
          {part}
          {i < gaps.length && i < parts.length - 1 && <Gap n={i + 1} dark={dark} {...gaps[i]} />}
        </span>
      ))}
    </p>
  )
}

/** The text with the answers, and the bank (extra words greyed): the key, for the host only. */
function AnswerKey({ text, blanks, bank, title = 'Text & answers' }: {
  text: string; blanks: WordBankBlank[]; bank: string[]; title?: string
}) {
  const extras = wordBankExtras(bank, blanks.map(b => b.answer))
  return (
    <details open className="group bg-white rounded-2xl border border-slate-200 shadow-sm">
      <summary className="flex items-center gap-2 px-4 py-3 cursor-pointer select-none list-none">
        <KeyRound className="w-4 h-4 text-emerald-600" />
        <span className="text-sm font-bold text-slate-700">{title}</span>
        <span className="text-xs text-slate-400">· only you see the answers</span>
        <ChevronDown className="w-4 h-4 text-slate-400 ml-auto transition-transform group-open:rotate-180" />
      </summary>
      <div className="px-4 pb-4 space-y-3">
        <Passage text={text} className="text-sm" gaps={blanks.map(b => ({ word: b.answer, look: 'key' as const }))} />
        {extras.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100">
            <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 mr-1">Extra words in the bank</span>
            {extras.map(w => (
              <span key={w} className="px-2 py-0.5 rounded-md border border-slate-200 bg-slate-50 text-xs text-slate-500">{w}</span>
            ))}
          </div>
        )}
      </div>
    </details>
  )
}

// ── WordBankIndividualHostPanel ───────────────────────────────────────────────

export interface WordBankIndividualHostPanelProps {
  items: WBItem[]
  participants: HostParticipant[]
  isLastActivity: boolean
  isAdvancing: boolean
  isLesson: boolean
  onNextActivity: () => void
  onEndLesson: () => void
  onEndGame: () => void
}

export function WordBankIndividualHostPanel({
  items, participants, isLastActivity, isAdvancing, isLesson,
  onNextActivity, onEndLesson, onEndGame,
}: WordBankIndividualHostPanelProps) {
  const text = items.map(i => i.text).join('\n\n')
  const blanks = items.flatMap(i => i.blanks)
  const bank = items.flatMap(i => i.wordBank)
  const submitted = participants.filter(p => p.wbFills !== undefined)
  const stats = wordBankGapStats(blanks.map(b => b.answer), participants)
  const hardest = hardestGaps(stats)
  const classPct = submitted.length > 0 && blanks.length > 0
    ? Math.round(stats.reduce((n, s) => n + s.correct, 0) / (submitted.length * blanks.length) * 100)
    : null

  return (
    <div className="space-y-4">
      {/* Class at a glance */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm px-4 py-3 space-y-2.5">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
          <span className="font-bold text-slate-700">
            <span className="text-emerald-600 tabular-nums">{submitted.length}</span> of {participants.length} submitted
          </span>
          {participants.length > submitted.length && (
            <span className="text-slate-400">{participants.length - submitted.length} still working</span>
          )}
          {classPct !== null && (
            <span className="ml-auto text-slate-500">Class: <span className="font-bold text-slate-700 tabular-nums">{classPct}%</span> right</span>
          )}
        </div>
        {submitted.length > 0 && blanks.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {stats.map(s => {
              const r = s.correct / s.of
              return (
                <span key={s.gap} title={`Gap ${s.gap + 1} (${s.answer}): ${s.correct} of ${s.of} right`}
                  className={`px-2 py-0.5 rounded-md border text-xs font-semibold tabular-nums ${
                    r >= 0.8 ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : r >= 0.6 ? 'border-amber-200 bg-amber-50 text-amber-700'
                    : 'border-rose-200 bg-rose-50 text-rose-700'
                  }`}>
                  {s.gap + 1}. {s.answer} · {s.correct}/{s.of}
                </span>
              )
            })}
          </div>
        )}
        {hardest.length > 0 && (
          <p className="text-xs text-rose-600">
            <span className="font-semibold">Go over:</span>{' '}
            {hardest.map(s => `gap ${s.gap + 1} (${s.answer})`).join(', ')}
          </p>
        )}
      </div>

      {blanks.length > 0 && <AnswerKey text={text} blanks={blanks} bank={bank} />}

      {/* Each student: their text as they see it */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {participants.map((p, i) => (
          <StudentCard key={p.id} p={p} index={i} text={text} blanks={blanks} />
        ))}
        {participants.length === 0 && (
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-8 flex flex-col items-center gap-3">
            <Users className="w-8 h-8 text-slate-300" />
            <p className="text-slate-400 text-sm">No participants yet</p>
          </div>
        )}
      </div>

      <NavButtons
        isLesson={isLesson} isLastActivity={isLastActivity} isAdvancing={isAdvancing}
        onNextActivity={onNextActivity} onEndLesson={onEndLesson} onEndGame={onEndGame}
      />
    </div>
  )
}

function StudentCard({ p, index, text, blanks }: {
  p: HostParticipant; index: number; text: string; blanks: WordBankBlank[]
}) {
  const submitted = p.wbFills !== undefined && p.wbResults !== undefined
  const fills = submitted ? p.wbFills! : (p.wbLive ?? [])
  const placed = fills.filter(Boolean).length
  const right = p.wbResults?.filter(Boolean).length ?? 0
  const total = blanks.length
  const pct = total > 0 ? Math.round(((submitted ? right : placed) / total) * 100) : 0
  const gaps = blanks.map((b, bi) => {
    const word = fills[bi] ?? null
    const look: GapLook = submitted ? (p.wbResults![bi] ? 'right' : 'wrong') : word ? 'placed' : 'empty'
    return { word, look, answer: b.answer }
  })

  return (
    <div className={`bg-white rounded-2xl border p-4 space-y-3 ${submitted ? 'border-emerald-200' : 'border-slate-200'}`}>
      <div className="flex items-center gap-3">
        <div className={`relative w-9 h-9 rounded-full flex items-center justify-center font-bold text-sm text-white shrink-0 ${avatarBg(index)}`}>
          {p.nickname[0].toUpperCase()}
          <span className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white ${p.online ? 'bg-emerald-400' : 'bg-slate-300'}`}
            title={p.online ? 'Live' : 'Disconnected'} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-bold text-slate-800 truncate text-sm">{p.nickname}</p>
          <p className="text-xs mt-0.5">
            {submitted
              ? <span className="text-emerald-600 font-semibold inline-flex items-center gap-1"><CheckCircle2 className="w-3 h-3" />Submitted · {right}/{total} right</span>
              : <span className="text-slate-400">{placed === 0 ? 'Not started' : `Placed ${placed}/${total}`}{!p.online && ' · disconnected'}</span>}
          </p>
        </div>
        <div className="text-right shrink-0">
          <p className="text-lg font-black text-violet-600 tabular-nums">{p.score}</p>
          <p className="text-[10px] text-slate-400">pts</p>
        </div>
      </div>

      <div>
        <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wide mb-1">
          {submitted ? 'Their answers' : 'Student sees'}
        </p>
        <div className="rounded-xl bg-slate-900 border border-slate-700 px-3.5 py-2.5 max-h-56 overflow-y-auto">
          <Passage text={text} gaps={gaps} dark className="text-xs" />
        </div>
      </div>

      <div className="space-y-1">
        <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
          <div className={`h-full rounded-full transition-all ${submitted ? 'bg-emerald-500' : 'bg-sky-500'}`} style={{ width: `${pct}%` }} />
        </div>
        <div className="flex justify-between text-[10px] text-slate-400">
          <span>{submitted ? `${right} of ${total} gaps right` : `${placed} of ${total} gaps filled`}</span>
          <span className="font-semibold">{pct}%</span>
        </div>
      </div>
    </div>
  )
}

// ── WordBankSharedHostPanel ───────────────────────────────────────────────────

export interface WordBankSharedHostPanelProps {
  state: WordBankSharedState
  items: WBItem[]
  participants: HostParticipant[]
  isLastActivity: boolean
  isAdvancing: boolean
  isLesson: boolean
  onReveal: () => void
  onNextActivity: () => void
  onEndLesson: () => void
  onEndGame: () => void
}

export function WordBankSharedHostPanel({
  state, items, participants, isLastActivity, isAdvancing, isLesson,
  onReveal, onNextActivity, onEndLesson, onEndGame,
}: WordBankSharedHostPanelProps) {
  const text = items.map(i => i.text).join('\n\n')
  const blanks = items.flatMap(i => i.blanks)
  const bank = items.flatMap(i => i.wordBank)
  const fills: (string | null)[] = blanks.map((_, i) => state.fills[i] ?? null)
  const filled = fills.filter(Boolean).length
  const rightNow = blanks.filter((b, i) => fills[i] && isWordBankFillCorrect(fills[i], b.answer)).length
  const total = blanks.length
  const online = participants.filter(p => p.online)
  const usedWords = Object.values(state.fills).map(w => w.toLowerCase())
  const pool = [...bank]

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm px-4 py-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        <span className="font-bold text-slate-700"><span className="tabular-nums text-sky-600">{filled}</span> of {total} gaps filled</span>
        {state.revealed
          ? <span className="text-emerald-600 font-semibold inline-flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" />Answers shown · {rightNow}/{total} right</span>
          : filled > 0 && <span className="text-slate-500">right so far: <span className="font-bold text-slate-700 tabular-nums">{rightNow}/{filled}</span> <span className="text-xs text-slate-400">(only you see this)</span></span>}
        <span className="ml-auto text-xs text-slate-400">{online.length} online</span>
      </div>

      <div>
        <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wide mb-1">Students see</p>
        <div className="bg-slate-900 rounded-2xl border border-slate-700 px-5 py-4 space-y-4 shadow-sm">
          <Passage text={text} dark className="text-sm"
            gaps={blanks.map((b, i) => {
              const word = fills[i]
              const look: GapLook = !word ? 'empty' : state.revealed ? (isWordBankFillCorrect(word, b.answer) ? 'right' : 'wrong') : 'placed'
              return { word, look, answer: b.answer }
            })} />
          {!state.revealed && pool.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-3 border-t border-slate-700">
              {pool.map((word, i) => {
                const k = word.toLowerCase()
                const idx = usedWords.indexOf(k)
                const used = idx !== -1
                if (used) usedWords.splice(idx, 1)
                return (
                  <span key={i} className={`px-2.5 py-1 rounded-lg text-xs font-semibold border ${
                    used ? 'border-slate-700 text-slate-600 line-through' : 'border-slate-600 bg-slate-800 text-slate-200'
                  }`}>{word}</span>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {!state.revealed && blanks.length > 0 && <AnswerKey text={text} blanks={blanks} bank={bank} title="Answers" />}

      {online.length > 0 && (
        <div className="flex items-center gap-2 flex-wrap">
          {online.map((p, i) => (
            <div key={p.id} className="flex items-center gap-1.5 text-xs text-slate-500">
              <div className={`w-5 h-5 rounded-full flex items-center justify-center text-white text-[10px] font-bold ${avatarBg(i)}`}>
                {p.nickname[0].toUpperCase()}
              </div>
              {p.nickname}
            </div>
          ))}
        </div>
      )}

      {!state.revealed && (
        <button
          onClick={onReveal}
          className="w-full flex items-center justify-center gap-2 py-3 rounded-xl
            bg-amber-500 hover:bg-amber-600 text-white font-bold text-sm transition-colors shadow-sm"
        >
          <Eye className="w-4 h-4" />Show Answers
        </button>
      )}

      <NavButtons
        isLesson={isLesson} isLastActivity={isLastActivity} isAdvancing={isAdvancing}
        onNextActivity={onNextActivity} onEndLesson={onEndLesson} onEndGame={onEndGame}
      />
    </div>
  )
}
