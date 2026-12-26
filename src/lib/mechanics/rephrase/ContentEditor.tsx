'use client'

import { SimpleItemsEditor } from '@/components/tutor/simple-items-editor'
import { rephraseDefinition } from './index'
import { validateRephraseItem } from './core'

type Raw = { id: string; position: number; data: Record<string, unknown> }

export function RephraseContentEditor({ set, initialItems }: { set: { id: string; title: string; mechanic_id: string }; initialItems: Raw[] }) {
  return (
    <SimpleItemsEditor
      set={set} initialItems={initialItems} noun="sentence"
      blurb="Rephrase — students complete the second sentence so it means the same as the first, using the key word unchanged."
      fields={[
        { key: 'original', label: 'First sentence', wide: true },
        { key: 'keyword', label: 'Key word', hint: '(one word)' },
        { key: 'answer', label: 'Words for the gap', hint: '(with the key word; others after /)' },
        { key: 'sentence', label: 'Second sentence', hint: '— ___ for the gap', wide: true },
      ]}
      fromData={d => ({ original: String(d.original ?? ''), keyword: String(d.keyword ?? ''), sentence: String(d.sentence ?? ''), answer: String(d.answer ?? '') })}
      toData={v => {
        const data = { original: v.original.trim(), keyword: v.keyword.trim().toUpperCase(), sentence: v.sentence.trim(), answer: v.answer.trim() }
        return validateRephraseItem(data) ? data : null
      }}
      newItem={{ original: "I haven't seen him for years.", keyword: 'LAST', sentence: 'The ___ him was years ago.', answer: 'last time I saw' }}
      invalidHint="Not saved: one key word, a second sentence with exactly one ___, and an answer that uses the key word."
      bulkImport={rephraseDefinition.bulkImport}
    />
  )
}
