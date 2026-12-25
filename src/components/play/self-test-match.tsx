'use client'

import { useId, useState } from 'react'
import { motion, AnimatePresence, LayoutGroup } from 'framer-motion'
import { X } from 'lucide-react'
import {
  DndContext, DragOverlay, useDraggable, useDroppable,
  PointerSensor, useSensor, useSensors,
  type DragEndEvent, type DragStartEvent,
} from '@dnd-kit/core'
import type { ItemAnswer } from '@/lib/self-test/grading'
import type { SelfTestItem } from '@/lib/self-test/safe-items'

// Speed Match in the student test: pair each word with a meaning by dragging
// one onto the other (either way) or by tapping one, then the other. A pair
// merges into one card on top; tapping it splits it again. No timer, no
// right/wrong: the pairing is graded on the server.

type Side = 'w' | 'm'
const key = (side: Side, id: string) => `${side}:${id}`
const parse = (k: string) => ({ side: k.slice(0, 1) as Side, id: k.slice(2) })

const tile = (state: { selected?: boolean; over?: boolean; ghost?: boolean; meaning?: boolean }) =>
  `w-full text-left rounded-xl border-2 px-3 py-3 select-none touch-none transition-colors ${
    state.meaning ? 'text-sm' : 'text-base font-medium'
  } ${
    state.ghost ? 'border-violet-400 bg-slate-800 shadow-2xl cursor-grabbing'
    : state.selected ? 'border-violet-400 bg-violet-500/20 text-white'
    : state.over ? 'border-violet-300 bg-violet-500/10 text-white'
    : state.meaning ? 'border-slate-700 bg-slate-900 text-slate-200 hover:border-slate-500 cursor-grab'
    : 'border-slate-600 bg-slate-800 text-white hover:border-slate-400 cursor-grab'
  }`

function Tile({ id, text, meaning, selected, hidden, onTap }: {
  id: string
  text: string
  meaning: boolean
  selected: boolean
  hidden: boolean
  onTap: () => void
}) {
  const drag = useDraggable({ id })
  const drop = useDroppable({ id })
  return (
    <motion.div layout layoutId={id} initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.2 }}>
      <button
        ref={node => { drag.setNodeRef(node); drop.setNodeRef(node) }}
        type="button"
        {...drag.listeners}
        {...drag.attributes}
        onClick={onTap}
        style={hidden ? { visibility: 'hidden' } : undefined}
        className={tile({ selected, over: drop.isOver && !hidden, meaning })}
      >
        {text}
      </button>
    </motion.div>
  )
}

export function MatchCard({ items, meanings, busy, onSubmit, mechanic = 'speed_match' }: {
  /** Listen & Match pairs recordings («Запис N») the same way. */
  mechanic?: 'speed_match' | 'listen_match'
  items: SelfTestItem[]
  meanings: Array<{ token: string; text: string }>
  busy: boolean
  onSubmit: (answers: Array<{ item: SelfTestItem; answer: ItemAnswer }>) => void
}) {
  const [chosen, setChosen] = useState<Record<string, string>>({})
  const [selected, setSelected] = useState<string | null>(null)
  const [dragging, setDragging] = useState<string | null>(null)
  const dndId = useId()
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }))

  const usedTokens = new Set(Object.values(chosen))
  const freeWords = items.filter(i => !chosen[i.id])
  const freeMeanings = meanings.filter(m => !usedTokens.has(m.token))
  const paired = items.filter(i => chosen[i.id])
  const meaningText = new Map(meanings.map(m => [m.token, m.text]))
  const textOf = (k: string) => {
    const { side, id } = parse(k)
    return side === 'w' ? items.find(i => i.id === id)?.front ?? '' : meaningText.get(id) ?? ''
  }

  function pair(a: string, b: string) {
    const x = parse(a), y = parse(b)
    if (x.side === y.side) return false
    const word = x.side === 'w' ? x.id : y.id
    const token = x.side === 'm' ? x.id : y.id
    setChosen(prev => ({ ...prev, [word]: token }))
    setSelected(null)
    return true
  }

  function tap(k: string) {
    if (!selected || selected === k) return setSelected(selected === k ? null : k)
    if (!pair(selected, k)) setSelected(k)
  }

  function unpair(wordId: string) {
    setChosen(prev => {
      const next = { ...prev }
      delete next[wordId]
      return next
    })
  }

  function onDragStart(e: DragStartEvent) {
    setDragging(String(e.active.id))
    setSelected(null)
  }

  function onDragEnd(e: DragEndEvent) {
    setDragging(null)
    if (e.over && e.over.id !== e.active.id) pair(String(e.active.id), String(e.over.id))
  }

  function send(skip: boolean) {
    onSubmit(items.map(item => ({
      item,
      answer: { mechanic, choice: skip ? null : chosen[item.id] ?? null },
    })))
  }

  return (
    <div className="space-y-5">
      <DndContext id={dndId} sensors={sensors} onDragStart={onDragStart} onDragEnd={onDragEnd} onDragCancel={() => setDragging(null)}>
        <LayoutGroup>
          {paired.length > 0 && (
            <div className="space-y-2">
              <AnimatePresence initial={false}>
                {paired.map(it => (
                  <motion.button
                    key={it.id}
                    layout
                    type="button"
                    onClick={() => unpair(it.id)}
                    initial={{ opacity: 0, scale: 0.97 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.97 }}
                    transition={{ duration: 0.2 }}
                    title="Роз'єднати"
                    className="group w-full grid grid-cols-2 items-stretch overflow-hidden rounded-xl border-2 border-violet-400/60 bg-violet-500/10 text-left"
                  >
                    <span className="px-3 py-3 text-base font-medium text-white border-r border-violet-400/30">{it.front}</span>
                    <span className="px-3 py-3 pr-9 text-sm text-slate-100 relative">
                      {meaningText.get(chosen[it.id])}
                      <X className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-violet-300/70 group-hover:text-white" />
                    </span>
                  </motion.button>
                ))}
              </AnimatePresence>
            </div>
          )}

          {(freeWords.length > 0 || freeMeanings.length > 0) && (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <AnimatePresence initial={false}>
                  {freeWords.map(it => {
                    const k = key('w', it.id)
                    return <Tile key={k} id={k} text={it.front ?? ''} meaning={false} selected={selected === k} hidden={dragging === k} onTap={() => tap(k)} />
                  })}
                </AnimatePresence>
              </div>
              <div className="space-y-2">
                <AnimatePresence initial={false}>
                  {freeMeanings.map(m => {
                    const k = key('m', m.token)
                    return <Tile key={k} id={k} text={m.text} meaning selected={selected === k} hidden={dragging === k} onTap={() => tap(k)} />
                  })}
                </AnimatePresence>
              </div>
            </div>
          )}
        </LayoutGroup>
        <DragOverlay dropAnimation={null}>
          {dragging && <div className={tile({ ghost: true, meaning: parse(dragging).side === 'm' })}>{textOf(dragging)}</div>}
        </DragOverlay>
      </DndContext>

      <p className="text-xs text-slate-500">
        Перетягніть слово на його значення або торкніться одного, потім іншого. Торкніться пари, щоб роз&apos;єднати.
      </p>
      <div className="flex gap-3">
        <button type="button" onClick={() => send(true)} disabled={busy}
          className="flex-1 py-3.5 rounded-2xl font-semibold border border-slate-600 text-slate-300 hover:bg-slate-800 disabled:opacity-50">
          Не знаю
        </button>
        <button type="button" onClick={() => send(false)} disabled={busy}
          className="flex-[2] py-3.5 rounded-2xl font-bold bg-violet-600 hover:bg-violet-500 disabled:opacity-50">
          Далі →
        </button>
      </div>
    </div>
  )
}
