'use client'

import { SimpleItemsEditor } from '@/components/tutor/simple-items-editor'
import { oddOneOutDefinition } from './index'
import { validateOddOneOutItem } from './core'

type Raw = { id: string; position: number; data: Record<string, unknown> }

export function OddOneOutContentEditor({ set, initialItems }: { set: { id: string; title: string; mechanic_id: string }; initialItems: Raw[] }) {
  return (
    <SimpleItemsEditor
      set={set} initialItems={initialItems} noun="set"
      blurb="Odd One Out — 3–6 words; students tap the one that doesn't belong, then you ask why."
      fields={[
        { key: 'words', label: 'Words', hint: '— comma separated, the odd one with * (apple, banana, *carrot, cherry)', wide: true },
        { key: 'explanation', label: 'Why', hint: '(shown after the answer, optional)', wide: true },
      ]}
      fromData={d => {
        const o = Array.isArray(d.options) ? (d.options as string[]) : []
        return { words: o.map((w, i) => (i === d.correctIndex ? `*${w}` : w)).join(', '), explanation: String(d.explanation ?? '') }
      }}
      toData={v => {
        const words = v.words.split(',').map(w => w.trim()).filter(Boolean)
        const marked = words.map((w, i) => (w.startsWith('*') ? i : -1)).filter(i => i >= 0)
        const data: Record<string, unknown> = { options: words.map(w => w.replace(/^\*\s*/, '')), correctIndex: marked.length === 1 ? marked[0] : -1 }
        if (v.explanation.trim()) data.explanation = v.explanation.trim()
        return validateOddOneOutItem(data) ? data : null
      }}
      newItem={{ options: ['apple', 'banana', 'carrot', 'cherry'], correctIndex: 2, explanation: 'Carrot is a vegetable; the others are fruit.' }}
      invalidHint="Not saved: 3–6 different words, exactly one marked with *."
      bulkImport={oddOneOutDefinition.bulkImport}
    />
  )
}
