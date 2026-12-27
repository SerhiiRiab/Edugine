// What a Speaking Challenge card asks the speaker to do. Lessons use the
// mechanic four ways, and the screen must say which one, or students see a
// long line and guess:
//   word    — a word or short phrase to use in a sentence ("relieved")
//   starter — the start of a sentence to finish ("The first thing I'd do is…")
//   phrase  — a whole sentence to work into what you say ("Can I ask why?")
//   topic   — something to talk about ("your city in 20 years")
// Pure and tested (card-kind.test.ts).

export type CardKind = 'word' | 'starter' | 'phrase' | 'topic'

const WORD_MAX_WORDS = 4

export function cardKind(card: string): CardKind {
  const text = card.trim()
  if (/(\.\.\.|…)$/.test(text)) return 'starter'
  const words = text.split(/\s+/).filter(Boolean).length
  if (words <= WORD_MAX_WORDS) return 'word'
  // A finished sentence is a phrase to use; a topic has no end punctuation.
  return /[.!?]$/.test(text) ? 'phrase' : 'topic'
}

/**
 * The kind to show for a card of this set. Topic sets mix long topics with
 * short ones ("a vampire", "last weekend"), which on their own read as words:
 * once a set has a topic, its short cards are topics too.
 */
export function cardKindInSet(card: string, cards: string[]): CardKind {
  const kind = cardKind(card)
  if (kind === 'word' && cards.some(c => cardKind(c) === 'topic')) return 'topic'
  return kind
}

/** The kind most cards of a set have; a tie goes to the first in this order. */
export function mainCardKind(cards: string[]): CardKind {
  const count: Record<CardKind, number> = { word: 0, starter: 0, phrase: 0, topic: 0 }
  for (const c of cards) if (c.trim()) count[cardKindInSet(c, cards)]++
  const order: CardKind[] = ['word', 'starter', 'phrase', 'topic']
  return order.reduce((best, k) => (count[k] > count[best] ? k : best), 'word')
}

export interface CardCopy {
  /** Small label above the card. */
  label: string
  /** What the speaker does, said to them on their turn. */
  yourTurn: string
  /** Step 2 of the rule on the waiting screen. */
  step: string
}

export const CARD_COPY: Record<CardKind, CardCopy> = {
  word: {
    label: 'Use this word',
    yourTurn: 'Say a sentence with this word – about you or your life.',
    step: 'On your turn, say a sentence with it.',
  },
  starter: {
    label: 'Finish this sentence',
    yourTurn: 'Start with these words and finish the sentence your way.',
    step: 'On your turn, finish the sentence your way.',
  },
  phrase: {
    label: 'Use this phrase',
    yourTurn: 'Use this phrase in what you say – make it fit your answer.',
    step: 'On your turn, use the phrase in what you say.',
  },
  topic: {
    label: 'Talk about this',
    yourTurn: 'Talk about this for a few sentences.',
    step: 'On your turn, talk about it for a few sentences.',
  },
}

/** A card with its trailing "..." trimmed, for "finish this sentence". */
export function cardText(card: string): string {
  return card.trim().replace(/\s*(\.\.\.|…)$/, '…')
}
