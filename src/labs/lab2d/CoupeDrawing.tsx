import { useId, type ReactNode } from 'react'
import { UNIT_M, mToUnits, unitsToM, type Point } from '../../core'
import { isSize, isTop, type AppLimits, type ControlKey } from './appLimits'
import { PLAN_KEYS, type PlanKey } from './car'
import { buildCoupe, warp, type CoupeGeometry, type LineKey, type Mark, type Warp } from './coupe'
import { FRONT, REAR, cornered, detailRadius, roundDetail, roundPath, tireTop, type EndArt } from './endViews'
import { formatUnits } from './format'
import { coupePlan, coupeTopView, tires, type Top, type TopPoint } from './plan'
import { endPath, mapPath, pt, sidePath } from './views'

// Technical drawing of the coupe: side, top, front and rear at one scale, on a wheel
// grid that never moves. The front axle is pinned to the grid, so the car grows
// around it. Real meters; screen y = −y, ground at 0.

const U = UNIT_M
// Side view over top view on the left; front view over rear view on the right.
const VIEW = { x: -3.6 * U, y: -3.1 * U, w: 16 * U, h: 8 * U }
const TOP_Y = 2.65 * U // center line of the top view
const REAR_GROUND = 4 * U // the rear view stands on a grid line; the front view shares the side view's ground
const END_X = 9.8 * U

/** Center line of the front and rear views. They stay put, unless a long car needs their place. */
function endsAt({ wheelbase, rearOverhang, width }: CoupeGeometry['params']): Ends {
  const x = Math.min(VIEW.x + VIEW.w - width / 2 - 0.05 * U, Math.max(END_X, wheelbase + rearOverhang + width / 2 + 1.95 * U))
  return [
    { x, ground: 0, art: FRONT },
    { x, ground: REAR_GROUND, art: REAR },
  ]
}
type Ends = readonly { x: number; ground: number; art: EndArt }[]

const INK = '#171717'
const RED = '#dc2626'
const BLUE = '#2563eb'
const FONT = 0.135 * U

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

function SideView({ g, marks, ink, ghost }: CarProps) {
  const { bold, fine, strokeOpacity } = weights(ghost)
  const clip = useId()
  const w = warp(g.params)
  const h = g.hardpoints
  const { body, r, dx, first, last, at, arc } = sidePath(g)
  const color = (m: Mark) => (marks.has(m) ? RED : ink)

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
  const body = endPath(g, art)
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

const topLine = (pts: TopPoint[]) => `M ${pts.map((p) => `${n(p.x)},${n(-p.z)}`).join(' L ')}`

function TopHalf({ g, marks, ink, ghost }: CarProps) {
  const { bold, fine } = weights(ghost)
  const clip = useId()
  const w = warp(g.params)
  const { body, cabin, roof, windshield, rearWindow } = g.top
  const { tailTop, cowl } = g.hardpoints
  const { front, rear } = g.car.plan ?? coupePlan(g.params)
  const doors = marks.has('doors')
  const glass = doors || marks.has('cabin') || marks.has('cabinWidth') ? RED : ink
  const outline = topLine(body)
  const last = (pts: TopPoint[]) => pts[pts.length - 1]
  const edge = (a: TopPoint[], b: TopPoint[]) => topLine([last(a), last(b)])
  // Same mirror as in the front view: same reach, same place on the door.
  const foot = w.z(MIRROR_FOOT, SHEET_CABIN_Y)
  const mx = w.x(198)
  const mirror: [number, number][] = [[-0.025, -0.01], [-0.025, 0.07], [-0.065, 0.09], [-0.07, 0.25], [-0.01, 0.277], [0.07, 0.245], [0.07, 0.09], [0.025, 0.07], [0.025, -0.01]]
  const corner = last(windshield.base)
  const crease = `M ${n(corner.x)},${n(-corner.z)} C ${n(cowl.x * 0.72)},${n(-corner.z * 0.97)} ${n(cowl.x * 0.4)},${n(-front.z * 0.8)} ${n(cowl.x * 0.12)},${n(-front.z * 0.75)}`
  const lip = `M ${n(tailTop.x)},0 C ${n(tailTop.x)},${n(-rear.z * 0.25)} ${n(tailTop.x - 0.015)},${n(-rear.z * 0.45)} ${n(tailTop.x - 0.06)},${n(-rear.z * 0.62)}`
  return (
    <>
      {ghost && <path d={outline} {...GHOST_FILL} />}
      {!ghost &&
        tires(g.car).map(({ x0, x1, inner, outer }) => (
          <path key={x0} d={`M ${n(x0)},${n(-inner)} L ${n(x1)},${n(-inner)} L ${n(x1)},${n(-outer)} L ${n(x0)},${n(-outer)} Z`} stroke={marks.has('wheels') ? RED : '#8a8a8a'} strokeWidth={0.007} strokeDasharray="0.035 0.025" />
        ))}
      <path data-top="body" d={outline} strokeWidth={bold} stroke={doors || marks.has('width') ? RED : ink} />
      <clipPath id={clip}>
        <path d={`${outline} Z`} />
      </clipPath>
      <g clipPath={`url(#${clip})`} stroke={ink}>
        <path d={crease} />
        <path d={lip} />
      </g>
      <path d={`${topLine(mirror.map(([x, z]) => ({ x: mx + x, z: foot + z })))} Z`} stroke={ink} fill={ghost ? 'none' : '#ffffff'} />
      <path data-top="cabin" d={topLine(cabin)} strokeWidth={bold} stroke={glass} />
      <path data-top="roof" d={topLine(roof)} stroke={glass} />
      <path d={`${edge(windshield.base, windshield.top)} ${edge(rearWindow.base, rearWindow.top)}`} stroke={glass} strokeWidth={fine} />
    </>
  )
}

function TopSides(car: CarProps) {
  const { fine, strokeOpacity } = weights(car.ghost)
  return (
    <g fill="none" strokeWidth={fine} strokeLinejoin="round" strokeLinecap="round" strokeOpacity={strokeOpacity}>
      <TopHalf {...car} />
      <g transform="scale(1 -1)">
        <TopHalf {...car} />
      </g>
    </g>
  )
}

function Views({ ends, ...car }: CarProps & { ends: Ends }) {
  return (
    <>
      <g transform={`translate(${-car.g.params.frontOverhang} 0)`}>
        <SideView {...car} />
      </g>
      <g transform={`translate(${-car.g.params.frontOverhang} ${TOP_Y})`}>
        <TopSides {...car} />
      </g>
      {ends.map(({ x, ground, art }) => (
        <g key={ground} transform={`translate(${x} ${ground})`}>
          <EndView {...car} art={art} />
        </g>
      ))}
    </>
  )
}

// ── Points to click ──────────────────────────────────────────────────────

interface Spot {
  control: ControlKey
  label: string
  /** Screen position. Mirrored views show the same point twice. */
  at: [x: number, y: number][]
}

const ANCHOR_NAME: Record<PlanKey, string> = { front: 'Front anchor', middle: 'Middle anchor', rear: 'Rear anchor' }

/** Every view with its points, each one tied to the slider that moves it. */
function spotsOf(g: CoupeGeometry, ends: Ends): { name: string; box: [x: number, y: number, w: number, h: number]; spots: Spot[] }[] {
  const p = g.params
  const h = g.hardpoints
  const w = warp(p)
  const nose = -p.frontOverhang
  const at = ({ x, y }: Point): [number, number][] => [[nose + x, -y]]
  const plan = g.car.plan ?? coupePlan(p)
  const pad = 0.12
  const half = p.width / 2
  const shoulder = p.rideHeight + p.bodyHeight
  return [
    {
      name: 'Side view',
      box: [nose - pad, -h.height - pad, h.length + 2 * pad, h.height + pad],
      spots: [
        { control: 'nose', label: 'Nose', at: at(g.car.points.frontChin) },
        { control: 'frontOverhang', label: 'Front overhang', at: at(h.frontBumper) },
        { control: 'hood', label: 'Hood', at: at(h.hoodFront) },
        { control: 'windshield', label: 'Windshield', at: at(h.cowl) },
        { control: 'roof', label: 'Roof to tail', at: at(h.roofStart) },
        { control: 'cabinHeight', label: 'Cabin height', at: at(h.roofEnd) },
        { control: 'cut', label: 'Tail cut', at: at(h.tailTop) },
        { control: 'rearOverhang', label: 'Rear overhang', at: at(h.rearBumper) },
        { control: 'tail', label: 'Tail', at: at(g.car.points.rearChin) },
        { control: 'wheelDiameter', label: 'Wheel size', at: [[0, -p.wheelDiameter]] },
        { control: 'wheelbase', label: 'Wheelbase', at: [[p.wheelbase, -p.wheelDiameter / 2]] },
      ],
    },
    {
      name: 'Top view',
      box: [nose - pad, TOP_Y - half - pad, h.length + 2 * pad, p.width + 2 * pad],
      spots: PLAN_KEYS.map((k) => ({ control: `${k}Z` as const, label: ANCHOR_NAME[k], at: [[nose + plan[k].x, TOP_Y - plan[k].z], [nose + plan[k].x, TOP_Y + plan[k].z]] })),
    },
    ...ends.map(({ x, ground, art }) => ({
      name: art === FRONT ? 'Front view' : 'Rear view',
      box: [x - half - pad, ground - h.height - pad, p.width + 2 * pad, h.height + pad] as [number, number, number, number],
      spots: [
        { control: 'width', label: 'Body width', at: [[x - half, ground - w.y(52)], [x + half, ground - w.y(52)]] },
        { control: 'cabinWidth', label: 'Cabin width', at: [[x - p.cabinWidth / 2, ground - shoulder], [x + p.cabinWidth / 2, ground - shoulder]] },
      ] as Spot[],
    })),
  ]
}

/** All three sliders of an anchor belong to its point. */
const spotOf = (k: ControlKey): ControlKey => (isTop(k) ? (k.replace(/(X|Round)$/, 'Z') as ControlKey) : k)

const HIDDEN = 'opacity-0 transition-opacity group-hover/view:opacity-100 group-focus-within/view:opacity-100 [@media(hover:none)]:opacity-100'

/** The points show up when the pointer is over their view; the one in use always shows. */
function Spots({ g, ends, active, onPick }: { g: CoupeGeometry; ends: Ends; active: ControlKey; onPick: (k: ControlKey) => void }) {
  return (
    <g>
      {spotsOf(g, ends).map(({ name, box: [x, y, w, h], spots }) => (
        <g key={name} className="group/view" role="group" aria-label={`${name}: points`}>
          <rect x={x} y={y} width={w} height={h} fill="transparent" />
          {spots.map(({ control, label, at }) => {
            const on = spotOf(active) === control
            return (
              <g
                key={control}
                role="button"
                tabIndex={0}
                aria-label={label}
                aria-pressed={on}
                className={`group/spot cursor-pointer outline-none ${on ? '' : HIDDEN}`}
                onClick={() => onPick(control)}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter' && e.key !== ' ') return
                  e.preventDefault()
                  onPick(control)
                }}
              >
                {at.map(([cx, cy], i) => (
                  <g key={i}>
                    <circle cx={cx} cy={cy} r={0.1} fill="transparent" />
                    <circle cx={cx} cy={cy} r={0.075} fill="none" stroke={BLUE} strokeWidth={0.012} className="opacity-0 group-hover/spot:opacity-100 group-focus-visible/spot:opacity-100" />
                    <circle cx={cx} cy={cy} r={0.042} fill={on ? BLUE : '#ffffff'} stroke={BLUE} strokeWidth={0.014} />
                  </g>
                ))}
                <g className="pointer-events-none opacity-0 group-hover/spot:opacity-100 group-focus-visible/spot:opacity-100">
                  <Label x={at[0][0]} y={at[0][1] - 0.11} fill={BLUE}>
                    {label}
                  </Label>
                </g>
              </g>
            )
          })}
        </g>
      ))}
    </g>
  )
}

// ── Grid, measures, hardpoints ───────────────────────────────────────────

/** Fixed: lines sit half a wheel off the axle, so the default front wheel fills one square. */
function Grid() {
  const xs = Array.from({ length: 16 }, (_, i) => (i - 3.5) * U)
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

function Measures({ g, base, marks, ends }: { g: CoupeGeometry; base: CoupeGeometry; marks: ReadonlySet<Mark>; ends: Ends }) {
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
      <VDim a={0} b={h.height} at={Math.max(front - 1.15 * U, VIEW.x + 1.05 * U)} left value={h.height} base={base.hardpoints.height} />
      {ends.map(({ x, ground }) => (
        <g key={ground}>
          <HDim a={x - p.cabinWidth / 2} b={x + p.cabinWidth / 2} at={ground + 0.13} value={p.cabinWidth} base={d.cabinWidth} unit=" cabin" red={marks.has('cabinWidth')} />
          <HDim a={x - p.width / 2} b={x + p.width / 2} at={ground + 0.36} value={p.width} base={d.width} unit=" wheels wide" red={marks.has('width')} />
        </g>
      ))}
      <Label x={0} y={-p.wheelDiameter / 2 + 0.025}>
        <Measure value={p.wheelDiameter} base={d.wheelDiameter} />
      </Label>
    </g>
  )
}

/** Min and max of the control in use, where they land on the car. */
function LimitGuides({ g, active, limits, top, places }: { g: CoupeGeometry; active: ControlKey; limits: AppLimits; top: Top; places: Ends }) {
  const [lo, hi] = limits[active]
  const p = g.params
  const line = { stroke: BLUE, strokeWidth: 0.012, strokeDasharray: '0.05 0.03', fill: 'none' } as const
  const name = ['min', 'max']

  if (isTop(active))
    return (
      <g transform={`translate(${-p.frontOverhang} ${TOP_Y})`}>
        {[lo, hi].map((v, i) => {
          const d = topLine(coupeTopView({ ...g.car, plan: coupePlan(p, { ...top, [active]: v }) }).body)
          return (
            <g key={name[i]}>
              <path {...line} d={d} />
              <path {...line} d={d} transform="scale(1 -1)" />
            </g>
          )
        })}
      </g>
    )

  if (!isSize(active)) {
    const parts = active === 'corners' ? null : active === 'cut' ? ['roof', 'tail'] : [active as string]
    const w = warp(p)
    return (
      <>
      {active === 'corners' &&
        places.map(({ x, ground, art }) =>
          [lo, hi].map((v, i) => {
            const half = <path {...line} d={mapPath(cornered(art.body, v), w.z, w.y)} />
            return (
              <g key={`${ground}-${name[i]}`} transform={`translate(${x} ${ground})`}>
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
          {places.map(({ x, ground }) => (
            <g key={ground}>
              {upright(ends.map((v) => x + v / 2), ground, above)}
              {upright(ends.map((v) => x - v / 2), ground, above, false)}
            </g>
          ))}
        </g>
      )
  }
}

function Hardpoints({ g }: { g: CoupeGeometry }) {
  const h = g.hardpoints
  const points: [string, Point, number, number, 'start' | 'middle' | 'end'][] = [
    ['front chin', g.car.points.frontChin, -0.08, 0.03, 'end'],
    ['front bumper', h.frontBumper, -0.05, 0.02, 'end'],
    ['hood front', h.hoodFront, -0.02, -0.06, 'end'],
    ['cowl', h.cowl, -0.02, -0.06, 'end'],
    ['roof start', h.roofStart, -0.03, -0.06, 'end'],
    ['roof end', h.roofEnd, 0.03, -0.06, 'start'],
    ['tail top', h.tailTop, 0.02, -0.06, 'middle'],
    ['rear bumper', h.rearBumper, 0.05, 0.02, 'start'],
    ['rear chin', g.car.points.rearChin, 0.08, 0.03, 'start'],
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
  /** Top view controls, to draw their limits. */
  top: Top
  /** A point was clicked: its slider should open. */
  onPick: (k: ControlKey) => void
}

export function CoupeDrawing({ g, base, marks, show, limits, active, top, onPick }: DrawingProps) {
  const ends = endsAt(g.params)
  return (
    <svg
      viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}`}
      className="block h-auto w-full"
      role="group"
      aria-label="Coupe technical drawing: side, top, front and rear views, with the default car in blue behind"
    >
      {show.grid && <Grid />}
      <g stroke={INK} strokeWidth={0.01}>
        <line x1={VIEW.x} x2={VIEW.x + VIEW.w} y1={0} y2={0} />
        <line x1={ends[1].x - g.params.width / 2 - 0.12} x2={ends[1].x + g.params.width / 2 + 0.12} y1={REAR_GROUND} y2={REAR_GROUND} />
      </g>
      {show.base && (
        <Views g={base} ends={ends} marks={NO_MARKS} ink={BLUE} ghost />
      )}
      <Views g={g} ends={ends} marks={marks} ink={INK} />
      {show.measures && (
        <Measures g={g} base={base} marks={marks} ends={ends} />
      )}
      <LimitGuides g={g} active={active} limits={limits} top={top} places={ends} />
      {show.hardpoints && <Hardpoints g={g} />}
      <Spots g={g} ends={ends} active={active} onPick={onPick} />
    </svg>
  )
}
