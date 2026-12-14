'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import type { MapClusterView, MapNodeView, StudentMap } from '@/lib/map/student-map'
import { levelBand, starLayout, type LayoutCluster, type LevelBand } from '@/lib/map/star-layout'
import { SHOWN_ORDER, STATE_HEX, STATE_TEXT, shownState, type ShownState } from '@/lib/map/palette'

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
  L1: "Робота й кар'єра", L2: 'Побут і подорожі', L3: 'make / do / take', L4: 'Фразові дієслова', L5: 'Словотвір',
  L6: "Зв'язки в тексті", F1: 'Розповідь про досвід', F2: 'Думка і незгода', F3: 'Порівняти й обрати',
  F4: 'Проблема і прохання', F5: 'Гіпотетичне', R1: 'Читання',
}

function Dot({ state }: { state: ShownState }) {
  const hex = STATE_HEX[state]
  if (state === 'fog') return <span className="inline-block w-3 h-3 rounded-full border-[1.5px] border-dashed shrink-0" style={{ borderColor: hex }} />
  if (state === 'likely') return <span className="inline-block w-3 h-3 rounded-full border-[1.5px] border-dashed shrink-0" style={{ borderColor: STATE_HEX.knows, background: hex }} />
  return <span className="inline-block w-3 h-3 rounded-full shrink-0" style={{ background: hex, boxShadow: state === 'knows' ? `0 0 8px ${hex}90` : undefined }} />
}

function Chip({ state }: { state: ShownState }) {
  const hex = STATE_HEX[state]
  return <span className="text-xs font-semibold rounded-full px-2.5 py-px" style={{ background: `${hex}26`, color: state === 'fog' ? '#a6b0cf' : hex }}>{STATE_TEXT[state].label}</span>
}

/** Level filter: a level includes everything below it. */
const BAND_RANK: Record<LevelBand, number> = { A2: 0, B1: 1, B2: 2 }
function upToLevel(nodeLevel: string, level: LevelBand | null) {
  if (!level) return true
  const b = levelBand(nodeLevel)
  return b !== null && BAND_RANK[b] <= BAND_RANK[level]
}

const FULL_VIEW = { x: -60, y: -50, w: 1120 }

// Deterministic background stars.
const STARS = (() => {
  let seed = 7
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  return Array.from({ length: 170 }, () => ({
    cx: Math.round(rnd() * 1080 - 40), cy: Math.round(rnd() * 1080 - 40),
    r: +(rnd() * 1.3 + 0.3).toFixed(1), o: +(rnd() * 0.6 + 0.15).toFixed(2),
  }))
})()

export function StarMap({ map }: { map: StudentMap }) {
  const layout = useMemo(() => starLayout(map.clusters, map.nodeEdges), [map])
  const byCode = useMemo(() => new Map(map.clusters.map(c => [c.code, c])), [map])
  const pos = useMemo(() => new Map(layout.clusters.map(c => [c.code, c])), [layout])
  const [sel, setSel] = useState<string | null>(null)
  const [level, setLevel] = useState<LevelBand | null>(null)
  const [full, setFull] = useState(false)
  const [focus, setFocus] = useState<ShownState | null>(null)
  const [view, setView] = useState(FULL_VIEW)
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
    const w = Math.min(1300, Math.max(300, v.w * f))
    zoomTo(cx - w / 2, cy - w / 2, w)
  }

  function open(code: string) {
    setSel(code)
    const c = pos.get(code)
    if (c) zoomTo(c.x - 300, c.y - 300, 600)
  }
  function close() {
    setSel(null)
    zoomTo(FULL_VIEW.x, FULL_VIEW.y, FULL_VIEW.w)
  }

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
  const selView = sel ? byCode.get(sel) : null

  return (
    <div className={`grid lg:grid-cols-[minmax(0,1fr)_340px] overflow-hidden border-[#27346a] bg-[#101b45] text-[#e9edf9] ${
      full ? 'fixed inset-0 z-50 overflow-y-auto lg:overflow-hidden' : 'rounded-3xl border'}`}>
      <div className={`flex flex-col ${full ? 'h-[75vh] lg:h-screen' : 'h-[min(115vw,620px)] lg:h-[min(720px,calc(100vh-8rem))] lg:min-h-[480px]'}`}>
      <div className="relative flex-1 min-h-0 overflow-hidden" style={{ background: 'radial-gradient(circle at 50% 50%, #13225a 0, #0a1230 62%)' }}>
        <svg
          ref={svgRef}
          viewBox={`${view.x} ${view.y} ${view.w} ${view.w}`}
          className="w-full h-full block select-none touch-none"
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
          </defs>

          <g opacity={0.7}>
            {STARS.map((s, i) => <circle key={i} cx={s.cx} cy={s.cy} r={s.r} fill="#c9d6ff" opacity={s.o} />)}
          </g>

          {/* Rings: basics in the centre, harder further out. */}
          {layout.rings.map(r => (
            <g key={r.index} pointerEvents="none">
              {r.index > 0 && <circle cx={500} cy={500} r={r.r} fill="none" stroke="#7aa2ff" strokeWidth={1.2} strokeDasharray="3 9" opacity={0.3} />}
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

          {layout.clusters.map(c => (
            <Constellation key={c.code} c={c} view={byCode.get(c.code)!} selected={sel === c.code} level={level} focus={focus}
              onOpen={() => { if (!moved.current) open(c.code) }} />
          ))}

          <g pointerEvents="none">
            {layout.clusters.filter(c => c.territory === 'x').flatMap(c => [0, 1, 2].map(i => (
              <circle key={`${c.code}-${i}`} cx={c.x + (i - 1) * 26} cy={c.y + (i % 2 ? 14 : -8)} r={46} fill="#8ea2d6" opacity={0.13} filter="url(#sm-bl)" />
            )))}
          </g>

          {stepMark && (
            <g pointerEvents="none">
              <circle cx={stepMark.x} cy={stepMark.y} r={10} fill="none" stroke="#57e4ff" strokeWidth={2.5} className="star-pulse" />
              <g transform={`translate(${stepMark.x + 12},${stepMark.y - 40})`}>
                <rect width={132} height={26} rx={13} fill="#57e4ff" />
                <text x={66} y={18} textAnchor="middle" fontSize={14} fontWeight={700} fill="#05202a">Наступний крок</text>
              </g>
            </g>
          )}
        </svg>

        <div className="absolute right-3 top-3 flex flex-col items-end gap-1">
          <div role="group" aria-label="Рівень" className="flex rounded-xl border border-[#27346a] bg-[#0b1438e6] p-0.5 text-sm">
            {([null, 'A2', 'B1', 'B2'] as const).map(l => (
              <button key={l ?? 'all'} type="button" aria-pressed={level === l} onClick={() => setLevel(l)}
                className={`px-3 py-1.5 rounded-lg min-h-9 ${level === l ? 'bg-[#22327a] text-white' : 'text-[#a0abcc] hover:text-white'}`}>
                {l ?? 'Усі'}
              </button>
            ))}
          </div>
          <span className="text-[11px] text-[#8fa4e0] bg-[#0a1230aa] px-2 rounded pointer-events-none">рівні орієнтовні</span>
        </div>
        <span className="hidden sm:block absolute left-3.5 top-3 text-xs text-[#a0abcc] bg-[#0a1230aa] px-2.5 py-1 rounded-lg pointer-events-none">
          Натисніть на сузір&apos;я, щоб відкрити
        </span>
        <button type="button" onClick={() => setFull(f => !f)} aria-pressed={full}
          className="absolute right-3 bottom-3 rounded-xl border border-[#27346a] bg-[#0f1a46e6] px-3.5 py-2 text-sm font-medium hover:bg-[#1a2760]">
          {full ? '✕ Згорнути' : '⛶ На весь екран'}
        </button>
        <div className="absolute left-3.5 bottom-3.5 flex flex-col gap-1.5">
          {([['+', 'Наблизити', () => zoomBy(0.7)], ['−', 'Віддалити', () => zoomBy(1.4)], ['⤢', 'Уся карта', () => zoomTo(FULL_VIEW.x, FULL_VIEW.y, FULL_VIEW.w)]] as const).map(([t, label, fn]) => (
            <button key={label as string} type="button" aria-label={label as string} onClick={fn as () => void}
              className="w-11 h-11 rounded-xl border border-[#27346a] bg-[#0f1a46cc] text-xl hover:bg-[#1a2760]">
              {t as string}
            </button>
          ))}
        </div>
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
        {selView ? <ClusterPanel c={selView} isStep={step?.code === sel} level={level} focus={focus} onBack={close} /> : <Overview map={map} level={level} onLevel={setLevel} onOpen={open} />}
      </aside>

      <style>{`
        .star-pulse { animation: star-pu 1.8s ease-out infinite; }
        @keyframes star-pu { 0% { r: 8; opacity: 1 } 100% { r: 26; opacity: 0 } }
        .star-cl { transition: transform .8s cubic-bezier(.3,.7,.2,1), opacity .4s; cursor: pointer; }
        .star-cl .hit { fill: transparent; }
        .star-cl:hover .hit, .star-cl.sel .hit { fill: #57e4ff12; stroke: #57e4ff55; stroke-width: 1.5; }
        .star-cl, .star-cl:focus { outline: none; }
        @media (max-width: 860px) { .star-lbl { font-size: 22px; } .star-ring { font-size: 24px; } }
        .star-cl:focus-visible .hit { stroke: #57e4ff; stroke-width: 2; }
        @media (prefers-reduced-motion: reduce) { .star-pulse { animation: none; r: 16 } .star-cl { transition: none } }
      `}</style>
    </div>
  )
}

function Constellation({ c, view, selected, level, focus, onOpen }: {
  c: LayoutCluster; view: MapClusterView; selected: boolean; level: LevelBand | null; focus: ShownState | null; onOpen: () => void
}) {
  const node = new Map(view.nodes.map(n => [n.code, n]))
  const shown = (code: string): ShownState => shownState(node.get(code)?.state ?? 'fog', view.provisional)
  const lit = (code: string) => upToLevel(node.get(code)?.level ?? '', level) && (!focus || shown(code) === focus)
  const any = c.nodes.some(n => lit(n.code))
  const at = new Map(c.nodes.map(n => [n.code, n]))
  return (
    <g
      className={`star-cl${selected ? ' sel' : ''}`}
      style={{ transform: `translate(${c.x}px, ${c.y}px)`, opacity: any ? 1 : 0.3 }}
      tabIndex={0}
      role="button"
      aria-label={view.name}
      onClick={onOpen}
      onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen() } }}
    >
      <circle className="hit" r={58} cy={4} />
      {c.edges.map(e => {
        const a = at.get(e.from)!, b = at.get(e.to)!
        return <line key={`${e.from}-${e.to}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#6f82c0" strokeWidth={1.3}
          opacity={(e.soft ? 0.35 : 0.55) * (any ? 1 : 0.5)} strokeDasharray={e.soft ? '3 4' : undefined} />
      })}
      {c.nodes.map(n => {
        const st = shown(n.code)
        const hex = STATE_HEX[st]
        const dim = lit(n.code) ? 1 : 0.13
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
        fill={c.territory === 'x' ? '#7b87ab' : c.territory === 'k' ? '#bbf7d0' : '#d9e0f5'}
        fontWeight={c.territory === 'k' ? 600 : 400}
        stroke="#0a1230" strokeWidth={5} strokeLinejoin="round" paintOrder="stroke">
        {SHORT[c.code] ?? view.name}
      </text>
    </g>
  )
}

const BANDS: LevelBand[] = ['A2', 'B1', 'B2']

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
              Розібрати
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

function ClusterPanel({ c, isStep, level, focus, onBack }: { c: MapClusterView; isStep: boolean; level: LevelBand | null; focus: ShownState | null; onBack: () => void }) {
  const [open, setOpen] = useState<string | null>(null)
  const known = c.nodes.filter(n => n.state === 'knows').length
  const pct = c.nodes.length ? Math.round((100 * known) / c.nodes.length) : 0
  return (
    <div>
      <button type="button" onClick={onBack} className="text-[#a8cfff] text-sm py-1.5">← Уся карта</button>
      <div className="text-2xl font-bold leading-tight mt-1">{c.name}</div>
      <div className="text-sm text-[#a0abcc] mt-1">
        {c.level} · {c.nodes.length} вмінь
        {c.provisional && <> · висновок за одним завданням</>}
      </div>
      <div className="h-2 rounded-full bg-[#1b2760] overflow-hidden mt-3 mb-1">
        <i className="block h-full" style={{ width: `${pct}%`, background: 'linear-gradient(90deg,#10b981,#34d399)' }} />
      </div>
      <div className="text-sm text-[#a0abcc]">Знаєте {pct}%</div>

      <ul className="mt-4 space-y-2">
        {c.nodes.map((n: MapNodeView) => {
          const st = shownState(n.state, c.provisional)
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

      <h3 className="text-xs text-[#a0abcc] mt-5 mb-1.5">Що далі тут</h3>
      <p className="text-sm text-[#a0abcc]">
        {isStep ? `Це ваш наступний крок: навчитися ${c.skill}.`
          : c.state === 'fog' ? (c.checkMethod === 'speaking' ? 'Говоріння тест не бачить. Подивимося разом на пробному уроці.' : 'Цю ділянку тест ще не бачив. Відкриємо на уроках.')
          : c.state === 'knows' ? (c.provisional ? 'Схоже, знаєте: перевіримо ще одним завданням або на уроці.' : 'Тут усе гаразд. Повернемось сюди для повторення.')
          : 'Тут поки треба закріпити те, на що ця тема спирається.'}
      </p>
    </div>
  )
}
