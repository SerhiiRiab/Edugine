import type { ReactNode } from 'react'
import { FormattedText } from '@/components/ui/formatted-text'

// ── Content Block reading text — limited Markdown ────────────────────────────
// Stored as a plain string in content_items.data.text. Everything the old
// FormattedText understood renders the same way:
//   blank line → new paragraph, single line break kept,
//   "-" "*" "•" "–" lines → bullet list, "1." / "1)" lines → numbered list,
//   **bold**.
// Added for the toolbar:
//   "# " / "## " → H2, "### " → H3, "> " → quote,
//   *italic* / _italic_, ==highlight==, [text](https://…).
// Opt-in: only texts saved from the toolbar editor (data.textFormat ===
// 'markdown') use this parser. Legacy texts keep the old FormattedText parsing
// so nothing already written changes meaning — see ContentBlockText below.
// Output is React elements only — never dangerouslySetInnerHTML — so any HTML
// a tutor (or the AI) types is shown as literal text. Links accept http(s)
// URLs only, so javascript:/data: URLs can't be produced.

type Block =
  | { kind: 'p'; text: string }
  | { kind: 'h2' | 'h3'; text: string }
  | { kind: 'quote'; text: string }
  | { kind: 'ul' | 'ol'; items: string[] }

const BULLET = /^\s*[-*•–]\s+(.*)$/
const NUMBERED = /^\s*\d+[.)]\s+(.*)$/
const HEADING = /^\s{0,3}(#{1,3})\s+(.*)$/
const QUOTE = /^\s{0,3}>\s?(.*)$/

// Stored lesson JSON can hold a non-string — coerce instead of crashing.
const asText = (v: unknown): string => (v == null ? '' : String(v))

export function parseReadingBlocks(input: unknown): Block[] {
  const blocks: Block[] = []
  let para: string[] = []
  let quote: string[] | null = null

  const flushPara = () => {
    if (para.length) blocks.push({ kind: 'p', text: para.join('\n') })
    para = []
  }
  const flushQuote = () => {
    if (quote && quote.some(l => l.trim())) blocks.push({ kind: 'quote', text: quote.join('\n') })
    quote = null
  }
  const pushListItem = (kind: 'ul' | 'ol', item: string) => {
    const last = blocks[blocks.length - 1]
    if (last && last.kind === kind) last.items.push(item)
    else blocks.push({ kind, items: [item] })
  }

  for (const line of asText(input).replace(/\r\n?/g, '\n').split('\n')) {
    const q = QUOTE.exec(line)
    if (q) {
      flushPara()
      if (!quote) quote = []
      quote.push(q[1])
      continue
    }
    flushQuote()

    const h = HEADING.exec(line)
    if (h) {
      flushPara()
      blocks.push({ kind: h[1].length === 3 ? 'h3' : 'h2', text: h[2] })
      continue
    }
    const bullet = BULLET.exec(line)
    const numbered = bullet ? null : NUMBERED.exec(line)
    if (bullet || numbered) {
      flushPara()
      pushListItem(bullet ? 'ul' : 'ol', (bullet ?? numbered)![1])
    } else if (line.trim() === '') {
      flushPara()
      // A blank line also ends a list, so the next list starts fresh
      blocks.push({ kind: 'p', text: '' })
    } else {
      para.push(line)
    }
  }
  flushPara()
  flushQuote()
  return blocks.filter(b => b.kind !== 'p' || b.text !== '')
}

// ── Inline ───────────────────────────────────────────────────────────────────

type InlineRule = {
  re: RegExp
  render: (m: RegExpExecArray, key: string, inner: (s: string) => ReactNode[]) => ReactNode
}

const INLINE_RULES: InlineRule[] = [
  {
    re: /\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g,
    render: (m, key, inner) => (
      <a key={key} href={m[2]} target="_blank" rel="noopener noreferrer nofollow"
        className="text-violet-700 underline underline-offset-2 decoration-violet-300 hover:decoration-violet-600">
        {inner(m[1])}
      </a>
    ),
  },
  {
    re: /\*\*(?=\S)([^\n]*?\S)\*\*/g,
    render: (m, key, inner) => <strong key={key} className="font-bold">{inner(m[1])}</strong>,
  },
  {
    re: /==(?=[^\s=])([^\n]*?[^\s=])==/g,
    render: (m, key, inner) => (
      <mark key={key} className="bg-yellow-200/90 text-inherit rounded px-[0.15em] box-decoration-clone">
        {inner(m[1])}
      </mark>
    ),
  },
  {
    re: /(?<!\*)\*(?=[^\s*])([^*\n]*?[^\s*])\*(?!\*)/g,
    render: (m, key, inner) => <em key={key} className="italic">{inner(m[1])}</em>,
  },
  {
    re: /(?<![\p{L}\p{N}_])_(?=[^\s_])([^_\n]*?[^\s_])_(?![\p{L}\p{N}_])/gu,
    render: (m, key, inner) => <em key={key} className="italic">{inner(m[1])}</em>,
  },
]

// Earliest match wins; on a tie the rule listed first wins (bold before italic).
export function renderInline(input: string, keyPrefix = 'i'): ReactNode[] {
  const out: ReactNode[] = []
  let rest = input
  let n = 0
  while (rest) {
    let best: { m: RegExpExecArray; rule: InlineRule } | null = null
    for (const rule of INLINE_RULES) {
      rule.re.lastIndex = 0
      const m = rule.re.exec(rest)
      if (m && (!best || m.index < best.m.index)) best = { m, rule }
    }
    if (!best) { out.push(rest); break }
    if (best.m.index > 0) out.push(rest.slice(0, best.m.index))
    const key = `${keyPrefix}-${n++}`
    out.push(best.rule.render(best.m, key, s => renderInline(s, key)))
    rest = rest.slice(best.m.index + best.m[0].length)
  }
  return out
}

// ── Renderers ────────────────────────────────────────────────────────────────

/** The formatted text itself; inherits font size and colour from its parent. */
export function ReadingText({ text, className = '' }: { text: unknown; className?: string }) {
  return (
    <div className={`[&>*+*]:mt-[0.9em] ${className}`}>
      {parseReadingBlocks(text).map((b, i) => {
        const k = `b${i}`
        switch (b.kind) {
          case 'h2':
            return <h2 key={k} className="text-[1.35em] font-bold leading-snug mt-[1.2em]! first:mt-0!">{renderInline(b.text, k)}</h2>
          case 'h3':
            return <h3 key={k} className="text-[1.15em] font-semibold leading-snug mt-[1.1em]! first:mt-0!">{renderInline(b.text, k)}</h3>
          case 'quote':
            return (
              <blockquote key={k} className="border-l-4 border-violet-300 pl-4 italic text-slate-600 whitespace-pre-line">
                {renderInline(b.text, k)}
              </blockquote>
            )
          case 'ul':
          case 'ol': {
            const List = b.kind
            return (
              <List key={k} className={`${b.kind === 'ul' ? 'list-disc' : 'list-decimal'} pl-[1.4em] space-y-[0.3em]`}>
                {b.items.map((item, j) => (
                  <li key={j} className="whitespace-pre-line pl-[0.2em]">{renderInline(item, `${k}-${j}`)}</li>
                ))}
              </List>
            )
          }
          default:
            return <p key={k} className="whitespace-pre-line">{renderInline(b.text, k)}</p>
        }
      })}
    </div>
  )
}

// Three reading sizes; step 1 is the default (17px mobile / 18px desktop).
export const READING_SIZES = [
  'text-[15px] sm:text-[16px]',
  'text-[17px] sm:text-[18px]',
  'text-[20px] sm:text-[21px]',
] as const
export const DEFAULT_READING_SIZE = 1

/**
 * Whether a text should render as Markdown: it opted in (saved from the
 * toolbar editor), or it plainly uses Markdown the old parser can't show —
 * a ==highlight==, a "## " heading, a "> " quote or an inline *italic*.
 * Texts imported through the API carry no textFormat, so without this they
 * showed the raw marks. Legacy texts have none of these, so they keep the
 * old parsing. Pure; tested in reading-text.test.ts.
 */
export function usesMarkdown(text: unknown, textFormat?: string | null): boolean {
  if (textFormat === 'markdown') return true
  const t = asText(text)
  return /==(?=[^\s=])[^\n]*?[^\s=]==/.test(t)
    || /^\s{0,3}#{1,3}\s+\S/m.test(t)
    || /^\s{0,3}>\s?\S/m.test(t)
    || /(?<![*\w])\*(?=[^\s*])[^*\n]*?[^\s*]\*(?![*\w])/.test(t)
}

/** Picks the renderer by format: Markdown when the text opted in or uses
 *  Markdown marks (`usesMarkdown`); otherwise the old FormattedText parsing. */
export function ContentBlockText({
  text,
  markdown,
  className = '',
}: {
  text: unknown
  markdown: boolean
  className?: string
}) {
  // Also catches texts with Markdown marks but no flag (homework, tests).
  return markdown || usesMarkdown(text)
    ? <ReadingText text={text} className={className} />
    : <FormattedText text={typeof text === 'string' ? text : text == null ? '' : String(text)} className={className} />
}

/** White "paper" card with dark text, ~70ch line length, centred. */
export function ReadingPaper({
  text,
  markdown,
  size = DEFAULT_READING_SIZE,
  className = '',
}: {
  text: unknown
  /** true = data.textFormat === 'markdown'; false = legacy text */
  markdown: boolean
  size?: number
  className?: string
}) {
  const sizeClass = READING_SIZES[Math.min(Math.max(size, 0), READING_SIZES.length - 1)]
  return (
    <div className={`play-keep bg-white text-slate-900 rounded-2xl shadow-lg ring-1 ring-black/5 px-5 py-6 sm:px-10 sm:py-9 ${className}`}>
      <ContentBlockText
        text={text}
        markdown={markdown}
        // Legacy FormattedText sets its own space-y-2; the paper adds the
        // reading rhythm on top without changing what gets parsed.
        className={`max-w-[70ch] mx-auto leading-[1.6] break-words ${sizeClass} ${markdown || usesMarkdown(text) ? '' : 'space-y-[0.9em]'}`}
      />
    </div>
  )
}

// Inline Markdown colours tuned for the dark student background: the
// reading-paper defaults (yellow mark, violet-700 link, slate-600 quote)
// would be unreadable on slate-800.
const DARK_MARKDOWN =
  '[&_mark]:bg-yellow-300/25 [&_mark]:text-yellow-50 [&_a]:text-violet-300 [&_a]:decoration-violet-400/60 ' +
  '[&_blockquote]:text-slate-300 [&_blockquote]:border-violet-500/60'

/** Video intro card: the same instruction-card look other activities use
 *  (e.g. Mission Briefing's scenario, Talk Time's task), not the white paper,
 *  which is kept for Reading mode. Always Markdown. `tone` follows the
 *  surface: dark for the student player, light for host / tutor screens. */
export function InstructionCard({
  text,
  tone,
  className = '',
}: {
  text: unknown
  tone: 'dark' | 'light'
  className?: string
}) {
  const card = tone === 'dark'
    ? 'bg-slate-800 border border-slate-700 text-slate-200'
    : 'bg-slate-50 border border-slate-200 text-slate-700'
  return (
    <div className={`rounded-2xl px-5 py-4 ${card} ${className}`}>
      <ReadingText
        text={text}
        className={`text-sm leading-relaxed break-words ${tone === 'dark' ? DARK_MARKDOWN : ''}`}
      />
    </div>
  )
}
