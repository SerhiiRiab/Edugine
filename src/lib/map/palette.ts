// One palette for every view of the map (star map, list, legend, staff pages):
// green = you know it, pale green = probably (one task decided), blue = you
// recognise it, yellow = where you grow fastest, red = fading, grey = not
// checked. Student-facing words in Ukrainian.

import type { MapState } from './engine'

/** What a student sees: a map state, plus «likely» = knows, but provisional. */
export type ShownState = MapState | 'likely'

export const SHOWN_ORDER: ShownState[] = ['knows', 'likely', 'passive', 'border', 'fading', 'fog']

/** Provisional only matters for «knows»: a single task decided it. */
export function shownState(state: MapState, provisional: boolean): ShownState {
  return state === 'knows' && provisional ? 'likely' : state
}

/** A skill on the map: a guess from its topic always reads «Схоже, знаєте». */
export function shownNode(node: { state: MapState; guess?: boolean }, provisional: boolean): ShownState {
  return node.guess ? 'likely' : shownState(node.state, provisional)
}

export const STATE_TEXT: Record<ShownState, { label: string; hint: string }> = {
  knows: { label: 'Знаєте', hint: 'вживаєте правильно' },
  likely: { label: 'Схоже, знаєте', hint: 'висновок за одним завданням або за темою загалом, перевіримо ще раз' },
  passive: { label: 'Впізнаєте', hint: 'впізнаєте, але ще не вживаєте самі' },
  border: { label: 'Ростете', hint: 'тут ростете найшвидше: наступний крок' },
  fading: { label: 'Забувається', hint: 'колись знали, тепер була помилка' },
  fog: { label: 'Не перевірено', hint: 'тест сюди не дійшов або ви пропустили' },
}

/** Colours on the dark star map (Tailwind 400 shades). */
export const STATE_HEX: Record<ShownState, string> = {
  knows: '#34d399', // emerald-400
  likely: '#a7f3d0', // pale green (emerald-200), drawn with a dashed green rim
  passive: '#38bdf8', // sky-400
  border: '#fbbf24', // amber-400
  fading: '#fb7185', // rose-400
  fog: '#64748b', // slate-500, dashed
}
