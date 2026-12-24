import { useId, type ReactNode } from 'react'
import { UNIT_M, mToUnits, type Point } from '../../core'
import { warp, type CoupeGeometry, type Mark, type Warp } from './coupe'
import { formatUnits } from './format'

// Technical drawing of the coupe: side, front and rear at one scale, on a wheel
// grid that never moves. The front axle is pinned to the grid, so the car grows
// around it. Real meters; screen y = −y, ground at 0.

const U = UNIT_M
const VIEW = { x: -2.95 * U, y: -3.1 * U, w: 13.15 * U, h: 7.9 * U }
const LOWER_GROUND = 4 * U // the front and rear views stand on a grid line too
const FRONT_X = U
const REAR_X = 6 * U

const INK = '#171717'
const RED = '#dc2626'
const BLUE = '#2563eb'
const FONT = 0.115 * U

const n = (v: number) => v.toFixed(4)

// ── Details, in sheet centimeters (see coupe.ts) ─────────────────────────

const SIDE = {
  cabin: [
    'M 165,98 C 183,108.8 202,119.6 222,125 C 238,129.2 255,130 271,128.6 C 301,126 331,119 356,110.6 L 342,102.4 C 297,99.6 227,98.4 165,98 Z',
    'M 274,128.4 L 283,99.8',
  ],
  rest: [
    'M 171,98 C 165.6,80 164.6,56 167,34 Q 168,25 176,25 L 269,25 Q 280,25 286,34 L 298,54 Q 301,60 299.6,67 C 297,80 291,91 283,99.8',
    'M 10.6,64 L 44,77.6 L 37,69 L 18,61.4 Z',
    'M 0,38 L 24,42 L 17,27.6 L 0,25.4 Z',
    'M 474,90 L 417,93 L 428,84.4 L 476,78 Z',
    'M 411.6,52 L 480,52',
    'M 263,86.6 L 280,87.2 L 280,83 L 263,82.4 Z',
    'M 191,99 L 189,107 L 194,110.6 L 206,109 L 207,101.4 L 201,99.2 Z',
  ],
}

// Half views, drawn once and mirrored. Heights match the side view.
const FRONT = {
  body: 'M 0,135.2 C 18,135.2 30,134.4 38,131.6 C 43,129.8 46,127 49,122.6 L 65,98.4 C 72,95.6 79,91.6 84,86.4 Q 87,83 88.4,78 L 93,60 L 93,42 L 90.4,19.6 Q 90,16 86,16 L 0,16',
  cabin: ['M 0,129 C 16,129 28,128.2 35,126 Q 39,124.6 41.4,121 L 56,98.4 C 38,95.8 18,95.2 0,95.2'],
  rest: [
    'M 62,95.4 L 45,67 L 0,64',
    'M 50,64.6 L 87,77 L 88.6,71 L 59,61.4 Z',
    'M 0,53 L 42,53 L 50,43 L 42,26.4 L 0,26.4',
    'M 62,39 L 87,42 L 84,27.6 L 65,26.4 Z',
  ],
}
const REAR = {
  body: 'M 0,135.2 C 18,135.2 30,134.2 37,131.2 C 42,129 45,126 48,121.6 L 62,101.8 C 72,99.4 80,96 85.4,90.6 Q 88.4,87.4 89.6,82 L 93,64 L 93,44 L 89.4,19.6 Q 88.8,16 85,16 L 0,16',
  cabin: ['M 0,128.6 C 16,128.6 26,127.8 33,125.4 Q 37,124 39.6,120.4 L 50,105.6 C 34,103.4 16,103 0,103'],
  rest: [
    'M 40,87.6 L 85.6,89.6 L 89.8,79.4 L 51,81.4 Z M 0,84.6 L 45,84.6',
    'M 0,73 L 27,73 L 24,59 L 0,59',
    'M 0,52 L 93,52 M 0,34 L 50,34 L 58,16',
    'M 62,29 L 80,29 L 78,22.6 L 64,22.6 Z',
  ],
}
const MIRROR = 'M 63.5,100.6 L 72,103 L 74,109.6 L 90,109.6 L 93.6,105 L 90,100.6 L 74,100 Z'
const TIRE = { outer: 90, width: 26 }

const mapPath = (d: string, fx: (x: number) => number, fy: (y: number) => number) =>
  d.replace(/(-?[\d.]+),(-?[\d.]+)/g, (_, x: string, y: string) => `${n(fx(Number(x)))},${n(-fy(Number(y)))}`)

// ── Views ────────────────────────────────────────────────────────────────

interface CarProps {
  g: CoupeGeometry
  marks: ReadonlySet<Mark>
  ink: string
}

const pt = (p: Point) => `${n(p.x)},${n(-p.y)}`

function SideView({ g, marks, ink }: CarProps) {
  const clip = useId()
  const w = warp(g.params)
  const h = g.hardpoints
  const r = h.wheelDiameter / 2
  const R = r + g.arch.gap
  const gc = h.groundClearance
  const dx = Math.sqrt(Math.max(0, R * R - (gc - r) ** 2))
  const color = (m: Mark) => (marks.has(m) ? RED : ink)

  const first = g.outline[0].p0
  const last = g.outline[g.outline.length - 1].p1
  const at = (x: number): Point => ({ x, y: gc })
  const arc = (x: number) => `A ${n(R)} ${n(R)} 0 ${r > gc ? 1 : 0} 0 ${pt(at(x - dx))}`
  const curves = g.outline.map((b) => `C ${pt(b.c1)} ${pt(b.c2)} ${pt(b.p1)}`).join(' ')
  const body = `M ${pt(first)} ${curves} L ${pt(at(h.rearAxleX + dx))} ${arc(h.rearAxleX)} L ${pt(at(h.frontAxleX + dx))} ${arc(h.frontAxleX)} Z`
  const detail = (d: string) => mapPath(d, w.x, w.y)

  return (
    <g fill="none" strokeLinejoin="round" strokeLinecap="round">
      <clipPath id={clip}>
        <path d={body} />
      </clipPath>
      <g strokeWidth={0.013} clipPath={`url(#${clip})`}>
        {SIDE.rest.map((d) => (
          <path key={d} d={detail(d)} stroke={ink} />
        ))}
        {SIDE.cabin.map((d) => (
          <path key={d} d={detail(d)} stroke={color('cabin')} />
        ))}
      </g>
      <g strokeWidth={0.021}>
        <path stroke={color('sill')} d={`M ${pt(first)} L ${pt(at(h.frontAxleX - dx))} M ${pt(at(h.frontAxleX + dx))} L ${pt(at(h.rearAxleX - dx))} M ${pt(at(h.rearAxleX + dx))} L ${pt(last)}`} />
        {[h.frontAxleX, h.rearAxleX].map((x, i) => (
          <g key={i}>
            <path stroke={color('arches')} d={`M ${pt(at(x + dx))} ${arc(x)}`} />
            <circle cx={x} cy={-r} r={r - 0.008} stroke={color('wheels')} />
            <circle cx={x} cy={-r} r={r * 0.7} stroke={color('wheels')} strokeWidth={0.013} />
          </g>
        ))}
        {g.parts.map(({ part, segments }) => (
          <path key={part} data-part={part} stroke={color(part)} d={`M ${pt(segments[0].p0)} ${segments.map((b) => `C ${pt(b.c1)} ${pt(b.c2)} ${pt(b.p1)}`).join(' ')}`} />
        ))}
      </g>
    </g>
  )
}

function EndView({ g, marks, ink, art }: CarProps & { art: typeof FRONT }) {
  const w: Warp = warp(g.params)
  const d = (path: string) => mapPath(path, w.z, w.y)
  const outer = w.z(TIRE.outer)
  const inner = outer - (TIRE.width / 70) * g.params.wheelDiameter
  const gc = n(-g.params.rideHeight)
  const outline = marks.has('width') ? RED : ink
  const half = (
    <>
      <path d={d(art.body)} strokeWidth={0.021} stroke={outline} />
      <path d={`M ${n(inner)},${gc} L ${n(inner)},-0.03 Q ${n(inner)},-0.008 ${n(inner + 0.022)},-0.008 L ${n(outer - 0.022)},-0.008 Q ${n(outer)},-0.008 ${n(outer)},-0.03 L ${n(outer)},${gc}`} strokeWidth={0.021} stroke={marks.has('wheels') ? RED : ink} />
      <path d={d(MIRROR)} stroke={ink} />
      {art.rest.map((p) => (
        <path key={p} d={d(p)} stroke={ink} />
      ))}
      {art.cabin.map((p) => (
        <path key={p} d={d(p)} stroke={marks.has('cabin') ? RED : ink} />
      ))}
    </>
  )
  return (
    <g fill="none" strokeWidth={0.013} strokeLinejoin="round" strokeLinecap="round">
      <g>{half}</g>
      <g transform="scale(-1 1)">{half}</g>
    </g>
  )
}

function Views({ g, marks, ink }: CarProps) {
  return (
    <>
      <g transform={`translate(${-g.params.frontOverhang} 0)`}>
        <SideView g={g} marks={marks} ink={ink} />
      </g>
      <g transform={`translate(${FRONT_X} ${LOWER_GROUND})`}>
        <EndView g={g} marks={marks} ink={ink} art={FRONT} />
      </g>
      <g transform={`translate(${REAR_X} ${LOWER_GROUND})`}>
        <EndView g={g} marks={marks} ink={ink} art={REAR} />
      </g>
    </>
  )
}

// ── Grid, measures, hardpoints ───────────────────────────────────────────

/** Fixed: lines sit half a wheel off the axle, so the default front wheel fills one square. */
function Grid() {
  const xs = Array.from({ length: 13 }, (_, i) => (i - 2.5) * U)
  const ys = Array.from({ length: 8 }, (_, i) => (i - 3) * U)
  return (
    <g stroke="#dcdcdc" strokeWidth={0.005}>
      {xs.map((x) => (
        <line key={x} x1={x} x2={x} y1={VIEW.y} y2={VIEW.y + VIEW.h} />
      ))}
      {ys.map((y) => (
        <line key={y} x1={VIEW.x} x2={VIEW.x + VIEW.w} y1={y} y2={y} />
      ))}
    </g>
  )
}

function Label({ x, y, anchor = 'middle', fill = INK, children }: { x: number; y: number; anchor?: 'start' | 'middle' | 'end'; fill?: string; children: ReactNode }) {
  return (
    <text x={x} y={y} fontSize={FONT} textAnchor={anchor} fill={fill} stroke="#ffffff" strokeWidth={0.03} paintOrder="stroke" strokeLinejoin="round">
      {children}
    </text>
  )
}

interface DimProps {
  a: number
  b: number
  at: number
  value: number
  base: number
  unit?: string
  red?: boolean
}

/** "4.2 wheels (+0.2)": the measure, and in blue what changed against the default. */
function Measure({ value, base, unit, red }: Pick<DimProps, 'value' | 'base' | 'unit' | 'red'>) {
  const diff = Math.round((mToUnits(value) - mToUnits(base)) * 100) / 100
  return (
    <>
      <tspan fontWeight={600} fill={red ? RED : INK}>
        {formatUnits(mToUnits(value))}
        {unit}
      </tspan>
      {diff !== 0 && (
        <tspan fill={BLUE}>
          {' '}
          ({diff > 0 ? '+' : '−'}
          {formatUnits(Math.abs(diff))})
        </tspan>
      )}
    </>
  )
}

const TICK = 0.03
function HDim({ a, b, at, ...m }: DimProps) {
  const c = m.red ? RED : '#525252'
  return (
    <g>
      <path d={`M ${n(a)},${n(at)} L ${n(b)},${n(at)} M ${n(a)},${n(at - TICK)} l 0,${2 * TICK} M ${n(b)},${n(at - TICK)} l 0,${2 * TICK}`} stroke={c} strokeWidth={0.007} />
      <Label x={(a + b) / 2} y={at + 0.115}>
        <Measure {...m} />
      </Label>
    </g>
  )
}
function VDim({ a, b, at, ...m }: DimProps) {
  const c = m.red ? RED : '#525252'
  return (
    <g>
      <path d={`M ${n(at)},${n(-a)} L ${n(at)},${n(-b)} M ${n(at - TICK)},${n(-a)} l ${2 * TICK},0 M ${n(at - TICK)},${n(-b)} l ${2 * TICK},0`} stroke={c} strokeWidth={0.007} />
      <Label x={at + 0.05} y={-(a + b) / 2 + 0.025} anchor="start">
        <Measure {...m} />
      </Label>
    </g>
  )
}

function Measures({ g, base, marks }: { g: CoupeGeometry; base: CoupeGeometry; marks: ReadonlySet<Mark> }) {
  const p = g.params
  const d = base.params
  const h = g.hardpoints
  const front = -p.frontOverhang
  const rear = p.wheelbase + p.rearOverhang
  const col = rear + 0.95 * U
  const belt = p.rideHeight + p.bodyHeight
  return (
    <g>
      <HDim a={front} b={0} at={0.13} value={p.frontOverhang} base={d.frontOverhang} />
      <HDim a={0} b={p.wheelbase} at={0.13} value={p.wheelbase} base={d.wheelbase} unit=" wheels" red={marks.has('wheels')} />
      <HDim a={p.wheelbase} b={rear} at={0.13} value={p.rearOverhang} base={d.rearOverhang} />
      <HDim a={front} b={rear} at={0.36} value={h.length} base={base.hardpoints.length} unit=" wheels long" red={marks.has('length')} />
      <VDim a={0} b={p.rideHeight} at={col} value={p.rideHeight} base={d.rideHeight} red={marks.has('sill')} />
      <VDim a={p.rideHeight} b={belt} at={col} value={p.bodyHeight} base={d.bodyHeight} />
      <VDim a={belt} b={h.height} at={col} value={p.cabinHeight} base={d.cabinHeight} red={marks.has('cabin')} />
      <VDim a={0} b={h.height} at={col + 0.95 * U} value={h.height} base={base.hardpoints.height} />
      {[FRONT_X, REAR_X].map((x) => (
        <HDim key={x} a={x - p.width / 2} b={x + p.width / 2} at={LOWER_GROUND + 0.13} value={p.width} base={d.width} unit=" wheels wide" red={marks.has('width')} />
      ))}
      <Label x={0} y={-p.wheelDiameter / 2 + 0.025}>
        <Measure value={p.wheelDiameter} base={d.wheelDiameter} />
      </Label>
    </g>
  )
}

function Hardpoints({ g }: { g: CoupeGeometry }) {
  const h = g.hardpoints
  const points: [string, Point, number, number, 'start' | 'middle' | 'end'][] = [
    ['front bumper', h.frontBumper, -0.05, 0.02, 'end'],
    ['hood front', h.hoodFront, -0.02, -0.06, 'end'],
    ['cowl', h.cowl, -0.02, -0.06, 'end'],
    ['roof start', h.roofStart, -0.03, -0.06, 'end'],
    ['roof end', h.roofEnd, 0.03, -0.06, 'start'],
    ['tail top', h.tailTop, 0.02, -0.06, 'middle'],
    ['rear bumper', h.rearBumper, 0.05, 0.02, 'start'],
  ]
  return (
    <g transform={`translate(${-h.frontAxleX} 0)`}>
      <g stroke={INK} strokeWidth={0.005} strokeDasharray="0.03 0.025">
        <line x1={0} x2={h.length} y1={-h.beltline} y2={-h.beltline} />
        <line x1={0} x2={h.length} y1={-h.groundClearance} y2={-h.groundClearance} />
      </g>
      {points.map(([label, p, dx, dy, anchor]) => (
        <g key={label}>
          <circle cx={p.x} cy={-p.y} r={0.02} fill={INK} stroke="#ffffff" strokeWidth={0.006} />
          <Label x={p.x + dx} y={-p.y + dy} anchor={anchor}>
            {label}
          </Label>
        </g>
      ))}
    </g>
  )
}

export interface Layers {
  grid: boolean
  base: boolean
  hardpoints: boolean
  measures: boolean
}

const NO_MARKS: ReadonlySet<Mark> = new Set()

export function CoupeDrawing({ g, base, marks, show }: { g: CoupeGeometry; base: CoupeGeometry; marks: ReadonlySet<Mark>; show: Layers }) {
  return (
    <svg
      viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}`}
      className="block h-auto w-full"
      role="img"
      aria-label="Coupe technical drawing: side, front and rear views, with the default car in blue behind"
    >
      {show.grid && <Grid />}
      <g stroke={INK} strokeWidth={0.01}>
        <line x1={VIEW.x} x2={VIEW.x + VIEW.w} y1={0} y2={0} />
        <line x1={VIEW.x} x2={VIEW.x + VIEW.w} y1={LOWER_GROUND} y2={LOWER_GROUND} />
      </g>
      {show.base && (
        <g opacity={0.4}>
          <Views g={base} marks={NO_MARKS} ink={BLUE} />
        </g>
      )}
      <Views g={g} marks={marks} ink={INK} />
      {show.measures && <Measures g={g} base={base} marks={marks} />}
      {show.hardpoints && <Hardpoints g={g} />}
    </svg>
  )
}
