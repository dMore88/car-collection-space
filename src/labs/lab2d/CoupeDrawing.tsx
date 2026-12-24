import { useId, type ReactNode } from 'react'
import { UNIT_M, mToUnits, unitsToM, type Point } from '../../core'
import { isSize, type AppLimits, type ControlKey } from './appLimits'
import { COUPE_UNITS, buildCoupe, warp, type CoupeGeometry, type LineKey, type Mark, type Warp } from './coupe'
import { FRONT, REAR, cornered, detailRadius, roundDetail, roundPath, tireTop, type EndArt } from './endViews'
import { formatUnits } from './format'

// Technical drawing of the coupe: side, front and rear at one scale, on a wheel
// grid that never moves. The front axle is pinned to the grid, so the car grows
// around it. Real meters; screen y = −y, ground at 0.

const U = UNIT_M
// The default car sits in the middle; the width leaves room for the longest one.
const CENTER = ((COUPE_UNITS.wheelbase + COUPE_UNITS.rearOverhang - COUPE_UNITS.frontOverhang) / 2) * U
const VIEW = { x: CENTER - 7.05 * U, y: -3.1 * U, w: 14.1 * U, h: 7.9 * U }
const LOWER_GROUND = 4 * U // the front and rear views stand on a grid line too
const FRONT_X = CENTER - 2.5 * U
const REAR_X = CENTER + 2.5 * U

const INK = '#171717'
const RED = '#dc2626'
const BLUE = '#2563eb'
const FONT = 0.115 * U

const n = (v: number) => v.toFixed(4)

// ── Details, in sheet centimeters (see coupe.ts) ─────────────────────────

const SIDE = {
  door: 'M 171,98 C 165.6,80 164.6,56 167,34 Q 168,25 176,25 L 269,25 Q 280,25 286,34 L 298,54 Q 301,60 299.6,67 C 297,80 291,91 283,99.8',
  rest: [
    'M 10.6,64 L 44,77.6 L 37,69 L 18,61.4 Z',
    'M 0,38 L 24,42 L 17,27.6 L 0,25.4 Z',
    'M 474,90 L 417,93 L 428,84.4 L 476,78 Z',
    'M 411.6,52 L 480,52',
    'M 263,86.6 L 280,87.2 L 280,83 L 263,82.4 Z',
    'M 191,99 L 189,107 L 194,110.6 L 206,109 L 207,101.4 L 201,99.2 Z',
  ],
}

const MIRROR_FOOT = 63.5 // where the mirror leaves the cabin
const MIRROR = 'M 63.5,100.6 L 72,103 L 74,109.6 L 90,109.6 L 93.6,105 L 90,100.6 L 74,100 Z'
const SHEET_CABIN_Y = 100
const TIRE = { outer: 90, width: 26 }

const mapPath = (d: string, fx: (x: number, y: number) => number, fy: (y: number) => number) =>
  d.replace(/(-?[\d.]+),(-?[\d.]+)/g, (_, x: string, y: string) => `${n(fx(Number(x), Number(y)))},${n(-fy(Number(y)))}`)

// ── Views ────────────────────────────────────────────────────────────────

interface CarProps {
  g: CoupeGeometry
  marks: ReadonlySet<Mark>
  ink: string
  /** The default car: filled, with heavier lines, so it reads behind the edited one. */
  ghost?: boolean
}

const GHOST_FILL = { fill: BLUE, fillOpacity: 0.25, stroke: 'none' } as const
const weights = (ghost?: boolean) => (ghost ? { bold: 0.032, fine: 0.02, strokeOpacity: 0.3 } : { bold: 0.021, fine: 0.013, strokeOpacity: 1 })

const pt = (p: Point) => `${n(p.x)},${n(-p.y)}`

function SideView({ g, marks, ink, ghost }: CarProps) {
  const { bold, fine, strokeOpacity } = weights(ghost)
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
  const { corners } = g.lines
  const window = roundPath(g.window.map((p) => [p.x, -p.y] as const), true, detailRadius(corners) / 100)

  const [sill, pillar] = [w.x(283), w.y(99.8)]

  return (
    <g fill="none" strokeLinejoin="round" strokeLinecap="round" strokeOpacity={strokeOpacity}>
      {ghost && (
        <g {...GHOST_FILL}>
          <path d={body} />
          <circle cx={h.frontAxleX} cy={-r} r={r} />
          <circle cx={h.rearAxleX} cy={-r} r={r} />
        </g>
      )}
      <clipPath id={clip}>
        <path d={body} />
      </clipPath>
      <g strokeWidth={fine} clipPath={`url(#${clip})`}>
        <path d={mapPath(SIDE.door, w.x, w.y)} stroke={ink} />
        {SIDE.rest.map((d) => (
          <path key={d} d={mapPath(roundDetail(d, corners), w.x, w.y)} stroke={ink} />
        ))}
        <path d={`${window} M ${pt(g.pillarTop)} L ${pt({ x: sill, y: pillar })}`} stroke={color('cabin')} />
      </g>
      <g strokeWidth={bold}>
        <path stroke={color('sill')} d={`M ${pt(first)} L ${pt(at(h.frontAxleX - dx))} M ${pt(at(h.frontAxleX + dx))} L ${pt(at(h.rearAxleX - dx))} M ${pt(at(h.rearAxleX + dx))} L ${pt(last)}`} />
        {[h.frontAxleX, h.rearAxleX].map((x, i) => (
          <g key={i}>
            <path stroke={color('arches')} d={`M ${pt(at(x + dx))} ${arc(x)}`} />
            <circle cx={x} cy={-r} r={r - 0.008} stroke={color('wheels')} />
            <circle cx={x} cy={-r} r={r * 0.7} stroke={color('wheels')} strokeWidth={fine} />
          </g>
        ))}
        {g.parts.map(({ part, segments }) => (
          <path key={part} data-part={part} stroke={color(part)} d={`M ${pt(segments[0].p0)} ${segments.map((b) => `C ${pt(b.c1)} ${pt(b.c2)} ${pt(b.p1)}`).join(' ')}`} />
        ))}
      </g>
    </g>
  )
}

function EndView({ g, marks, ink, ghost, art }: CarProps & { art: EndArt }) {
  const clip = useId()
  const { corners } = g.lines
  const { bold, fine, strokeOpacity } = weights(ghost)
  const w: Warp = warp(g.params)
  const d = (path: string) => mapPath(path, w.z, w.y)
  // Mirrors keep their size and move with the cabin.
  const foot = w.z(MIRROR_FOOT, SHEET_CABIN_Y)
  const mirror = mapPath(roundDetail(MIRROR, corners), (z) => foot + (z - MIRROR_FOOT) * 0.0092, w.y)
  const outer = w.z(TIRE.outer, 0)
  const inner = outer - (TIRE.width / 70) * g.params.wheelDiameter
  const gc = n(-g.params.rideHeight)
  const top = n(-w.y(tireTop(corners)))
  const body = d(cornered(art.body, corners))
  const outline = marks.has('width') ? RED : ink
  const tire = `M ${n(inner)},${gc} L ${n(inner)},-0.03 Q ${n(inner)},-0.008 ${n(inner + 0.022)},-0.008 L ${n(outer - 0.022)},-0.008 Q ${n(outer)},-0.008 ${n(outer)},-0.03 L ${n(outer)},${top}`
  const half = (
    <>
      {ghost && <path d={`${body} Z ${tire} L ${n(outer)},${gc} Z`} {...GHOST_FILL} />}
      <path d={tire} strokeWidth={bold} stroke={marks.has('wheels') ? RED : ink} />
      <path d={mirror} stroke={ink} />
      <clipPath id={clip}>
        <path d={`${body} Z`} />
      </clipPath>
      <g clipPath={`url(#${clip})`}>
        {art.rest.map((p) => (
          <path key={p} d={d(roundDetail(p, corners))} stroke={ink} />
        ))}
        <path d={d(cornered(art.glass, corners))} stroke={marks.has('cabin') || marks.has('cabinWidth') ? RED : ink} />
      </g>
      <path d={body} strokeWidth={bold} stroke={outline} />
    </>
  )
  return (
    <g fill="none" strokeWidth={fine} strokeLinejoin="round" strokeLinecap="round" strokeOpacity={strokeOpacity}>
      <g>{half}</g>
      <g transform="scale(-1 1)">{half}</g>
    </g>
  )
}

function Views(car: CarProps) {
  return (
    <>
      <g transform={`translate(${-car.g.params.frontOverhang} 0)`}>
        <SideView {...car} />
      </g>
      <g transform={`translate(${FRONT_X} ${LOWER_GROUND})`}>
        <EndView {...car} art={FRONT} />
      </g>
      <g transform={`translate(${REAR_X} ${LOWER_GROUND})`}>
        <EndView {...car} art={REAR} />
      </g>
    </>
  )
}

// ── Grid, measures, hardpoints ───────────────────────────────────────────

/** Fixed: lines sit half a wheel off the axle, so the default front wheel fills one square. */
function Grid() {
  const xs = Array.from({ length: 15 }, (_, i) => (i - 5.5) * U)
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
  /** Upright measures only: put the text on the left. */
  left?: boolean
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
function VDim({ a, b, at, left, ...m }: DimProps) {
  const c = m.red ? RED : '#525252'
  return (
    <g>
      <path d={`M ${n(at)},${n(-a)} L ${n(at)},${n(-b)} M ${n(at - TICK)},${n(-a)} l ${2 * TICK},0 M ${n(at - TICK)},${n(-b)} l ${2 * TICK},0`} stroke={c} strokeWidth={0.007} />
      <Label x={at + (left ? -0.05 : 0.05)} y={-(a + b) / 2 + 0.025} anchor={left ? 'end' : 'start'}>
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
      <VDim a={0} b={h.height} at={front - 1.15 * U} left value={h.height} base={base.hardpoints.height} />
      {[FRONT_X, REAR_X].map((x) => (
        <g key={x}>
          <HDim a={x - p.cabinWidth / 2} b={x + p.cabinWidth / 2} at={LOWER_GROUND + 0.13} value={p.cabinWidth} base={d.cabinWidth} unit=" cabin" red={marks.has('cabinWidth')} />
          <HDim a={x - p.width / 2} b={x + p.width / 2} at={LOWER_GROUND + 0.36} value={p.width} base={d.width} unit=" wheels wide" red={marks.has('width')} />
        </g>
      ))}
      <Label x={0} y={-p.wheelDiameter / 2 + 0.025}>
        <Measure value={p.wheelDiameter} base={d.wheelDiameter} />
      </Label>
    </g>
  )
}

/** Min and max of the control in use, where they land on the car. */
function LimitGuides({ g, active, limits }: { g: CoupeGeometry; active: ControlKey; limits: AppLimits }) {
  const [lo, hi] = limits[active]
  const p = g.params
  const line = { stroke: BLUE, strokeWidth: 0.012, strokeDasharray: '0.05 0.03', fill: 'none' } as const
  const name = ['min', 'max']

  if (!isSize(active)) {
    const parts = active === 'corners' ? null : active === 'cut' ? ['roof', 'tail'] : [active as string]
    const w = warp(p)
    const ends = [
      { x: FRONT_X, art: FRONT },
      { x: REAR_X, art: REAR },
    ]
    return (
      <>
      {active === 'corners' &&
        ends.map(({ x, art }) =>
          [lo, hi].map((v, i) => {
            const half = <path {...line} d={mapPath(cornered(art.body, v), w.z, w.y)} />
            return (
              <g key={`${x}-${name[i]}`} transform={`translate(${x} ${LOWER_GROUND})`}>
                {half}
                <g transform="scale(-1 1)">{half}</g>
              </g>
            )
          }),
        )}
      <g transform={`translate(${-p.frontOverhang} 0)`}>
        {[lo, hi].map((v, i) => {
          const segments = buildCoupe(p, { ...g.lines, [active as LineKey]: v }).parts.filter((x) => !parts || parts.includes(x.part)).flatMap((x) => x.segments)
          return <path key={name[i]} {...line} d={`M ${pt(segments[0].p0)} ${segments.map((b) => `C ${pt(b.c1)} ${pt(b.c2)} ${pt(b.p1)}`).join(' ')}`} />
        })}
      </g>
      </>
    )
  }

  const ends = [unitsToM(lo), unitsToM(hi)]
  const text = [lo, hi].map((v, i) => `${name[i]} ${formatUnits(v)}`)
  // Upright guides: labels on two rows, so close limits stay readable.
  const upright = (xs: number[], ground: number, top: number, labelled = true) =>
    xs.map((x, i) => (
      <g key={`${x}-${i}`}>
        <path {...line} d={`M ${n(x)},${n(ground)} L ${n(x)},${n(ground - top - i * 0.1)}`} />
        {labelled && (
          <Label x={x} y={ground - top - i * 0.1 - 0.03} fill={BLUE}>
            {text[i]}
          </Label>
        )}
      </g>
    ))
  // Level guides: min label under its line, max label above.
  const level = (ys: number[]) =>
    ys.map((y, i) => (
      <g key={name[i]}>
        <path {...line} d={`M ${n(VIEW.x + 0.08)},${n(-y)} L ${n(p.wheelbase + p.rearOverhang + 0.95 * U)},${n(-y)}`} />
        <Label x={VIEW.x + 0.08} y={-y + (i === 0 ? 0.085 : -0.03)} anchor="start" fill={BLUE}>
          {text[i]}
        </Label>
      </g>
    ))
  const above = g.hardpoints.height + 0.16

  switch (active) {
    case 'frontOverhang':
      return <g>{upright(ends.map((v) => -v), 0, above)}</g>
    case 'wheelbase':
      return <g>{upright(ends, 0, above)}</g>
    case 'rearOverhang':
      return <g>{upright(ends.map((v) => p.wheelbase + v), 0, above)}</g>
    case 'rideHeight':
      return <g>{level(ends)}</g>
    case 'bodyHeight':
      return <g>{level(ends.map((v) => p.rideHeight + v))}</g>
    case 'cabinHeight':
      return <g>{level(ends.map((v) => p.rideHeight + p.bodyHeight + v))}</g>
    case 'wheelDiameter':
      return (
        <g>
          {level(ends)}
          {ends.flatMap((v) => [0, p.wheelbase].map((x) => <circle key={`${v}-${x}`} cx={x} cy={-v / 2} r={v / 2} {...line} />))}
        </g>
      )
    case 'width':
    case 'cabinWidth':
      return (
        <g>
          {[FRONT_X, REAR_X].map((x) => (
            <g key={x}>
              {upright(ends.map((v) => x + v / 2), LOWER_GROUND, above)}
              {upright(ends.map((v) => x - v / 2), LOWER_GROUND, above, false)}
            </g>
          ))}
        </g>
      )
  }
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

interface DrawingProps {
  g: CoupeGeometry
  base: CoupeGeometry
  marks: ReadonlySet<Mark>
  show: Layers
  limits: AppLimits
  /** The control in use: only its limits are drawn. */
  active: ControlKey
}

export function CoupeDrawing({ g, base, marks, show, limits, active }: DrawingProps) {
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
        <Views g={base} marks={NO_MARKS} ink={BLUE} ghost />
      )}
      <Views g={g} marks={marks} ink={INK} />
      {show.measures && (
        <Measures g={g} base={base} marks={marks} />
      )}
      <LimitGuides g={g} active={active} limits={limits} />
      {show.hardpoints && <Hardpoints g={g} />}
    </svg>
  )
}
