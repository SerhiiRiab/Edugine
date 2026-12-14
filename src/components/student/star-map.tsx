'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import type { MapState } from '@/lib/map/engine'
import type { MapClusterView, MapNodeView, StudentMap } from '@/lib/map/student-map'
import { levelBand, starLayout, type LayoutCluster, type LevelBand } from '@/lib/map/star-layout'

// The student's map as a star chart (ported from the prototype): clusters are
// constellations on three rings — known core, in progress, fog — with the edge
// of what is known drawn around the core. Click a constellation to open its
// skills; drag to pan, wheel or +/− to zoom.

/** Short labels for the map; the full name is in the panel. */
const SHORT: Record<string, string> = {
  G1: 'Теперішні часи', G2: 'Минулі часи', G3: 'Present Perfect', G4: 'Perfect Continuous', G5: 'Past Perfect',
  G6: 'Майбутнє', G7: 'Умовні 1–2', G8: 'Умовні 3, wish', G9: 'Пасив', G10: 'Модальні', G11: 'Непряма мова',
  G12: 'Відносні речення', G13: 'Герундій та інфінітив', G14: 'Порівняння, кількість',
  L1: "Робота й кар'єра", L2: 'Побут і подорожі', L3: 'make / do / take', L4: 'Фразові дієслова', L5: 'Словотвір',
  L6: "Зв'язки в тексті", F1: 'Розповідь про досвід', F2: 'Думка і незгода', F3: 'Порівняти й обрати',
  F4: 'Проблема і прохання', F5: 'Гіпотетичне', R1: 'Читання',
}

const NODE_FILL: Record<MapState, string> = {
  knows: '#f5c45e',
  passive: '#a8cfff',
  border: '#4f95ff',
  fading: '#c48a40',
  fog: '#0a1230',
}

const LABEL: Record<MapState, string> = {
  knows: 'Засвоєно',
  passive: 'Пасивне знання',
  border: 'Треба практики',
  fading: 'Забувається',
  fog: 'Не перевірено',
}

const CHIP: Record<MapState, string> = {
  knows: 'bg-[#f5c45e26] text-[#f5c45e]',
  passive: 'bg-[#a8cfff22] text-[#a8cfff]',
  border: 'bg-[#4f95ff2e] text-[#8db9ff]',
  fading: 'bg-[#c48a4030] text-[#e0a965]',
  fog: 'bg-[#5d6a9230] text-[#a6b0cf]',
}

function Dot({ state }: { state: MapState }) {
  return state === 'fog'
    ? <span className="inline-block w-3 h-3 rounded-full border-[1.5px] border-dashed border-[#5d6a92] shrink-0" />
    : <span className="inline-block w-3 h-3 rounded-full shrink-0" style={{ background: NODE_FILL[state], boxShadow: state === 'knows' ? '0 0 8px #f5c45e90' : undefined }} />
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
      <div className={`relative overflow-hidden ${full ? 'h-[70vh] lg:h-screen' : 'h-[min(100vw,560px)] lg:h-[min(680px,calc(100vh-8rem))] lg:min-h-[440px]'}`} style={{ background: 'radial-gradient(circle at 50% 50%, #13225a 0, #0a1230 62%)' }}>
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
            <Constellation key={c.code} c={c} view={byCode.get(c.code)!} selected={sel === c.code} level={level}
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

      <aside className={`border-t lg:border-t-0 lg:border-l border-[#27346a] p-5 overflow-auto ${full ? 'lg:h-screen' : 'lg:h-[min(680px,calc(100vh-8rem))] lg:min-h-[440px]'}`}>
        {selView ? <ClusterPanel c={selView} isStep={step?.code === sel} level={level} onBack={close} /> : <Overview map={map} level={level} onLevel={setLevel} onOpen={open} />}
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

const inBand = (nodeLevel: string, level: LevelBand | null) => !level || levelBand(nodeLevel) === level

function Constellation({ c, view, selected, level, onOpen }: { c: LayoutCluster; view: MapClusterView; selected: boolean; level: LevelBand | null; onOpen: () => void }) {
  const state = new Map(view.nodes.map(n => [n.code, n.state]))
  const lvl = new Map(view.nodes.map(n => [n.code, n.level]))
  const lit = (code: string) => inBand(lvl.get(code) ?? '', level)
  const any = view.nodes.some(n => inBand(n.level, level))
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
          opacity={e.soft ? 0.35 : 0.55} strokeDasharray={e.soft ? '3 4' : undefined} />
      })}
      {c.nodes.map(n => {
        const s = state.get(n.code) ?? 'fog'
        const dim = lit(n.code) ? 1 : 0.15
        return s === 'fog'
          ? <circle key={n.code} cx={n.x} cy={n.y} r={6.5} fill="#0a1230" stroke="#5d6a92" strokeWidth={1.5} strokeDasharray="3 3" opacity={dim} />
          : <circle key={n.code} cx={n.x} cy={n.y} r={s === 'knows' ? 7.5 : 6.5} fill={NODE_FILL[s]}
              opacity={(s === 'fading' ? 0.75 : 1) * dim} filter={s === 'knows' && dim === 1 ? 'url(#sm-gl)' : undefined} />
      })}
      <text className="star-lbl" y={c.radius + 28} textAnchor="middle" fontSize={17}
        fill={c.territory === 'x' ? '#7b87ab' : c.territory === 'k' ? '#ffe3a6' : '#d9e0f5'}
        fontWeight={c.territory === 'k' ? 600 : 400}
        stroke="#0a1230" strokeWidth={5} strokeLinejoin="round" paintOrder="stroke">
        {SHORT[c.code] ?? view.name}
      </text>
    </g>
  )
}

const BANDS: LevelBand[] = ['A2', 'B1', 'B2']

/** Per level: known / still to learn / not checked. The nearest level not
 *  closed yet = the first where under 80% of the *checked* skills are known. */
function levelSummary(nodes: MapNodeView[]) {
  const rows = BANDS.map(band => {
    const ns = nodes.filter(n => levelBand(n.level) === band)
    const known = ns.filter(n => n.state === 'knows').length
    const unseen = ns.filter(n => n.state === 'fog').length
    const growing = ns.length - known - unseen
    return { band, known, growing, unseen, total: ns.length }
  }).filter(r => r.total > 0)
  const nearest = rows.find(r => r.known + r.growing > 0 && r.known / (r.known + r.growing) < 0.8)?.band ?? null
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
          {[[known, 'засвоєно', '#f5c45e'], [growing, 'у розвитку', '#a8cfff'], [unseen, 'ще не відкрито', '#b3bcd8']].map(([n, l, col]) => (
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
          {levels.rows.map(r => {
            const on = level === r.band
            const w = (n: number) => `${(100 * n) / r.total}%`
            return (
              <li key={r.band}>
                <button type="button" onClick={() => onLevel(on ? null : r.band)} aria-pressed={on}
                  className={`w-full text-left rounded-xl border px-3 py-2 ${on ? 'border-[#57e4ff] bg-[#16306e]' : 'border-[#27346a] bg-[#131f4d] hover:border-[#3a56a8]'}`}>
                  <div className="flex items-baseline justify-between gap-2">
                    <b className="text-base">{r.band}</b>
                    {levels.nearest === r.band && <span className="text-[11px] font-semibold rounded-full px-2 bg-[#57e4ff] text-[#05202a]">найближчий</span>}
                  </div>
                  <div className="flex h-1.5 rounded-full overflow-hidden bg-[#1b2760] my-1.5">
                    <i style={{ width: w(r.known), background: '#f5c45e' }} />
                    <i style={{ width: w(r.growing), background: '#4f95ff' }} />
                  </div>
                  <div className="text-xs text-[#a0abcc]">знаєте {r.known} · ще вчити {r.growing} · не перевірено {r.unseen}</div>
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
          <li className="flex items-center gap-2.5"><Dot state="knows" />Засвоєно: золоте ядро</li>
          <li className="flex items-center gap-2.5"><Dot state="passive" />Пасивне знання: впізнаєте, але ще не вживаєте</li>
          <li className="flex items-center gap-2.5"><Dot state="border" />Треба практики: ваша межа, тут ростете найшвидше</li>
          <li className="flex items-center gap-2.5"><Dot state="fading" />Забувається: колись знали, тепер помилка</li>
          <li className="flex items-center gap-2.5"><Dot state="fog" />Не перевірено: туман, відкриємо на уроках</li>
        </ul>
      </div>
      <p className="text-xs text-[#a0abcc]">
        Тест бачить письмо і читання. Говоріння (сузір&apos;я на краю карти) уточнимо на пробному уроці.
      </p>
    </div>
  )
}

const LEVEL_NOTE: Record<string, string> = { 'B1+': 'верхня частина B1' }

function ClusterPanel({ c, isStep, level, onBack }: { c: MapClusterView; isStep: boolean; level: LevelBand | null; onBack: () => void }) {
  const [open, setOpen] = useState<string | null>(null)
  const known = c.nodes.filter(n => n.state === 'knows').length
  const pct = c.nodes.length ? Math.round((100 * known) / c.nodes.length) : 0
  return (
    <div>
      <button type="button" onClick={onBack} className="text-[#a8cfff] text-sm py-1.5">← Уся карта</button>
      <div className="text-2xl font-bold leading-tight mt-1">{c.name}</div>
      <div className="text-sm text-[#a0abcc] mt-1">
        {c.level} · {c.nodes.length} вмінь
        {c.provisional && <> · попередньо</>}
      </div>
      <div className="h-2 rounded-full bg-[#1b2760] overflow-hidden mt-3 mb-1">
        <i className="block h-full" style={{ width: `${pct}%`, background: 'linear-gradient(90deg,#f5c45e,#ffd98a)' }} />
      </div>
      <div className="text-sm text-[#a0abcc]">Засвоєно {pct}%</div>

      <ul className="mt-4 space-y-2">
        {c.nodes.map((n: MapNodeView) => (
          <li key={n.code} className={inBand(n.level, level) ? undefined : 'opacity-40'}>
            <button type="button" onClick={() => setOpen(open === n.code ? null : n.code)} aria-expanded={open === n.code}
              className={`w-full text-left rounded-xl border bg-[#131f4d] px-3 py-2.5 grid grid-cols-[auto_minmax(0,1fr)] gap-x-2.5 gap-y-1 items-center ${open === n.code ? 'border-[#57e4ff]' : 'border-[#27346a]'}`}>
              <Dot state={n.state} />
              <span className="text-[15px] leading-snug">{n.canDo}</span>
              <span className="col-start-2 flex flex-wrap gap-1.5">
                <span className={`text-xs font-semibold rounded-full px-2.5 py-px ${CHIP[n.state]}`}>{LABEL[n.state]}</span>
                <span className="text-xs rounded-full px-2 py-px bg-[#1b2760] text-[#a0abcc]">{LEVEL_NOTE[n.level] ?? n.level}</span>
              </span>
            </button>
            {open === n.code && (
              <div className="bg-[#0c163e] border border-t-0 border-[#27346a] rounded-b-xl -mt-1.5 p-3 text-sm text-[#d0d8ef]">
                {n.state === 'fog'
                  ? (c.checkMethod === 'speaking' ? 'Перевіримо в розмові на пробному уроці.' : 'Тест цього ще не перевіряв. Відкриємо на уроках.')
                  : n.state === 'border' ? 'Ви вже на межі: тут ростете найшвидше.'
                  : n.state === 'passive' ? 'Впізнаєте, але ще не вживаєте самі.'
                  : n.state === 'fading' ? 'Колись знали, тепер була помилка: варто повторити.'
                  : 'Вже вживаєте правильно.'}
              </div>
            )}
          </li>
        ))}
      </ul>

      <h3 className="text-xs text-[#a0abcc] mt-5 mb-1.5">Що далі тут</h3>
      <p className="text-sm text-[#a0abcc]">
        {isStep ? `Це ваш наступний крок: навчитися ${c.skill}.`
          : c.state === 'fog' ? (c.checkMethod === 'speaking' ? 'Говоріння тест не бачить. Подивимося разом на пробному уроці.' : 'Цю ділянку тест ще не бачив. Відкриємо на уроках.')
          : c.state === 'knows' ? 'Ядро засвоєне. Повернемось сюди для повторення.'
          : 'Тут поки треба закріпити те, на що ця тема спирається.'}
      </p>
    </div>
  )
}
