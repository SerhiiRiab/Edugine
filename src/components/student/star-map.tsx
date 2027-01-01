'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { isBusinessCluster } from '@/lib/map/business'
import type { MapClusterView, MapNodeView, StudentMap } from '@/lib/map/student-map'
import type { LessonCard } from '@/lib/map/recommend'
import type { WishMode } from '@/lib/wishes/types'
import { addLearningWish } from '@/lib/actions/wishes'
import { startTopicCheck } from '@/lib/actions/self-test'
import { canOfferTopicCheck } from '@/lib/map/topic-check'
import { useRouter } from 'next/navigation'
import { homeRadius, LEVEL_BANDS, levelBand, levelReach, reachPath, starLayout, type LayoutCluster, type LevelBand } from '@/lib/map/star-layout'
import { SHOWN_ORDER, STATE_HEX, STATE_TEXT, shownNode, type ShownState } from '@/lib/map/palette'

// The student's map as a star chart (ported from the prototype): clusters are
// constellations on rings by difficulty (basics in the centre), skills are
// stars coloured by state (lib/map/palette.ts). Click a constellation to open
// its skills; drag to pan, wheel or +/− to zoom. A level filter lights a level
// and everything below it; the legend under the map lights one state.

/** Short labels for the map; the full name is in the panel. */
const SHORT: Record<string, string> = {
  G1: 'Теперішні часи', G2: 'Минулі часи', G3: 'Present Perfect', G4: 'Perfect Continuous', G5: 'Past Perfect',
  G6: 'Майбутнє', G7: 'Умовні 1–2', G8: 'Умовні 3, wish', G9: 'Пасив', G10: 'Модальні', G11: 'Непряма мова',
  G12: 'Відносні речення', G13: 'Герундій та інфінітив', G14: 'Порівняння, кількість',
  G15: 'Артиклі', G16: 'Прийменники',
  G17: 'Інверсія, cleft', G18: 'Безособовий пасив', G19: 'Модальні в минулому', G20: 'Стилістика C2',
  L7: 'Регістр і колокації', L8: 'Фахова лексика', L9: 'Ідіоми й відтінки',
  R2: 'Читання C1', R3: 'Читання C2', F7: 'Презентації', F8: 'Переговори', F9: 'Наради',
  F10: 'Риторика C2', W1: 'Ділове письмо',
  L1: "Робота й кар'єра", L2: 'Побут і подорожі', L3: 'make / do / take', L4: 'Фразові дієслова', L5: 'Словотвір',
  L6: "Зв'язки в тексті", F1: 'Розповідь про досвід', F2: 'Думка і незгода', F3: 'Порівняти й обрати',
  F4: 'Проблема і прохання', F5: 'Гіпотетичне', F6: 'Підтримка розмови', R1: 'Читання',
}

function Dot({ state }: { state: ShownState }) {
  const hex = STATE_HEX[state]
  if (state === 'fog') return <span className="inline-block w-3 h-3 rounded-full border-[1.5px] border-dashed shrink-0" style={{ borderColor: hex }} />
  if (state === 'likely') return <span className="inline-block w-3 h-3 rounded-full border-[1.5px] border-dashed shrink-0" style={{ borderColor: STATE_HEX.knows, background: hex }} />
  return <span className="inline-block w-3 h-3 rounded-full shrink-0" style={{ background: hex, boxShadow: state === 'knows' ? `0 0 8px ${hex}90` : undefined }} />
}

/** A star in the level view: lit states glow, fog is a hollow dashed ring. */
function Star({ state }: { state: ShownState }) {
  const hex = STATE_HEX[state]
  if (state === 'fog') return <span className="inline-block w-[11px] h-[11px] rounded-full border border-dashed bg-[#0a1230]" style={{ borderColor: hex }} />
  const ring = state === 'likely' ? { outline: `1.5px dashed ${STATE_HEX.knows}`, outlineOffset: '2px' } : {}
  return <span className="inline-block w-[13px] h-[13px] rounded-full" style={{ background: hex, boxShadow: `0 0 6px ${hex}, 0 0 14px ${hex}99`, ...ring }} />
}

function Chip({ state }: { state: ShownState }) {
  const hex = STATE_HEX[state]
  return <span className="text-xs font-semibold rounded-full px-2.5 py-px" style={{ background: `${hex}26`, color: state === 'fog' ? '#a6b0cf' : hex }}>{STATE_TEXT[state].label}</span>
}

/** Level filter: a level includes everything below it. */
const bandRank = (b: LevelBand) => LEVEL_BANDS.indexOf(b)
function upToLevel(nodeLevel: string, level: LevelBand | null) {
  if (!level) return true
  const b = levelBand(nodeLevel)
  return b !== null && bandRank(b) <= bandRank(level)
}

/** The whole map in view: sized from the outermost ring in use (B2 = 500
 *  gives the original -60 / -50 / 1120; C1 / C2 rings widen it). */
function fullView(outer: number) {
  const half = outer + 60
  return { x: 500 - half, y: 510 - half, w: 2 * half }
}

// Deterministic background stars, in unit coordinates (scaled to the view).
const STARS = (() => {
  let seed = 7
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  return Array.from({ length: 170 }, () => ({
    u: rnd() * 1080 - 540, v: rnd() * 1080 - 540,
    r: +(rnd() * 1.3 + 0.3).toFixed(1), o: +(rnd() * 0.6 + 0.15).toFixed(2),
  }))
})()

/** Student only: the «Додати в план навчання» / «Розібрати на пробному уроці»
 *  button in a topic's panel (121). Staff views pass nothing. */
export type MapWishes = { mode: WishMode; codes: string[]; lessonIds: string[]; hasTrialRequest: boolean }

export function StarMap({ map, lessons, wishes, checks }: {
  map: StudentMap; lessons?: Record<string, LessonCard[]>; wishes?: MapWishes
  /** «Перевірити» (125, the student's own map only): set D items left per topic. */
  checks?: Record<string, number>
}) {
  const layout = useMemo(() => starLayout(map.clusters, map.nodeEdges), [map])
  const FULL_VIEW = useMemo(() => fullView(layout.outer), [layout])
  const starScale = layout.outer / 500
  const byCode = useMemo(() => new Map(map.clusters.map(c => [c.code, c])), [map])
  const pos = useMemo(() => new Map(layout.clusters.map(c => [c.code, c])), [layout])
  const [sel, setSel] = useState<string | null>(null)
  const [wishCodes, setWishCodes] = useState<string[]>(() => wishes?.codes ?? [])
  const [wishLessons, setWishLessons] = useState<string[]>(() => wishes?.lessonIds ?? [])
  // Opens on the nearest level not closed yet (B1 lights A2 + B1); «Усі» shows all.
  const [level, setLevel] = useState<LevelBand | null>(() => levelSummary(map.clusters.flatMap(c => c.nodes)).nearest)
  // «Мій рівень»: the level's skills written out over the sky (LevelView).
  // The star map itself stays as it is; this opens only on the button.
  const [sheet, setSheet] = useState(false)
  const summary = useMemo(() => levelSummary(map.clusters.flatMap(c => c.nodes)), [map])
  const nearest = summary.nearest
  // Only the levels the map has skills of (A2 · B1 · B2 today; A1, C1, C2 once added).
  const bands = summary.rows.map(r => r.band)
  const sheetLevel: LevelBand = level ?? nearest ?? 'B1'
  const [full, setFull] = useState(false)
  const [focus, setFocus] = useState<ShownState | null>(null)
  // «Бізнес»: also lights the work / business topics, in gold, at every level; the level filter stays as it is (owner, 2026-12-20: business never dims the levels).
  const [business, setBusiness] = useState(false)
  // Opens closer in, on the student's level (homeRadius); «⤢ Уся карта» shows everything.
  const compact = useRef(false)
  const homeOf = (l: LevelBand | null) => fullView(homeRadius(l, layout.outer, compact.current))
  const [view, setView] = useState(() => homeOf(level))
  const svgRef = useRef<SVGSVGElement>(null)
  const viewRef = useRef(view)
  viewRef.current = view
  const anim = useRef(0)
  const drag = useRef<{ x: number; y: number; vx: number; vy: number } | null>(null)
  const moved = useRef(false)

  // The next step: the first suggested cluster, on its first border node.
  const step = map.steps[0]
  const stepMark = useMemo(() => {
    if (!step) return null
    const c = pos.get(step.code), v = byCode.get(step.code)
    if (!c || !v) return null
    const nodeState = new Map(v.nodes.map(n => [n.code, n.state]))
    const n = c.nodes.find(n => nodeState.get(n.code) === 'border')
      ?? c.nodes.find(n => nodeState.get(n.code) !== 'knows')
    return { x: c.x + (n?.x ?? 0), y: c.y + (n?.y ?? 0) }
  }, [step, pos, byCode])

  function zoomTo(x: number, y: number, w: number) {
    cancelAnimationFrame(anim.current)
    const from = viewRef.current
    const t0 = performance.now()
    const dur = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 450
    const tick = (t: number) => {
      const k = dur ? Math.min(1, (t - t0) / dur) : 1
      const e = 1 - (1 - k) ** 3
      setView({ x: from.x + (x - from.x) * e, y: from.y + (y - from.y) * e, w: from.w + (w - from.w) * e })
      if (k < 1) anim.current = requestAnimationFrame(tick)
    }
    anim.current = requestAnimationFrame(tick)
  }
  const zoomBy = (f: number) => {
    const v = viewRef.current
    const cx = v.x + v.w / 2, cy = v.y + v.w / 2
    const w = Math.min(Math.max(1300, FULL_VIEW.w + 180), Math.max(300, v.w * f))
    zoomTo(cx - w / 2, cy - w / 2, w)
  }

  function open(code: string) {
    setSel(code)
    const c = pos.get(code)
    if (c) zoomTo(c.x - 300, c.y - 300, 600)
  }
  function close() {
    setSel(null)
    const h = homeOf(level)
    zoomTo(h.x, h.y, h.w)
  }

  // A phone-wide map opens one ring closer (set after mount: the server
  // renders the desktop view, so hydration matches).
  useEffect(() => {
    if ((svgRef.current?.clientWidth ?? 1000) < 640) { compact.current = true; setView(homeOf(level)) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Wheel zoom needs a non-passive listener to stop the page scrolling.
  useEffect(() => {
    const svg = svgRef.current
    if (!svg) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      zoomBy(e.deltaY > 0 ? 1.12 : 0.89)
    }
    svg.addEventListener('wheel', onWheel, { passive: false })
    return () => svg.removeEventListener('wheel', onWheel)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => () => cancelAnimationFrame(anim.current), [])
  useEffect(() => {
    if (!full) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setFull(false) }
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => { document.body.style.overflow = overflow; window.removeEventListener('keydown', onKey) }
  }, [full])

  const onPointerDown = (e: React.PointerEvent) => {
    drag.current = { x: e.clientX, y: e.clientY, vx: viewRef.current.x, vy: viewRef.current.y }
    moved.current = false
  }
  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const d = drag.current
    if (!d) return
    const dx = e.clientX - d.x, dy = e.clientY - d.y
    if (!moved.current && Math.hypot(dx, dy) > 6) {
      moved.current = true
      e.currentTarget.setPointerCapture(e.pointerId)
    }
    if (!moved.current) return
    const el = e.currentTarget
    const sc = viewRef.current.w / Math.min(el.clientWidth, el.clientHeight)
    cancelAnimationFrame(anim.current)
    setView(v => ({ ...v, x: d.vx - dx * sc, y: d.vy - dy * sc }))
  }
  const onPointerUp = () => {
    drag.current = null
    setTimeout(() => { moved.current = false }, 0)
  }

  const selPos = sel ? pos.get(sel) : null
  // The chosen level's area (owner, 2027-01-01: one solid shape from the
  // centre, no holes, following the topics rather than a ring): it reaches
  // each topic where at least a third of the skills are of that level or below.
  // Stars keep their own level, so an easy skill further out still shines.
  const outline = useMemo(() => {
    if (!level) return null
    const lv = new Map(map.clusters.flatMap(c => c.nodes.map(n => [n.code, n.level] as const)))
    const inside = layout.clusters.filter(c => c.nodes.length &&
      c.nodes.filter(n => upToLevel(lv.get(n.code) ?? '', level)).length * 3 >= c.nodes.length)
    return reachPath(levelReach(inside))
  }, [level, layout, map])
  const shape = outline ? `path('${outline}')` : undefined
  const selView = sel ? byCode.get(sel) : null

  return (
    <div className={`grid lg:grid-cols-[minmax(0,1fr)_340px] overflow-hidden border-[#27346a] bg-[#101b45] text-[#e9edf9] ${
      full ? 'fixed inset-0 z-50 overflow-y-auto lg:overflow-hidden' : 'rounded-3xl border'}`}>
      <div className={`flex flex-col ${full ? 'h-[75vh] lg:h-screen' : 'h-[min(115vw,620px)] lg:h-[min(720px,calc(100vh-8rem))] lg:min-h-[480px]'}`}>
      <div className="relative flex-1 min-h-0 overflow-hidden" style={{ background: 'radial-gradient(circle at 50% 50%, #13225a 0, #0a1230 62%)' }}>
        <svg
          ref={svgRef}
          viewBox={`${view.x} ${view.y} ${view.w} ${view.w}`}
          className={`w-full h-full block select-none touch-none ${sheet ? 'pointer-events-none star-bg' : ''}`}
          aria-label="Карта вмінь"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          <defs>
            <filter id="sm-gl" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="2.2" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
            <filter id="sm-gw" x="-.2" y="-.2" width="1.4" height="1.4"><feGaussianBlur stdDeviation="5" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
            <filter id="sm-bl" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="18" /></filter>
            {/* The level area has no line: its edge fades over a short distance. */}
            <filter id="sm-soft" filterUnits="userSpaceOnUse" x={-400} y={-400} width={1800} height={1800}><feGaussianBlur stdDeviation="14" /></filter>
          </defs>

          <g opacity={0.7}>
            {STARS.map((s, i) => <circle key={i} cx={Math.round(500 + s.u * starScale)} cy={Math.round(500 + s.v * starScale)} r={s.r} fill="#c9d6ff" opacity={s.o} />)}
          </g>

          {/* Rings: basics in the centre, harder further out. */}
          {layout.rings.map(r => (
            <g key={r.index} pointerEvents="none">
              {r.index > 0 && <circle cx={500} cy={500} r={r.r} fill="none" stroke="#7aa2ff" strokeWidth={1.2} strokeDasharray="3 9" opacity={sheet ? 0.12 : 0.3} />}
              <text className="star-ring" x={r.index === 0 ? 500 : r.labelX} y={(r.index === 0 ? 500 : r.labelY) + 6} textAnchor="middle" fontSize={18} fontWeight={600}
                fill="#9fb3ec" stroke="#0a1230" strokeWidth={6} strokeLinejoin="round" paintOrder="stroke" letterSpacing="0.04em">
                {r.label}
              </text>
            </g>
          ))}

          {/* Links of the open constellation: what it builds on, what builds on it. */}
          {selPos && map.clusterEdges.map(e => {
            const other = e.to_code === sel ? pos.get(e.from_code) : e.from_code === sel ? pos.get(e.to_code) : null
            if (!other) return null
            const soft = e.kind === 'soft' || e.from_code === sel
            return <line key={`${e.from_code}-${e.to_code}`} x1={other.x} y1={other.y} x2={selPos.x} y2={selPos.y}
              stroke="#57e4ff" strokeWidth={1.6} opacity={soft ? 0.35 : 0.55} strokeDasharray={soft ? '5 6' : undefined} />
          })}

          {/* Fog over untested topics, then the level veil: outside the chosen
              level's area the sky goes dark and a bright line traces the edge. */}
          <g pointerEvents="none">
            {layout.clusters.filter(c => c.territory === 'x').flatMap(c => [0, 1, 2].map(i => (
              <circle key={`${c.code}-${i}`} cx={c.x + (i - 1) * 26} cy={c.y + (i % 2 ? 14 : -8)} r={46} fill="#8ea2d6" opacity={0.13} filter="url(#sm-bl)" />
            )))}
          </g>
          {outline && (
            <g pointerEvents="none">
              <defs>
                <radialGradient id="sm-area" cx={500} cy={500} r={Math.max(300, layout.outer)} gradientUnits="userSpaceOnUse">
                  <stop offset="0" stopColor="#4f8dff" stopOpacity={0.2} />
                  <stop offset="1" stopColor="#57c8ff" stopOpacity={0.14} />
                </radialGradient>
              </defs>
              <mask id="sm-veil" maskUnits="userSpaceOnUse" x={-400} y={-400} width={1800} height={1800}>
                <rect x={-400} y={-400} width={1800} height={1800} fill="white" />
                <path className="star-area" d={outline} style={{ d: shape }} fill="black" filter="url(#sm-soft)" />
              </mask>
              <rect x={-400} y={-400} width={1800} height={1800} fill="#03081c" opacity={0.72} mask="url(#sm-veil)" />
              <path className="star-area" d={outline} style={{ d: shape }} fill="url(#sm-area)" filter="url(#sm-soft)" />
            </g>
          )}

          <g style={{ opacity: sheet ? 0.16 : 1, transition: 'opacity .5s' }}>
          {layout.clusters.map(c => (
            <Constellation key={c.code} c={c} view={byCode.get(c.code)!} selected={sel === c.code} level={level} focus={focus} business={business}
              onOpen={() => { if (!moved.current) open(c.code) }} />
          ))}
          </g>

          {stepMark && !sheet && (
            <g pointerEvents="none">
              <circle cx={stepMark.x} cy={stepMark.y} r={10} fill="none" stroke="#57e4ff" strokeWidth={2.5} className="star-pulse" />
              <g transform={`translate(${stepMark.x + 12},${stepMark.y - 40})`}>
                <rect width={132} height={26} rx={13} fill="#57e4ff" />
                <text x={66} y={18} textAnchor="middle" fontSize={14} fontWeight={700} fill="#05202a">Наступний крок</text>
              </g>
            </g>
          )}
        </svg>

        {sheet && (
          <LevelView map={map} layout={layout} level={sheetLevel} focus={focus} onOpen={open} />
        )}

        <div className="absolute right-3 top-3 flex flex-col items-end gap-1">
          <div role="group" aria-label="Рівень" className="flex rounded-xl border border-[#27346a] bg-[#0b1438e6] p-0.5 text-sm">
            {([null, ...bands] as const).map(l => (
              <button key={l ?? 'all'} type="button" aria-pressed={sheet ? sheetLevel === l : level === l} onClick={() => { setLevel(l); if (!l) setSheet(false); if (!sel) { const h = homeOf(l); zoomTo(h.x, h.y, h.w) } }}
                className={`px-3 py-1.5 rounded-lg min-h-9 ${(sheet ? sheetLevel === l : level === l) ? 'bg-[#22327a] text-white' : 'text-[#a0abcc] hover:text-white'}`}>
                {l ?? 'Усі'}
              </button>
            ))}
          </div>
          <span className="text-[11px] text-[#8fa4e0] bg-[#0a1230aa] px-2 rounded pointer-events-none">рівні орієнтовні</span>
          <button type="button" aria-pressed={business} title="Показати лише теми для роботи й бізнесу"
            onClick={() => {
              const on = !business
              setBusiness(on)
              if (on) setSheet(false)
            }}
            className={`mt-1 rounded-xl border px-3 py-1.5 min-h-9 text-sm ${business ? 'border-[#ffd166] bg-[#3a3416] text-[#ffe09a]' : 'border-[#27346a] bg-[#0b1438e6] text-[#a0abcc] hover:text-white'}`}>
            💼 Бізнес{business ? ' ✕' : ''}
          </button>
          <SheetToggle open={sheet} level={sheetLevel} onClick={() => setSheet(v => !v)} className="mt-2 hidden sm:flex" />
        </div>
        <span className={`${sheet ? 'hidden' : 'hidden sm:block'} absolute left-3.5 top-3 text-xs text-[#a0abcc] bg-[#0a1230aa] px-2.5 py-1 rounded-lg pointer-events-none`}>
          {level ? <>Світла зона — вміння до {level} включно</> : <>Натисніть на сузір&apos;я, щоб відкрити</>}
        </span>
        <button type="button" onClick={() => setFull(f => !f)} aria-pressed={full}
          className="absolute right-3 bottom-3 rounded-xl border border-[#27346a] bg-[#0f1a46e6] px-3.5 py-2 text-sm font-medium hover:bg-[#1a2760]">
          {full ? '✕ Згорнути' : '⛶ На весь екран'}
        </button>
        <div className={`absolute left-3.5 bottom-3.5 flex-col gap-1.5 ${sheet ? 'hidden' : 'flex'}`}>
          {([['+', 'Наблизити', () => zoomBy(0.7)], ['−', 'Віддалити', () => zoomBy(1.4)], ['⤢', 'Уся карта', () => zoomTo(FULL_VIEW.x, FULL_VIEW.y, FULL_VIEW.w)]] as const).map(([t, label, fn]) => (
            <button key={label as string} type="button" aria-label={label as string} onClick={fn as () => void}
              className="w-11 h-11 rounded-xl border border-[#27346a] bg-[#0f1a46cc] text-xl hover:bg-[#1a2760]">
              {t as string}
            </button>
          ))}
        </div>
      </div>

      <div className="sm:hidden px-3 py-2.5 border-t border-[#27346a] bg-[#0b1438]">
        <SheetToggle open={sheet} level={sheetLevel} onClick={() => setSheet(v => !v)} className="mx-auto flex" />
      </div>
      {/* Legend: what each colour means; tap one to light only those skills. */}
      <div role="group" aria-label="Що означають кольори" className="flex flex-wrap gap-1.5 px-3 py-2 border-t border-[#27346a] bg-[#0b1438]">
        {SHOWN_ORDER.map(st => (
          <button key={st} type="button" aria-pressed={focus === st} title={STATE_TEXT[st].hint}
            onClick={() => setFocus(f => (f === st ? null : st))}
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs sm:text-sm ${
              focus === st ? 'border-[#57e4ff] bg-[#16306e] text-white' : focus ? 'border-transparent text-[#6f7aa0] hover:text-white' : 'border-transparent text-[#d0d8ef] hover:border-[#27346a]'}`}>
            <Dot state={st} />
            {STATE_TEXT[st].label}
          </button>
        ))}
      </div>
      </div>

      <aside className={`border-t lg:border-t-0 lg:border-l border-[#27346a] p-5 overflow-auto ${full ? 'lg:h-screen' : 'lg:h-[min(720px,calc(100vh-8rem))] lg:min-h-[480px]'}`}>
        {selView ? <ClusterPanel key={selView.code} c={selView} isStep={step?.code === sel} level={level} focus={focus} onBack={close} lessons={lessons?.[selView.code]} wishes={wishes} checkLeft={checks?.[selView.code] ?? 0}
          wished={wishCodes.includes(selView.code)} onWished={() => setWishCodes(w => [...w, selView.code])}
          wishedLessons={wishLessons} onWishedLesson={id => setWishLessons(w => [...w, id])} /> : <Overview map={map} level={level} onLevel={setLevel} onOpen={code => { setSheet(false); open(code) }} />}
      </aside>

      <style>{`
        .star-pulse { animation: star-pu 1.8s ease-out infinite; }
        .star-area { transition: d .7s cubic-bezier(.3,.7,.2,1); }
        .star-cl circle, .star-cl g, .star-cl line { transition: opacity .6s; }
        @keyframes star-pu { 0% { r: 8; opacity: 1 } 100% { r: 26; opacity: 0 } }
        .star-cl { transition: transform .8s cubic-bezier(.3,.7,.2,1), opacity .4s; cursor: pointer; }
        .star-cl .hit { fill: transparent; }
        .star-cl:hover .hit, .star-cl.sel .hit { fill: #57e4ff12; stroke: #57e4ff55; stroke-width: 1.5; }
        .star-cl, .star-cl:focus { outline: none; }
        @media (max-width: 860px) { .star-lbl { font-size: 22px; } .star-ring { font-size: 24px; } }
        .star-bg .star-lbl, .star-bg .star-ring { display: none; }
        .star-fade { animation: star-in .5s ease-out both; }
        @keyframes star-in { from { opacity: 0; transform: scale(.96) } to { opacity: 1; transform: none } }
        .star-cl:focus-visible .hit { stroke: #57e4ff; stroke-width: 2; }
        @media (prefers-reduced-motion: reduce) { .star-pulse { animation: none; r: 16 } .star-cl, .star-area { transition: none } .star-fade { animation: none } }
      `}</style>
    </div>
  )
}

function Constellation({ c, view, selected, level, focus, business, onOpen }: {
  c: LayoutCluster; view: MapClusterView; selected: boolean; level: LevelBand | null; focus: ShownState | null; business: boolean; onOpen: () => void
}) {
  const node = new Map(view.nodes.map(n => [n.code, n]))
  const shown = (code: string): ShownState => { const n = node.get(code); return n ? shownNode(n, view.provisional) : 'fog' }
  const biz = business && isBusinessCluster(c.code)
  const lit = (code: string) => (biz || upToLevel(node.get(code)?.level ?? '', level)) && (!focus || shown(code) === focus)
  const any = c.nodes.some(n => lit(n.code))
  // How much of the topic the chosen level opens (owner, 2027-01-01: switching
  // levels must visibly open zones of the field, even where it hardly widens).
  const open = level ? c.nodes.filter(n => upToLevel(node.get(n.code)?.level ?? '', level)).length / Math.max(1, c.nodes.length) : 0
  const at = new Map(c.nodes.map(n => [n.code, n]))
  return (
    <g
      className={`star-cl${selected ? ' sel' : ''}`}
      style={{ transform: `translate(${c.x}px, ${c.y}px)`, opacity: any ? 1 : 0.35 }}
      tabIndex={0}
      role="button"
      aria-label={view.name}
      onClick={onOpen}
      onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen() } }}
    >
      <circle className="hit" r={58} cy={4} />
      {level && <circle r={c.radius + 30} fill="#4f8dff" filter="url(#sm-bl)" style={{ opacity: open ? 0.12 + 0.4 * open : 0, transition: 'opacity .7s' }} />}
      {biz && <circle r={c.radius + 16} fill="#ffd166" fillOpacity={0.06} stroke="#ffd166" strokeOpacity={0.55} strokeWidth={1.5} strokeDasharray="5 5" />}
      {c.edges.map(e => {
        const a = at.get(e.from)!, b = at.get(e.to)!
        return <line key={`${e.from}-${e.to}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#6f82c0" strokeWidth={1.3}
          opacity={(e.soft ? 0.35 : 0.55) * (any ? 1 : 0.5)} strokeDasharray={e.soft ? '3 4' : undefined} />
      })}
      {c.nodes.map(n => {
        const st = shown(n.code)
        const hex = STATE_HEX[st]
        // Skills above the chosen level stay in place, dimmed; they light up as it opens.
        const dim = lit(n.code) ? 1 : 0.2
        if (st === 'fog') return <circle key={n.code} cx={n.x} cy={n.y} r={6.5} fill="#0a1230" stroke={hex} strokeWidth={1.5} strokeDasharray="3 3" opacity={dim} />
        if (st === 'likely') return (
          <g key={n.code} opacity={dim}>
            <circle cx={n.x} cy={n.y} r={6} fill={hex} />
            <circle cx={n.x} cy={n.y} r={9.5} fill="none" stroke={STATE_HEX.knows} strokeWidth={1.4} strokeDasharray="2.5 2.5" />
          </g>
        )
        return <circle key={n.code} cx={n.x} cy={n.y} r={st === 'knows' ? 7.5 : 6.5} fill={hex}
          opacity={dim} filter={st === 'knows' && dim === 1 ? 'url(#sm-gl)' : undefined} />
      })}
      <text className="star-lbl" y={c.radius + 28} textAnchor="middle" fontSize={17}
        fill={biz ? '#ffe09a' : c.territory === 'x' ? '#7b87ab' : c.territory === 'k' ? '#bbf7d0' : '#d9e0f5'}
        fontWeight={c.territory === 'k' ? 600 : 400}
        stroke="#0a1230" strokeWidth={5} strokeLinejoin="round" paintOrder="stroke">
        {SHORT[c.code] ?? view.name}
      </text>
    </g>
  )
}

const BANDS: readonly LevelBand[] = LEVEL_BANDS

/** One button, one place: opens «Мій рівень» and, once open, brings you
 *  back to the map. Top right on wide screens, a row under the map on phones. */
function SheetToggle({ open, level, onClick, className }: { open: boolean; level: LevelBand; onClick: () => void; className: string }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={open}
      className={`group ${className} items-center justify-center gap-1.5 rounded-full border border-[#57e4ff8c] bg-[#0f2c5ee6] text-[#c6f6ff] font-semibold px-3.5 py-1.5 text-sm
        shadow-[0_0_18px_#57e4ff33] backdrop-blur-sm hover:bg-[#164079] hover:border-[#57e4ff] hover:text-white
        transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#57e4ff]`}>
      {open ? (
        <>
          <span aria-hidden className="transition-transform group-hover:-translate-x-0.5">←</span>
          Повернутися до карти
        </>
      ) : (
        <>
          <span aria-hidden className="text-[#57e4ff]">✦</span>
          Мій рівень {level}: що вмію
          <span aria-hidden className="transition-transform group-hover:translate-x-0.5">→</span>
        </>
      )}
    </button>
  )
}

const SECTIONS: [string, string][] = [['G', 'Граматика'], ['L', 'Лексика'], ['R', 'Читання'], ['F', 'Мовлення'], ['W', 'Письмо']]

/** Choosing a level opens every skill of that level, written out: what you
 *  know glows in its colour, what is still in the fog is written in grey and
 *  doesn't glow — so it's plain what is done and what is worth learning.
 *  Topics go from easier to harder (the rings of the star map). */
function LevelView({ map, layout, level, focus, onOpen }: {
  map: StudentMap; layout: ReturnType<typeof starLayout>; level: LevelBand; focus: ShownState | null; onOpen: (code: string) => void
}) {
  const [lower, setLower] = useState(false)
  const rank = new Map(layout.clusters.map(c => [c.code, c.ring * 1000 + Math.hypot(c.x - 500, c.y - 500)]))
  const own = (n: MapNodeView) => levelBand(n.level) === level
  const lowerNodes = map.clusters.flatMap(c => c.nodes.filter(n => upToLevel(n.level, level) && !own(n)))
  // Only lower levels the map has skills of.
  const below = BANDS.slice(0, BANDS.indexOf(level)).filter(b => lowerNodes.some(n => levelBand(n.level) === b))
  const lowerCount = count(lowerNodes)
  const ownCount = count(map.clusters.flatMap(c => c.nodes.filter(own)))
  const shows = (n: MapNodeView) => own(n) || (lower && upToLevel(n.level, level))
  const tiles = map.clusters
    .filter(c => c.nodes.some(shows))
    .sort((a, b) => (rank.get(a.code) ?? 0) - (rank.get(b.code) ?? 0))
  return (
    <div className="absolute inset-0 overflow-y-auto px-3 sm:px-5 pt-24 sm:pt-16 pb-20">
      <div className="mb-4">
        <div className="text-xl font-bold">Мій рівень {level}: що вмію</div>
        <div className="text-sm text-[#a0abcc] mt-0.5">
          знаєте <b style={{ color: STATE_HEX.knows }}>{ownCount.known}</b> з {ownCount.total} · ще вчити {ownCount.growing} · не перевірено {ownCount.unseen}
        </div>
        {below.length > 0 && (
          <button type="button" onClick={() => setLower(v => !v)} aria-pressed={lower}
            className={`mt-2 rounded-full border px-3 py-1 text-xs ${lower ? 'border-[#57e4ff] bg-[#16306e] text-white' : 'border-[#27346a] text-[#a8cfff] hover:border-[#3a56a8]'}`}>
            {lower ? 'Сховати' : 'Показати'} нижчі рівні ({below.join(', ')}: знаєте {lowerCount.known} з {lowerCount.total})
          </button>
        )}
      </div>
      {SECTIONS.map(([prefix, title]) => {
        const list = tiles.filter(c => c.code.startsWith(prefix))
        if (list.length === 0) return null
        return (
          <section key={prefix} className="mb-5">
            <h3 className="text-xs uppercase tracking-wider text-[#8fa4e0] mb-2">{title}</h3>
            <div className="grid gap-x-4 gap-y-3 items-start sm:grid-cols-2 xl:grid-cols-3">
              {list.map(c => {
                const nodes = c.nodes.filter(shows)
                const k = nodes.filter(n => n.state === 'knows').length
                return (
                  <button key={c.code} type="button" onClick={() => onOpen(c.code)}
                    className="star-fade text-left rounded-2xl p-2.5 hover:bg-[#57e4ff0d] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#57e4ff]">
                    <div className="flex items-baseline gap-2 mb-1.5 pl-0.5">
                      <b className="text-[15px] leading-tight text-[#d9e0f5]" style={{ textShadow: '0 0 12px #0a1230' }}>{SHORT[c.code] ?? c.name}</b>
                      <span className="text-xs text-[#8fa4e0]">{k} з {nodes.length}</span>
                    </div>
                    <ul className="relative space-y-1">
                      {/* the constellation line through its stars */}
                      <span aria-hidden className="absolute left-[8px] top-3 bottom-3 w-px bg-[#6f82c0] opacity-40" />
                      {nodes.map(n => {
                        const st = shownNode(n, c.provisional)
                        const hex = STATE_HEX[st]
                        const fog = st === 'fog'
                        const dim = focus && focus !== st
                        return (
                          <li key={n.code} className={`relative flex items-start gap-2.5 text-[13px] leading-snug ${dim ? 'opacity-20' : ''}`}>
                            <span className="mt-[2px] flex w-[17px] justify-center shrink-0"><Star state={st} /></span>
                            <span className="flex-1" style={fog ? { color: '#7682a8' } : { color: st === 'knows' || st === 'likely' ? '#e9fff5' : '#eef3ff', textShadow: `0 0 10px ${hex}aa, 0 0 2px ${hex}66` }}>
                              {n.canDo}
                              {!own(n) && <span className="ml-1 text-[11px] text-[#8fa4e0]" style={{ textShadow: 'none' }}>{n.level}</span>}
                              {n.level === 'B1+' && <span className="ml-1 text-[11px] text-[#8fa4e0]" style={{ textShadow: 'none' }}>B1+</span>}
                            </span>
                          </li>
                        )
                      })}
                    </ul>
                  </button>
                )
              })}
            </div>
          </section>
        )
      })}
      <p className="text-[11px] text-[#8fa4e0]">Сірим, без світіння — те, що тест ще не перевірив. Це не «не знаєте», а те, що варто відкрити.</p>
    </div>
  )
}

type Counts = { known: number; growing: number; unseen: number; total: number }
function count(ns: MapNodeView[]): Counts {
  const known = ns.filter(n => n.state === 'knows').length
  const unseen = ns.filter(n => n.state === 'fog').length
  return { known, growing: ns.length - known - unseen, unseen, total: ns.length }
}

/** Per level, counted with everything below it (B1 = A2 + B1), plus the level
 *  alone. The nearest level not closed yet = the first level where under 80%
 *  of its own *checked* skills are known. */
function levelSummary(nodes: MapNodeView[]) {
  const rows = BANDS.map(band => ({
    band,
    upTo: count(nodes.filter(n => upToLevel(n.level, band))),
    own: count(nodes.filter(n => levelBand(n.level) === band)),
  })).filter(r => r.own.total > 0)
  const nearest = rows.find(r => r.own.known + r.own.growing > 0 && r.own.known / (r.own.known + r.own.growing) < 0.8)?.band ?? null
  return { rows, nearest }
}

function Overview({ map, level, onLevel, onOpen }: { map: StudentMap; level: LevelBand | null; onLevel: (l: LevelBand | null) => void; onOpen: (code: string) => void }) {
  const nodes = map.clusters.flatMap(c => c.nodes)
  const levels = levelSummary(nodes)
  const known = nodes.filter(n => n.state === 'knows').length
  const growing = nodes.filter(n => n.state === 'passive' || n.state === 'border' || n.state === 'fading').length
  const unseen = nodes.filter(n => n.state === 'fog').length
  const step = map.steps[0]
  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-xs text-[#a0abcc] mb-2">Що на карті</h3>
        <div className="grid grid-cols-3 gap-2">
          {[[known, 'знаєте', STATE_HEX.knows], [growing, 'ще вчити', STATE_HEX.border], [unseen, 'не перевірено', '#b3bcd8']].map(([n, l, col]) => (
            <div key={l as string} className="bg-[#131f4d] rounded-xl px-3 py-2.5">
              <b className="block text-2xl leading-tight" style={{ color: col as string }}>{n as number}</b>
              <span className="text-xs text-[#a0abcc]">{l as string}</span>
            </div>
          ))}
        </div>
      </div>

      <div>
        <h3 className="text-xs text-[#a0abcc] mb-2">За рівнями <span className="opacity-70">(орієнтовно)</span></h3>
        <ul className="space-y-1.5">
          {levels.rows.map((r, i) => {
            const on = level === r.band
            const w = (n: number) => `${(100 * n) / r.upTo.total}%`
            return (
              <li key={r.band}>
                <button type="button" onClick={() => onLevel(on ? null : r.band)} aria-pressed={on}
                  className={`w-full text-left rounded-xl border px-3 py-2 ${on ? 'border-[#57e4ff] bg-[#16306e]' : 'border-[#27346a] bg-[#131f4d] hover:border-[#3a56a8]'}`}>
                  <div className="flex items-baseline justify-between gap-2">
                    <b className="text-base">{i === 0 ? r.band : `До ${r.band} включно`}</b>
                    {levels.nearest === r.band && <span className="text-[11px] font-semibold rounded-full px-2 bg-[#57e4ff] text-[#05202a]">найближчий</span>}
                  </div>
                  <div className="flex h-1.5 rounded-full overflow-hidden bg-[#1b2760] my-1.5">
                    <i style={{ width: w(r.upTo.known), background: STATE_HEX.knows }} />
                    <i style={{ width: w(r.upTo.growing), background: STATE_HEX.border }} />
                  </div>
                  <div className="text-xs text-[#d0d8ef]">знаєте {r.upTo.known} · ще вчити {r.upTo.growing} · не перевірено {r.upTo.unseen}</div>
                  {i > 0 && (
                    <div className="text-[11px] text-[#8fa4e0] mt-0.5">з них {r.band}: знаєте {r.own.known} · ще вчити {r.own.growing} · не перевірено {r.own.unseen}</div>
                  )}
                </button>
              </li>
            )
          })}
        </ul>
        <p className="text-[11px] text-[#8fa4e0] mt-1.5">Не оцінка: лише показує, що з рівня вже є. Неперевірене не означає «не знаєте».</p>
      </div>

      {step && (
        <div>
          <h3 className="text-xs text-[#a0abcc] mb-2">Ваш наступний крок</h3>
          <div className="rounded-2xl border border-[#2f4a9a] p-4" style={{ background: 'linear-gradient(160deg,#16306e,#121d4b)' }}>
            <div className="text-xl font-bold leading-tight text-[#57e4ff]">{SHORT[step.code] ?? step.name}</div>
            <p className="mt-1.5 mb-3 text-sm text-[#d5dcf2]">Навчитися {step.skill}.</p>
            <button type="button" onClick={() => onOpen(step.code)}
              className="rounded-xl bg-[#57e4ff] text-[#05202a] font-semibold px-4 py-2.5 text-sm hover:brightness-105">
              Показати на карті
            </button>
            {map.steps.length > 1 && (
              <div className="flex flex-wrap gap-2 mt-3">
                {map.steps.slice(1, 3).map(s => (
                  <button key={s.code} type="button" onClick={() => onOpen(s.code)}
                    className="rounded-full border border-[#27346a] bg-[#0f1a46] px-3 py-1.5 text-sm hover:border-[#3a56a8]">
                    Далі: {SHORT[s.code] ?? s.name}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <div>
        <h3 className="text-xs text-[#a0abcc] mb-2">Як читати</h3>
        <ul className="space-y-1.5 text-sm">
          {SHOWN_ORDER.map(st => (
            <li key={st} className="flex items-start gap-2.5"><span className="mt-1"><Dot state={st} /></span><span><b className="font-semibold">{STATE_TEXT[st].label}</b>: {STATE_TEXT[st].hint}</span></li>
          ))}
        </ul>
      </div>
      <p className="text-xs text-[#a0abcc]">
        Тест бачить письмо і читання. Говоріння уточнимо на пробному уроці.
      </p>
    </div>
  )
}

const LEVEL_NOTE: Record<string, string> = { 'B1+': 'верхня частина B1' }

function ClusterPanel({ c, isStep, level, focus, onBack, lessons, wishes, wished, onWished, wishedLessons, onWishedLesson, checkLeft = 0 }: {
  c: MapClusterView; isStep: boolean; level: LevelBand | null; focus: ShownState | null; onBack: () => void
  checkLeft?: number
  lessons?: LessonCard[]; wishes?: MapWishes; wished?: boolean; onWished?: () => void
  wishedLessons?: string[]; onWishedLesson?: (id: string) => void
}) {
  const [open, setOpen] = useState<string | null>(null)
  // A recommended lesson opened in the panel (the lesson sheet), not its page.
  const [lesson, setLesson] = useState<LessonCard | null>(null)
  if (lesson) {
    return (
      <LessonSheet l={lesson} c={c} onBack={() => setLesson(null)} wishes={wishes}
        saved={!!wishedLessons?.includes(lesson.id)} onSaved={() => onWishedLesson?.(lesson.id)} />
    )
  }
  const known = c.nodes.filter(n => n.state === 'knows').length
  const pct = c.nodes.length ? Math.round((100 * known) / c.nodes.length) : 0
  return (
    <div>
      <button type="button" onClick={onBack} className="text-[#a8cfff] text-sm py-1.5">← Уся карта</button>
      <div className="text-2xl font-bold leading-tight mt-1">{c.name}</div>
      <div className="text-sm text-[#a0abcc] mt-1">
        {c.level} · {c.nodes.length} вмінь
        {c.levelGuess ? <> · тест цю тему не перевіряє: висновок за вашим рівнем</> : c.provisional && <> · висновок за одним завданням</>}
      </div>
      <div className="h-2 rounded-full bg-[#1b2760] overflow-hidden mt-3 mb-1">
        <i className="block h-full" style={{ width: `${pct}%`, background: 'linear-gradient(90deg,#10b981,#34d399)' }} />
      </div>
      <div className="text-sm text-[#a0abcc]">Знаєте {pct}%</div>
      {checkLeft > 0 && c.checkMethod === 'test' && canOfferTopicCheck(c.state, c.provisional) && <CheckButton c={c} left={checkLeft} />}
      {c.checkMethod === 'speaking' && <TutorChecks c={c} wishes={wishes} />}
      {/* Right under «Перевірити» (owner, 2026-12-19): after a check shows a gap, the next move is here, not below the lessons. */}
      {wishes && <WishButton c={c} wishes={wishes} saved={!!wished} onSaved={() => onWished?.()} />}

      <ul className="mt-4 space-y-2">
        {c.nodes.map((n: MapNodeView) => {
          const st = shownNode(n, c.provisional)
          const lit = upToLevel(n.level, level) && (!focus || focus === st)
          return (
          <li key={n.code} className={lit ? undefined : 'opacity-40'}>
            <button type="button" onClick={() => setOpen(open === n.code ? null : n.code)} aria-expanded={open === n.code}
              className={`w-full text-left rounded-xl border bg-[#131f4d] px-3 py-2.5 grid grid-cols-[auto_minmax(0,1fr)] gap-x-2.5 gap-y-1 items-center ${open === n.code ? 'border-[#57e4ff]' : 'border-[#27346a]'}`}>
              <Dot state={st} />
              <span className="text-[15px] leading-snug">{n.canDo}</span>
              <span className="col-start-2 flex flex-wrap gap-1.5">
                <Chip state={st} />
                <span className="text-xs rounded-full px-2 py-px bg-[#1b2760] text-[#a0abcc]">{LEVEL_NOTE[n.level] ?? n.level}</span>
              </span>
            </button>
            {open === n.code && (
              <div className="bg-[#0c163e] border border-t-0 border-[#27346a] rounded-b-xl -mt-1.5 p-3 text-sm text-[#d0d8ef]">
                {st === 'fog' && c.checkMethod === 'speaking'
                  ? 'Перевіримо в розмові на пробному уроці.'
                  : `${STATE_TEXT[st].label}: ${STATE_TEXT[st].hint}.`}
              </div>
            )}
          </li>
          )
        })}
      </ul>

      {lessons && lessons.length > 0 && <RecommendedLessons lessons={lessons} onOpen={setLesson} />}

      <h3 className="text-xs text-[#a0abcc] mt-5 mb-1.5">Що далі тут</h3>
      <p className="text-sm text-[#a0abcc]">
        {isStep ? `Це ваш наступний крок: навчитися ${c.skill}.`
          : c.state === 'fog' ? (c.checkMethod === 'speaking' ? 'Почнемо з розмови з викладачем: вона покаже, з чого тут починати.' : 'Цю ділянку тест ще не бачив. Відкриємо на уроках.')
          : c.state === 'knows' ? (c.provisional ? 'Схоже, знаєте: перевіримо ще одним завданням або на уроці.' : 'Тут усе гаразд. Повернемось сюди для повторення.')
          : 'Тут поки треба закріпити те, на що ця тема спирається.'}
      </p>
    </div>
  )
}

/** Lessons on this topic (by the lessons' Map codes, picked on the server). */
function RecommendedLessons({ lessons, onOpen }: { lessons: LessonCard[]; onOpen: (l: LessonCard) => void }) {
  return (
    <section className="mt-5">
      <h3 className="text-xs text-[#a0abcc] mb-1.5">Рекомендовані уроки</h3>
      <ul className="space-y-2">
        {lessons.map(l => (
          <li key={l.id}>
            <button type="button" onClick={() => onOpen(l)}
              className="w-full text-left flex gap-3 items-center rounded-xl border border-[#27346a] bg-[#131f4d] hover:border-[#57e4ff] p-2">
              {l.cover
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={l.cover} alt="" className="w-16 h-10 rounded-md object-cover shrink-0" loading="lazy" />
                : <span className="w-16 h-10 rounded-md bg-[#1b2760] shrink-0" />}
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] leading-snug line-clamp-2">{l.title}</span>
                <span className="block text-xs text-[#a0abcc] mt-0.5">
                  {l.level && <>{l.level} · </>}
                  {l.trains > 0 ? `тренує ${l.trains} ${skillsWord(l.trains)}, яких бракує` : 'для повторення'}
                </span>
              </span>
              <span className="text-[#a8cfff] shrink-0 pr-1" aria-hidden>›</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="text-xs text-[#a0abcc] mt-1.5">Уроки проходять наживо з викладачем.</p>
    </section>
  )
}

/** A recommended lesson in the panel: cover, what it is about, the skills it
 *  trains and «Додати до плану навчання з викладачем» (122). */
function LessonSheet({ l, c, onBack, wishes, saved, onSaved }: {
  l: LessonCard; c: MapClusterView; onBack: () => void; wishes?: MapWishes; saved: boolean; onSaved: () => void
}) {
  return (
    <div>
      <button type="button" onClick={onBack} className="text-[#a8cfff] text-sm py-1.5">← {c.name}</button>
      {l.cover
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={l.cover} alt="" className="w-full aspect-video rounded-xl object-cover mt-2" />
        : null}
      <div className="text-xl font-bold leading-tight mt-3">{l.title}</div>
      <div className="text-sm text-[#a0abcc] mt-1">
        {l.level && <>{l.level} · </>}живий урок з викладачем
      </div>
      {l.description && <p className="text-sm text-[#d0d8ef] mt-3 leading-relaxed">{l.description}</p>}
      {l.skills.length > 0 && (
        <>
          <h3 className="text-xs text-[#a0abcc] mt-4 mb-1.5">Що тренує з цієї теми</h3>
          <ul className="space-y-1.5 text-sm">
            {l.skills.slice(0, 5).map(sk => (
              <li key={sk} className="flex gap-2"><span className="text-[#57e4ff]">✦</span><span>{sk}</span></li>
            ))}
          </ul>
        </>
      )}
      {wishes && <WishButton c={c} lesson={l} wishes={wishes} saved={saved} onSaved={onSaved} />}
    </div>
  )
}

function skillsWord(n: number) {
  const d = n % 10, h = n % 100
  if (d >= 1 && d <= 4 && !(h >= 11 && h <= 14)) return 'вміння'
  return 'вмінь'
}

/** «Додати в план навчання» (has a tutor) / «Розібрати на пробному уроці»
 *  (no tutor yet): saves a learning wish for this topic (121) or, in the
 *  lesson sheet, for this lesson (122). */
/** «Перевірити» (125): a few tasks on this topic only, then back to the map. */
/** Speaking / writing topics: no «Перевірити» (a written task can't show
 *  them), so say who checks them instead (owner, 2026-12-19). */
function TutorChecks({ c, wishes }: { c: MapClusterView; wishes?: MapWishes }) {
  const writing = c.code.startsWith('W')
  const where = !wishes || wishes.mode === 'plan' ? 'на уроці' : 'на пробному уроці'
  return (
    <div className="mt-4 rounded-xl border border-[#3a4a8a] bg-[#16245a] p-3">
      <div className="text-sm font-semibold">{writing ? 'Письмо перевіряє викладач' : 'Це вміння перевіряє викладач у розмові'}</div>
      <p className="text-xs text-[#a0abcc] mt-1">
        {writing
          ? `Тест цього не бачить. Викладач подивиться ваші тексти ${where} і оновить карту.`
          : `Письмове завдання не покаже, як ви говорите. Послухаємо ${where} і оновимо карту.`}
      </p>
    </div>
  )
}

function CheckButton({ c, left }: { c: MapClusterView; left: number }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const n = Math.min(left, 5)
  async function go() {
    setBusy(true)
    setError('')
    const res = await startTopicCheck(c.code)
    if (res.status === 'ok') { router.push(`/play/${res.code}`); return }
    setBusy(false)
    setError(res.status === 'nothing_left' ? 'Нових завдань з цієї теми поки немає.' : 'Не вдалося почати. Спробуйте ще раз.')
  }
  return (
    <div className="mt-4 rounded-xl border border-[#3a4a8a] bg-[#16245a] p-3">
      <div className="text-sm font-semibold">Перевірити цю тему</div>
      <p className="text-xs text-[#a0abcc] mt-1">
        {n} {n === 1 ? 'коротке завдання' : n < 5 ? 'короткі завдання' : 'коротких завдань'} лише з цієї теми, 2–3 хвилини. Карта оновиться одразу.
      </p>
      <button type="button" onClick={go} disabled={busy}
        className="mt-2.5 w-full rounded-xl bg-[#ffd166] hover:bg-[#ffe09a] disabled:opacity-60 text-[#0a1238] font-semibold text-sm px-4 py-2.5">
        {busy ? 'Готуємо завдання…' : 'Перевірити'}
      </button>
      {error && <p className="text-xs text-[#ff9aa8] mt-1.5">{error}</p>}
    </div>
  )
}

function WishButton({ c, lesson, wishes, saved, onSaved }: {
  c: MapClusterView; lesson?: LessonCard; wishes: MapWishes; saved: boolean; onSaved: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const plan = wishes.mode === 'plan'

  async function save() {
    setBusy(true)
    setError('')
    const res = await addLearningWish(c.code, lesson?.id ?? null)
    setBusy(false)
    if (res.error) { setError(res.error); return }
    onSaved()
    // The trial form below the map (no request yet) gets the topic in its note.
    if (!plan && !wishes.hasTrialRequest) window.dispatchEvent(new CustomEvent('trial-prefill', { detail: lesson ? `${c.name} (урок «${lesson.title}»)` : c.name }))
  }

  if (saved) {
    return (
      <div className="mt-4 rounded-xl border border-[#2f7d62] bg-[#0f2f2a] px-3 py-2.5 text-sm text-[#bdf5dc]">
        {plan
          ? `✓ У плані навчання: викладач побачить ${lesson ? 'цей урок' : 'цю тему'}.`
          : wishes.hasTrialRequest
            ? `✓ Розберемо ${lesson ? 'цей урок' : 'цю тему'} на пробному уроці.`
            : <>✓ Записали. <a href="#trial" className="underline">Залиште заявку на пробний урок ↓</a></>}
      </div>
    )
  }
  return (
    <div className="mt-4">
      <button type="button" onClick={save} disabled={busy}
        className="w-full rounded-xl bg-[#57e4ff] hover:bg-[#8aeeff] disabled:opacity-60 text-[#0a1238] font-semibold text-sm px-4 py-2.5">
        {busy ? 'Зберігаємо…' : plan ? (lesson ? 'Додати до плану навчання з викладачем' : 'Додати в план навчання') : 'Розібрати на пробному уроці'}
      </button>
      {error && <p className="text-xs text-[#ff9aa8] mt-1.5">{error}</p>}
    </div>
  )
}
