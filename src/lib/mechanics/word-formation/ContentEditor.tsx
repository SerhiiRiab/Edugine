'use client'

import { SimpleItemsEditor } from '@/components/tutor/simple-items-editor'
import { wordFormationDefinition } from './index'
import { validateWordFormationItem } from './core'

type Raw = { id: string; position: number; data: Record<string, unknown> }

export function WordFormationContentEditor({ set, initialItems }: { set: { id: string; title: string; mechanic_id: string }; initialItems: Raw[] }) {
  return (
    <SimpleItemsEditor
      set={set} initialItems={initialItems} noun="sentence"
      blurb="Word Formation — a sentence with a gap and a base word in capitals; students write the right form."
      fields={[
        { key: 'sentence', label: 'Sentence', hint: '— ___ for the gap', wide: true },
        { key: 'base', label: 'Base word' },
        { key: 'answer', label: 'Right form', hint: '(others after /)' },
      ]}
      fromData={d => ({ sentence: String(d.sentence ?? ''), base: String(d.base ?? ''), answer: String(d.answer ?? '') })}
      toData={v => {
        const data = { sentence: v.sentence.trim(), base: v.base.trim().toUpperCase(), answer: v.answer.trim() }
        return validateWordFormationItem(data) ? data : null
      }}
      newItem={{ sentence: 'She was very ___ in her new job.', base: 'SUCCESS', answer: 'successful' }}
      invalidHint="Not saved: the sentence needs exactly one ___, a base word and the right form."
      bulkImport={wordFormationDefinition.bulkImport}
    />
  )
}
