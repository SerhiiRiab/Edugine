// content_items.data for translate_it (Translate It, plan stage 12б).
export interface TranslateItItem {
  /** The sentence to translate, by language code — { "uk": "…" } now; add
   *  "pl", "de"… later without a migration (owner, 2026-12-26: lessons must be
   *  localizable). Students see their language (`sourceText`). */
  source: Record<string, string>
  /** The English sentence = the answer; other accepted versions after "/". */
  text: string
  /** Build it from word tiles (default) — false = type it. */
  tiles?: boolean
  /** Extra tiles that don't belong (tiles only). */
  extras?: string[]
  /** For the teacher: what the item trains, a hint. Never shown to students. */
  note?: string
}

export type TranslateItConfig = Record<string, never>
export type TranslateItState = Record<string, never>
