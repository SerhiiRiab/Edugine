'use client'

import { useRef } from 'react'
import type { ComponentType, KeyboardEvent } from 'react'
import {
  Bold, Italic, Highlighter, Heading2, Heading3, List, ListOrdered, Quote, Link2,
} from 'lucide-react'
import { ReadingPaper, InstructionCard } from './reading-text'

// Content Block text editor: a plain textarea that stores limited Markdown
// (see reading-text.tsx), a small toolbar that inserts that Markdown, and a live
// preview rendered exactly as students see it. No fonts, colours or sizes.

type LineKind = 'h2' | 'h3' | 'ul' | 'ol' | 'quote'

const LINE_PREFIX: Record<Exclude<LineKind, 'ol'>, string> = {
  h2: '## ', h3: '### ', ul: '- ', quote: '> ',
}
const LINE_MATCH: Record<LineKind, RegExp> = {
  h2: /^\s{0,3}#{1,2}\s+/,
  h3: /^\s{0,3}###\s+/,
  ul: /^\s*[-*•–]\s+/,
  ol: /^\s*\d+[.)]\s+/,
  quote: /^\s{0,3}>\s?/,
}
// Any block prefix — stripped before applying a new one, so H2 → H3 or
// bullet → numbered switches instead of stacking.
const ANY_PREFIX = /^\s{0,3}(#{1,3}\s+|>\s?|[-*•–]\s+|\d+[.)]\s+)/

interface Props {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  /** How the live preview looks: the white reading paper (Reading mode) or
   *  the instruction card (Video intro). */
  previewStyle?: 'paper' | 'instruction'
}

export function ReadingTextEditor({ value, onChange, placeholder, previewStyle = 'paper' }: Props) {
  const ref = useRef<HTMLTextAreaElement>(null)

  // Replace [start, end) and then select [selStart, selEnd). Goes through
  // execCommand('insertText') when the browser supports it so Ctrl+Z still
  // undoes toolbar edits; falls back to setting the value directly.
  function replaceRange(start: number, end: number, replacement: string, selStart: number, selEnd: number) {
    const ta = ref.current
    if (!ta) return
    const expected = ta.value.slice(0, start) + replacement + ta.value.slice(end)
    ta.focus()
    ta.setSelectionRange(start, end)
    let ok = false
    try {
      ok = replacement !== '' && document.execCommand('insertText', false, replacement)
    } catch { ok = false }
    if (!ok || ta.value !== expected) onChange(expected)
    requestAnimationFrame(() => {
      ref.current?.focus()
      ref.current?.setSelectionRange(selStart, selEnd)
    })
  }

  function wrap(marker: string, placeholderText: string) {
    const ta = ref.current
    if (!ta) return
    const { selectionStart: s, selectionEnd: e, value: v } = ta
    // Already wrapped → unwrap (toggle)
    if (s >= marker.length && v.slice(s - marker.length, s) === marker && v.slice(e, e + marker.length) === marker) {
      const inner = v.slice(s, e)
      replaceRange(s - marker.length, e + marker.length, inner, s - marker.length, e - marker.length)
      return
    }
    const selected = v.slice(s, e)
    // Keep surrounding spaces outside the markers, or the Markdown won't parse
    const lead = selected.match(/^\s*/)![0]
    const trail = selected.slice(lead.length).match(/\s*$/)![0]
    const core = selected.slice(lead.length, selected.length - trail.length) || placeholderText
    const replacement = `${lead}${marker}${core}${marker}${trail}`
    const coreStart = s + lead.length + marker.length
    replaceRange(s, e, replacement, coreStart, coreStart + core.length)
  }

  function setLines(kind: LineKind) {
    const ta = ref.current
    if (!ta) return
    const { selectionStart: s, value: v } = ta
    let e = ta.selectionEnd
    if (e > s && v[e - 1] === '\n') e -= 1 // selection ending at a line break doesn't include the next line
    const lineStart = v.lastIndexOf('\n', s - 1) + 1
    const nl = v.indexOf('\n', e)
    const lineEnd = nl === -1 ? v.length : nl
    const lines = v.slice(lineStart, lineEnd).split('\n')
    const content = lines.filter(l => l.trim())
    const allAlready = content.length > 0 && content.every(l => LINE_MATCH[kind].test(l))

    let n = 0
    const next = lines.map(line => {
      if (!line.trim() && lines.length > 1) return line
      const bare = line.replace(ANY_PREFIX, '')
      if (allAlready) return bare
      n += 1
      return (kind === 'ol' ? `${n}. ` : LINE_PREFIX[kind]) + bare
    }).join('\n')

    const single = lines.length === 1
    replaceRange(lineStart, lineEnd, next, single ? lineStart + next.length : lineStart, lineStart + next.length)
  }

  function addLink() {
    const ta = ref.current
    if (!ta) return
    const { selectionStart: s, selectionEnd: e, value: v } = ta
    const raw = window.prompt('Link address (https://…)')?.trim()
    if (!raw) return
    const url = (/^https?:\/\//i.test(raw) ? raw : `https://${raw}`)
      .replace(/\s/g, '%20').replace(/\(/g, '%28').replace(/\)/g, '%29')
    const label = v.slice(s, e).replace(/[[\]\n]/g, ' ').trim() || 'link text'
    const replacement = `[${label}](${url})`
    replaceRange(s, e, replacement, s + 1, s + 1 + label.length)
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return
    const key = e.key.toLowerCase()
    if (key === 'b' && !e.shiftKey) { e.preventDefault(); wrap('**', 'bold text') }
    else if (key === 'i' && !e.shiftKey) { e.preventDefault(); wrap('*', 'italic text') }
    else if (key === 'h' && e.shiftKey) { e.preventDefault(); wrap('==', 'key word') }
    else if (key === 'k' && !e.shiftKey) { e.preventDefault(); addLink() }
  }

  const tools: Array<{ label: string; Icon: ComponentType<{ className?: string }>; run: () => void } | 'sep'> = [
    { label: 'Bold (Ctrl+B)', Icon: Bold, run: () => wrap('**', 'bold text') },
    { label: 'Italic (Ctrl+I)', Icon: Italic, run: () => wrap('*', 'italic text') },
    { label: 'Highlight target vocabulary (Ctrl+Shift+H)', Icon: Highlighter, run: () => wrap('==', 'key word') },
    'sep',
    { label: 'Heading', Icon: Heading2, run: () => setLines('h2') },
    { label: 'Subheading', Icon: Heading3, run: () => setLines('h3') },
    'sep',
    { label: 'Bullet list', Icon: List, run: () => setLines('ul') },
    { label: 'Numbered list', Icon: ListOrdered, run: () => setLines('ol') },
    { label: 'Quote', Icon: Quote, run: () => setLines('quote') },
    { label: 'Link (Ctrl+K)', Icon: Link2, run: addLink },
  ]

  return (
    <div className="space-y-3">
      <div className="rounded-xl border-2 border-slate-200 bg-white focus-within:border-orange-400
        focus-within:ring-2 focus-within:ring-orange-100 transition-colors overflow-hidden">
        <div role="toolbar" aria-label="Text formatting"
          className="flex flex-wrap items-center gap-0.5 border-b border-slate-200 bg-slate-50 px-1.5 py-1">
          {tools.map((t, i) => t === 'sep'
            ? <span key={i} className="mx-1 h-5 w-px bg-slate-200" aria-hidden />
            : (
              <button
                key={t.label}
                type="button"
                title={t.label}
                aria-label={t.label}
                // Keep the textarea's selection: don't let the button take focus on mousedown
                onMouseDown={e => e.preventDefault()}
                onClick={t.run}
                className="p-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-200/70 transition-colors"
              >
                <t.Icon className="w-4 h-4" />
              </button>
            ))}
        </div>
        <textarea
          ref={ref}
          value={value}
          onChange={e => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          rows={12}
          className="block w-full text-sm text-slate-800 bg-white outline-none px-4 py-3 resize-y
            placeholder:text-slate-300 leading-relaxed font-mono"
        />
      </div>

      <p className="text-[11px] text-slate-400">
        **bold** · *italic* · ==highlight== · ## Heading · ### Subheading · - bullet · 1. numbered · &gt; quote ·
        [text](https://…)
      </p>

      {value.trim() && (
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400 mb-1.5">
            Preview — what students see
          </p>
          <div className="rounded-xl bg-slate-900 p-3 sm:p-5 max-h-[32rem] overflow-y-auto">
            {/* Always Markdown: saving from this editor marks the text as Markdown */}
            {previewStyle === 'instruction'
              ? <InstructionCard text={value} tone="dark" />
              : <ReadingPaper text={value} markdown />}
          </div>
        </div>
      )}
    </div>
  )
}
