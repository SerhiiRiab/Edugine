// The EnGlobal mark (owner's pick, 2026-12-19): a hexagon of linked nodes —
// knowledge that connects — with the top-right node yellow, the map's
// «Ростете» colour (your next step). `tone`: 'light' = white nodes for
// dark backgrounds, 'dark' = ink nodes for white / light grey backgrounds.
// Same drawing as public/edugine-network.svg (link previews, favicon).

const HEX: Array<[number, number]> = [
  [24, 8], [37.9, 16], [37.9, 32], [24, 40], [10.1, 32], [10.1, 16],
]
const NEXT = 1 // the yellow node: top right

export function EdugineMark({ tone = 'light', className = 'w-6 h-6' }: {
  tone?: 'light' | 'dark'
  className?: string
}) {
  const c = tone === 'light' ? '#ffffff' : '#3e454a'
  const line = { stroke: c, strokeWidth: 2.4, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, opacity: 0.6 }
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden>
      <path d={HEX.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join(' ') + ' Z'} {...line} />
      {HEX.map(([x, y]) => <path key={`l${x}-${y}`} d={`M24 24 L${x} ${y}`} {...line} />)}
      <circle cx="24" cy="24" r="4.4" fill={c} />
      {HEX.map(([x, y], i) => i === NEXT ? null : <circle key={`n${x}-${y}`} cx={x} cy={y} r="3.2" fill={c} />)}
      <circle cx={HEX[NEXT][0]} cy={HEX[NEXT][1]} r="8.5" fill="#fbbf24" opacity="0.35" />
      <circle cx={HEX[NEXT][0]} cy={HEX[NEXT][1]} r="4.6" fill="#fbbf24" />
    </svg>
  )
}
