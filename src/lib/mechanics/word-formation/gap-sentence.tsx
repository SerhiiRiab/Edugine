'use client'

import { Fragment } from 'react'
import { GAP } from './core'

/** A sentence with one gap: an inline input where «___» is. */
export function GapSentence({ sentence, value, onChange, onEnter, disabled, state, placeholder, wide }: {
  sentence: string
  value: string
  onChange: (v: string) => void
  onEnter?: () => void
  disabled?: boolean
  /** After the check: green / red. */
  state?: boolean | null
  placeholder?: string
  /** Room for several words (Rephrase). */
  wide?: boolean
}) {
  const [before, after] = sentence.split(GAP)
  return (
    <p className="text-lg leading-loose text-white">
      {before}
      <input
        value={value}
        onChange={e => onChange(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter' && onEnter) { e.preventDefault(); onEnter() } }}
        disabled={disabled}
        maxLength={150}
        autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false}
        placeholder={placeholder}
        aria-label="The gap"
        size={Math.max(wide ? 16 : 8, value.length + 1)}
        className={`mx-1 inline-block max-w-full rounded-lg border-b-2 bg-slate-800 px-2 py-0.5 text-center font-semibold text-white focus:outline-none ${
          state === true ? 'border-emerald-400 text-emerald-200' : state === false ? 'border-red-400 text-red-200' : 'border-violet-400'
        }`}
      />
      {after !== undefined && <Fragment>{after}</Fragment>}
    </p>
  )
}

/** The sentence with the gap shown as a line (host, preview). */
export function gapText(sentence: string, fill = '_____'): string {
  return sentence.replace(GAP, fill)
}
