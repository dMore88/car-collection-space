import { useMemo } from 'react'
import { PRESETS } from './archetypes'
import { BOX_MAX_M, UNIT_M } from '../../core'
import { normalize, toX, toY, type ArchetypeId, type Geometry, type Pt } from './model'
import { REFERENCES } from './references'

// Side view in real meters, car facing left, front bumper at x = 0.
// Screen y = −y, so the ground sits at 0 and everything above is negative.

export type RefMode = 'off' | 'raw' | 'normalized'

interface Props {
  id: ArchetypeId
  g: Geometry
  showGrid: boolean
  showHardpoints: boolean
  showAverage: Geometry | null
  refMode: RefMode
}

const VIEW = { x: -0.5, y: -2.9, w: 6.9, h: 3.25 }
const f = (n: number) => n.toFixed(4)
const P = (p: Pt) => `${f(p.x)} ${f(-p.y)}`

function outlinePath(g: Geometry) {
  const [first] = g.outline
  let d = `M ${P(first.p0)}`
  for (const b of g.outline) d += ` C ${P(b.c1)} ${P(b.c2)} ${P(b.p1)}`
  return d
}

/** Closed body: upper outline, then the sills back to the front with both wheel arches cut out. */
function bodyPath(g: Geometry) {
  const p = g.params
  const gc = p.rideHeight
  const r = p.wheelDiameter / 2
  const R = r + g.arch.gap
  const dy = gc - r
  let d = outlinePath(g)
  for (const ax of [g.hardpoints.rearAxleX, g.hardpoints.frontAxleX]) {
    if (Math.abs(dy) >= R) continue
    const dx = Math.sqrt(R * R - dy * dy)
    const large = r > gc ? 1 : 0
    d += ` L ${P({ x: ax + dx, y: gc })} A ${f(R)} ${f(R)} 0 ${large} 0 ${P({ x: ax - dx, y: gc })}`
  }
  return `${d} Z`
}

const poly = (pts: Pt[]) => pts.map(P).join(' ')

function refPolylines(id: ArchetypeId, g: Geometry, mode: RefMode) {
  if (mode === 'off') return []
  return REFERENCES[id].map((r) => {
    if (mode === 'raw')
      return [{ x: 0, y: r.nose }, { x: r.hood[0], y: r.hood[1] }, { x: r.cowl[0], y: r.cowl[1] }, { x: r.roofS, y: r.h }, { x: r.roofE, y: r.h }, { x: r.tail[0], y: r.tail[1] }, { x: r.L, y: r.rear }]
    const s = normalize(r)
    const p = g.params
    const uv = (u: number, v: number) => ({ x: toX(u, p), y: toY(v, p) })
    return [uv(0, s.nose), uv(s.hood.u, s.hood.v), uv(s.cowl.u, s.cowl.v), uv(s.roofStart, 2), uv(s.roofEnd, 2), uv(s.tail.u, s.tail.v), uv(3, s.rear)]
  })
}

export function ProfileView({ id, g, showGrid, showHardpoints, showAverage, refMode }: Props) {
  const h = g.hardpoints
  const r = g.params.wheelDiameter / 2
  const refs = useMemo(() => refPolylines(id, g, refMode), [id, g, refMode])

  // Wheel grid anchored on the front axle, so wheels sit on grid lines.
  const gridXs: number[] = []
  for (let x = h.frontAxleX - 2 * UNIT_M; x < VIEW.x + VIEW.w; x += UNIT_M) if (x > VIEW.x) gridXs.push(x)
  const gridYs: number[] = []
  for (let y = 0; y < -VIEW.y; y += UNIT_M) gridYs.push(y)

  const hp: [string, Pt][] = [
    ['front bumper', h.frontBumper],
    ['hood front', h.hoodFront],
    ['cowl', h.cowl],
    ['roof start', h.roofStart],
    ['roof end', h.roofEnd],
    ['tail top', h.tailTop],
    ['rear bumper', h.rearBumper],
  ]

  return (
    <svg viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}`} className="h-full w-full" role="img" aria-label={`${PRESETS[id].id} side profile`}>
      {showGrid && (
        <g stroke="#d4d4d4" strokeWidth={0.004}>
          {gridXs.map((x) => (
            <line key={`x${x}`} x1={x} x2={x} y1={VIEW.y} y2={0} />
          ))}
          {gridYs.map((y) => (
            <line key={`y${y}`} x1={VIEW.x} x2={VIEW.x + VIEW.w} y1={-y} y2={-y} />
          ))}
          {gridXs.map((x) => (
            <text key={`t${x}`} x={x + 0.02} y={VIEW.y + 0.1} fontSize={0.07} fill="#a3a3a3" stroke="none">
              {Math.round((x - h.frontAxleX) / UNIT_M)}
            </text>
          ))}
        </g>
      )}

      {/* 8 cm box at 1:64 = 5.12 m of real length */}
      <g>
        <rect x={0} y={VIEW.y + 0.2} width={BOX_MAX_M.length} height={-VIEW.y - 0.2} fill="none" stroke="#f97316" strokeWidth={0.008} strokeDasharray="0.05 0.04" />
        <text x={BOX_MAX_M.length - 0.03} y={VIEW.y + 0.3} fontSize={0.08} fill="#f97316" textAnchor="end">
          8 cm box @ 1:64 = {BOX_MAX_M.length.toFixed(2)} m
        </text>
      </g>

      {/* ground */}
      <line x1={VIEW.x} x2={VIEW.x + VIEW.w} y1={0} y2={0} stroke="#737373" strokeWidth={0.008} />

      {refs.map((pts, i) => (
        <polyline key={i} points={poly(pts)} fill="none" stroke="#3b82f6" strokeOpacity={0.35} strokeWidth={0.008} />
      ))}

      <path d={bodyPath(g)} fill="#e5e5e5" stroke="#171717" strokeWidth={0.014} strokeLinejoin="round" />
      <polygon points={poly(g.window)} fill="#334155" fillOpacity={0.75} />
      <polyline points={poly(g.belt)} fill="none" stroke="#171717" strokeWidth={0.008} />

      {showAverage && (
        <path d={outlinePath(showAverage)} fill="none" stroke="#a855f7" strokeWidth={0.01} strokeDasharray="0.04 0.03" />
      )}

      {[h.frontAxleX, h.rearAxleX].map((x) => (
        <g key={x}>
          <circle cx={x} cy={-r} r={r} fill="#262626" />
          <circle cx={x} cy={-r} r={r * 0.62} fill="#a3a3a3" />
          <circle cx={x} cy={-r} r={r * 0.12} fill="#525252" />
        </g>
      ))}

      {showHardpoints && (
        <g>
          <line x1={0} x2={h.length} y1={-h.beltline} y2={-h.beltline} stroke="#16a34a" strokeWidth={0.005} strokeDasharray="0.03 0.03" />
          <line x1={0} x2={h.length} y1={-h.groundClearance} y2={-h.groundClearance} stroke="#16a34a" strokeWidth={0.005} strokeDasharray="0.03 0.03" />
          {hp.map(([label, p]) => (
            <g key={label}>
              <circle cx={p.x} cy={-p.y} r={0.025} fill="#16a34a" />
              <text x={p.x} y={-p.y - 0.06} fontSize={0.065} fill="#15803d" textAnchor="middle">
                {label}
              </text>
            </g>
          ))}
          <text x={h.length + 0.05} y={-h.beltline + 0.025} fontSize={0.065} fill="#15803d">beltline</text>
          <text x={h.length + 0.05} y={-h.groundClearance + 0.025} fontSize={0.065} fill="#15803d">ground clearance</text>
        </g>
      )}
    </svg>
  )
}
