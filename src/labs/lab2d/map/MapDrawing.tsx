import { useMemo, type ReactNode } from 'react'
import { formatUnits } from '../format'
import type { Mark } from '../coupe'
import { roundPath } from '../endViews'
import { CONTROLS, type Control, type Slider } from './controls'
import { WHEEL_PX, trace, type CarMap, type View, type XYZ } from './map'
import type { Sizes } from './shape'
import { VIEWS, see, type DrawnMap, type XY } from './views'

// Technical drawing of a car map: side, top, front and rear at one scale, on a wheel grid
// that never moves. The front axle is pinned to the grid, so the car grows around it.
// Pixels of the map; screen y = −y, ground at 0.

const U = WHEEL_PX
const VIEW = { x: -374, y: -310, w: 1600, h: 840 }
const SHEET = { x: -4000, y: -4000, w: 9000, h: 9000 }
const TOP_Y = 265 // center line of the top view
const REAR_GROUND = TOP_Y + U
const END_X = 980

const INK = '#171717'
const RED = '#dc2626'
const BLUE = '#2563eb'

const n = (v: number) => v.toFixed(2)
const path = (points: readonly XY[]) => `M ${points.map(([a, b]) => `${n(a)},${n(-b)}`).join(' L ')}`

interface CarProps {
  car: DrawnMap
  marks: ReadonlySet<Mark>
  ink: string
  /** The default car: filled, so it reads behind the edited one. */
  ghost?: boolean
  /** Draw the body lines too. */
  lines?: boolean
}
const GHOST_FILL = { fill: BLUE, fillOpacity: 0.25, stroke: 'none' } as const
const weights = (ghost?: boolean) => (ghost ? { bold: 5, fine: 3.2, strokeOpacity: 0.3 } : { bold: 3.3, fine: 2.1, strokeOpacity: 1 })

/** What a broken rule turns red, line by line. */
const MARK_OF: Record<string, Mark[]> = {
  archFront: ['arches'], archRear: ['arches'], sill: ['sill'], sillFront: ['sill'], sillRear: ['sill'],
  windowLine: ['cabin'], windowBack: ['cabin'], windowPillar: ['cabin'], belt: ['cabinWidth', 'doors'], beltRear: ['cabinWidth', 'doors'],
  windshieldEdge: ['cabin'], roofEdge: ['cabin'], rearWindowEdge: ['cabin'],
}
/** The side outline, by the part of the car a rule can mark. */
const OUTLINE: [Mark, string, string][] = [['nose', 'frontChin', 'hoodFront'], ['hood', 'hoodFront', 'cowl'], ['windshield', 'cowl', 'roofStart'], ['roof', 'roofStart', 'tailTop'], ['tail', 'tailTop', 'rearChin']]
const BOLD: Partial<Record<View, string[]>> = { side: ['sillFront', 'sill', 'sillRear', 'archFront', 'archRear'], top: ['belt', 'beltRear'] }
const BODY_LINES = ['shoulder', 'bodyEdge', 'bodyEdgeRear', 'lowerBody', 'lowerBodyRear']

function BodyLines({ map, view, red }: { map: CarMap; view: View; red: boolean }) {
  const middle = (map.wheels.front.x + map.wheels.rear.x) / 2
  const seen = (l: XYZ[]) => (view === 'front' ? l.filter((p) => p[0] < middle) : view === 'rear' ? l.filter((p) => p[0] > middle) : l)
  return (
    <g strokeWidth={1.1} strokeOpacity={0.55} stroke={red ? RED : BLUE}>
      {BODY_LINES.map((name) => {
        const line = seen(trace(map, name))
        return line.length > 1 && <path key={name} data-line={name} d={path(line.map((p) => see(view, p)))} />
      })}
    </g>
  )
}

function Lines({ car: { map, views }, marks, ink, ghost, lines, view }: CarProps & { view: View }) {
  const { bold, fine } = weights(ghost)
  const red = (name: string) => MARK_OF[name]?.some((m) => marks.has(m))
  return (
    <>
      {views[view].lines.map(({ name, points }) => (
        <path key={name} data-line={name} d={path(points)} strokeWidth={BOLD[view]?.includes(name) ? bold : fine} stroke={red(name) ? RED : ink} />
      ))}
      {views[view].openings.map(({ name, points, open }) => (
        <path key={name} data-detail={name} d={roundPath(points.map(([a, b]) => [a, -b] as const), !open, map.openings[name].round ?? 0)} />
      ))}
      {!ghost && lines && <BodyLines map={map} view={view} red={marks.has('body')} />}
    </>
  )
}

/** The outline around some points. */
function around(points: XY[]): XY[] {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const half = (list: XY[]) => {
    const out: XY[] = []
    for (const p of list) {
      while (out.length > 1) {
        const [a, b] = [out[out.length - 2], out[out.length - 1]]
        if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break
        out.pop()
      }
      out.push(p)
    }
    return out.slice(0, -1)
  }
  return [...half(sorted), ...half(sorted.reverse())]
}
function Mirror({ map: { mirror }, view, ghost }: { map: CarMap; view: View; ghost?: boolean }) {
  const flat = (l: readonly XYZ[]) => l.map((p) => see(view, p))
  if (view === 'side') return <path d={`${path(flat(mirror.far))} Z`} />
  const near = flat(mirror.near)
  const middle: XY = [near.reduce((s, p) => s + p[0], 0) / near.length, near.reduce((s, p) => s + p[1], 0) / near.length]
  return (
    <>
      <path d={path([see(view, mirror.foot), middle])} />
      <path d={`${path(around([...near, ...flat(mirror.far)]))} Z`} fill={ghost ? 'none' : '#ffffff'} />
    </>
  )
}

function SideView(props: CarProps) {
  const { car: { map, views }, marks, ink, ghost } = props
  const { bold, fine, strokeOpacity } = weights(ghost)
  const wheels = Object.values(map.wheels)
  const part = (from: string, to: string) => path(trace(map, 'center', from, to).map((p) => see('side', p)))
  return (
    <g fill="none" stroke={ink} strokeWidth={fine} strokeLinejoin="round" strokeLinecap="round" strokeOpacity={strokeOpacity}>
      {ghost && (
        <g {...GHOST_FILL}>
          <path d={`${path(views.side.outline)} Z`} />
          {wheels.map((w) => <circle key={w.x} cx={w.x} cy={-w.y} r={w.radius} />)}
        </g>
      )}
      <Lines {...props} view="side" />
      <Mirror map={map} view="side" />
      <g strokeWidth={bold}>
        {OUTLINE.map(([mark, from, to]) => <path key={mark} data-part={mark} d={part(from, to)} stroke={marks.has(mark) ? RED : ink} />)}
        {wheels.map((w) => (
          <g key={w.x} stroke={marks.has('wheels') ? RED : ink}>
            <circle cx={w.x} cy={-w.y} r={w.radius - 1.3} />
            <circle cx={w.x} cy={-w.y} r={w.radius * 0.7} strokeWidth={fine} />
          </g>
        ))}
      </g>
    </g>
  )
}

/** Half a car and its mirror, for the views where both sides show. */
function Both({ across, children }: { across: 'x' | 'y'; children: ReactNode }) {
  return (
    <>
      <g>{children}</g>
      <g transform={across === 'x' ? 'scale(-1 1)' : 'scale(1 -1)'}>{children}</g>
    </>
  )
}

function EndView({ face, ...props }: CarProps & { face: 'front' | 'rear' }) {
  const { car: { map, views }, marks, ink, ghost } = props
  const { bold, fine, strokeOpacity } = weights(ghost)
  const { inner, outer } = map.wheels[face]
  const ride = map.points.sillMiddle[1]
  const outline = path(views[face].outline)
  const tire = `M ${n(inner)},${n(-ride)} V -5 Q ${n(inner)},-1.3 ${n(inner + 3.5)},-1.3 H ${n(outer - 3.5)} Q ${n(outer)},-1.3 ${n(outer)},-5 V ${n(-ride)}`
  return (
    <g fill="none" stroke={ink} strokeWidth={fine} strokeLinejoin="round" strokeLinecap="round" strokeOpacity={strokeOpacity}>
      <Both across="x">
        {ghost && <path d={`${outline} Z ${tire} Z`} {...GHOST_FILL} />}
        <path d={tire} strokeWidth={bold} stroke={marks.has('wheels') ? RED : ink} />
        <Lines {...props} view={face} />
        <path d={outline} strokeWidth={bold} stroke={marks.has('width') ? RED : ink} />
        <Mirror map={map} view={face} ghost={ghost} />
      </Both>
    </g>
  )
}

function TopView(props: CarProps) {
  const { car: { map, views }, marks, ink, ghost } = props
  const { bold, fine, strokeOpacity } = weights(ghost)
  const outline = path(views.top.outline)
  return (
    <g fill="none" stroke={ink} strokeWidth={fine} strokeLinejoin="round" strokeLinecap="round" strokeOpacity={strokeOpacity}>
      <Both across="y">
        {ghost && <path d={outline} {...GHOST_FILL} />}
        {!ghost && Object.values(map.wheels).map((w) => <rect key={w.x} x={w.x - w.radius} y={-w.outer} width={2 * w.radius} height={w.outer - w.inner} stroke={marks.has('wheels') ? RED : '#8a8a8a'} strokeWidth={1.1} strokeDasharray="5.5 4" />)}
        <path data-top="body" d={outline} strokeWidth={bold} stroke={marks.has('doors') || marks.has('width') ? RED : ink} />
        <Lines {...props} view="top" />
        <Mirror map={map} view="top" ghost={ghost} />
      </Both>
    </g>
  )
}

type Ends = readonly { x: number; ground: number; face: 'front' | 'rear' }[]
/** Center line of the front and rear views. They stay put, unless a long car needs their place. */
function endsAt({ wheelbase, rearOverhang, width }: Sizes): Ends {
  const half = (width * U) / 2
  const x = Math.min(VIEW.x + VIEW.w - half - 5, Math.max(END_X, (wheelbase + rearOverhang) * U + half + 195))
  return [{ x, ground: 0, face: 'front' }, { x, ground: REAR_GROUND, face: 'rear' }]
}

function Views({ ends, ...props }: CarProps & { ends: Ends }) {
  const left = -props.car.map.wheels.front.x
  return (
    <>
      <g transform={`translate(${left} 0)`}><SideView {...props} /></g>
      <g transform={`translate(${left} ${TOP_Y})`}><TopView {...props} /></g>
      {ends.map(({ x, ground, face }) => <g key={face} transform={`translate(${x} ${ground})`}><EndView {...props} face={face} /></g>)}
    </>
  )
}

// ── Points to click ──────────────────────────────────────────────────────

/** An arrow key's slider, and whether right or up makes it grow. */
type Arrow = [id: string, sign: 1 | -1]
interface Spot {
  control: Control
  at: XY
  mirror?: XY
  right?: Arrow
  up?: Arrow
}
/** From above, neighbors that nearly touch go on opposite sides of the car. */
const NEAR_SIDE = ['windshieldFoot', 'windshieldTop', 'rearWindowTop', 'rearWindowFoot', 'lowFrontCorner', 'lowMiddle', 'lowRearCorner', 'windowTip', 'tailLipCorner']
/** Sizes show only where they can be seen. */
const ONLY: Record<string, View[]> = { wheelbase: ['side'], wheelDiameter: ['side'], cabinWidth: ['top', 'front', 'rear'], width: ['top', 'front', 'rear'], bodyHeight: ['side'], rideHeight: ['side', 'front', 'rear'], pillar: ['side'] }

function spotOf(map: CarMap, control: Control, view: View): Spot | null {
  const place = map.places[control.at]
  const p = place && 'at' in place ? place.at : map.points[control.at]
  if (ONLY[control.key] && !ONLY[control.key].includes(view)) return null
  const middle = (map.wheels.front.x + map.wheels.rear.x) / 2
  if (!ONLY[control.key] && ((view === 'front' && p[0] > middle) || (view === 'rear' && p[0] < middle))) return null
  const beside = p[2] > 0
  const find = (move: Slider['move']) => control.sliders.find((s) => s.move === move)
  const arrow = (s: Slider | undefined, sign: 1 | -1 = 1): Arrow | undefined => s && [s.id, sign]
  const own = find('size')
  const [along, out, up] = [find('along'), find('out'), find('up') ?? find('bend')]
  let [right, rise]: [Arrow?, Arrow?] = []
  if (own) {
    if (own.id === 'wheelbase') right = [own.id, 1]
    else if (own.id !== 'width' && own.id !== 'cabinWidth') rise = [own.id, own.id === 'pillar.size' ? -1 : 1]
    else if (view === 'top') rise = [own.id, 1]
    else right = [own.id, 1]
  } else {
    // The front axle never moves on the page, so a longer front goes to the left.
    const length = along ?? (beside ? undefined : out)
    if (view === 'side' || view === 'top') right = arrow(length, length?.id === 'frontOverhang' ? -1 : 1)
    else if (beside) right = arrow(out)
    if (view !== 'top') rise = arrow(up)
    else if (beside) rise = arrow(out, NEAR_SIDE.includes(control.key) ? -1 : 1)
  }
  const [a, b] = see(view, p)
  if (view === 'top') {
    const side = NEAR_SIDE.includes(control.key) ? -1 : 1
    return { control, at: [a, side * b], mirror: beside ? [a, -side * b] : undefined, right, up: rise }
  }
  return { control, at: [a, b], mirror: beside && view !== 'side' ? [-a, b] : undefined, right, up: rise }
}

const HIDDEN = 'opacity-0 transition-opacity group-hover/view:opacity-100 group-focus-within/view:opacity-100 [@media(hover:none)]:opacity-100'
const VIEW_NAME: Record<View, string> = { side: 'Side view', top: 'Top view', front: 'Front view', rear: 'Rear view' }

/** The points show up when the pointer is over their view; the one in use always shows. */
function Spots({ car: { map, sizes }, ends, active, onPick, onNudge }: { car: DrawnMap; ends: Ends; active: string | null; onPick: DrawingProps['onPick']; onNudge: DrawingProps['onNudge'] }) {
  const left = -map.wheels.front.x
  const long = map.points.rearBumper[0]
  const high = map.points.roofTop[1]
  const half = (sizes.width * U) / 2
  const pad = 19
  const places: Record<View, { x: number; y: number; box: [number, number, number, number] }> = {
    side: { x: left, y: 0, box: [-pad, -high - pad, long + 2 * pad, high + pad] },
    top: { x: left, y: TOP_Y, box: [-pad, -half - pad, long + 2 * pad, 2 * half + 2 * pad] },
    front: { x: ends[0].x, y: ends[0].ground, box: [-half - pad, -high - pad, 2 * half + 2 * pad, high + pad] },
    rear: { x: ends[1].x, y: ends[1].ground, box: [-half - pad, -high - pad, 2 * half + 2 * pad, high + pad] },
  }
  return (
    <>
      {VIEWS.map((view) => {
        const { x, y, box } = places[view]
        return (
          <g key={view} className="group/view" role="group" aria-label={`${VIEW_NAME[view]}: points`} transform={`translate(${x} ${y})`}>
            <rect x={box[0]} y={box[1]} width={box[2]} height={box[3]} fill="transparent" />
            {Object.values(CONTROLS).flatMap((c) => spotOf(map, c, view) ?? []).map(({ control: { key, name }, at: [a, b], mirror, right, up }) => {
              const on = key === active
              const arrows: Record<string, [Arrow | undefined, 1 | -1]> = { ArrowRight: [right, 1], ArrowLeft: [right, -1], ArrowUp: [up, 1], ArrowDown: [up, -1] }
              return (
                <g
                  key={key}
                  role="button"
                  tabIndex={0}
                  aria-label={name}
                  aria-pressed={on}
                  className={`group/spot cursor-pointer outline-none ${on ? '' : HIDDEN}`}
                  onClick={(e) => {
                    e.currentTarget.focus({ preventScroll: true }) // so the arrow keys work right away
                    onPick(key)
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      onPick(key)
                      return
                    }
                    if (!(e.key in arrows)) return
                    e.preventDefault()
                    const [arrow, way] = arrows[e.key]
                    if (!arrow) return
                    onPick(key, arrow[0])
                    onNudge(arrow[0], (arrow[1] * way) as 1 | -1)
                  }}
                >
                  {mirror && <circle cx={mirror[0]} cy={-mirror[1]} r={4} fill="#ffffff" stroke={BLUE} strokeWidth={1.6} strokeOpacity={0.6} />}
                  <circle cx={a} cy={-b} r={9} fill="transparent" />
                  <circle cx={a} cy={-b} r={9.5} fill="none" stroke={BLUE} strokeWidth={1.9} className="opacity-0 group-hover/spot:opacity-100 group-focus-visible/spot:opacity-100" />
                  <circle cx={a} cy={-b} r={5} fill={on ? BLUE : '#ffffff'} stroke={BLUE} strokeWidth={2.2} />
                  <g className="pointer-events-none opacity-0 group-hover/spot:opacity-100 group-focus-visible/spot:opacity-100">
                    <Label x={a} y={-b - 16} fill={BLUE}>{name}</Label>
                  </g>
                </g>
              )
            })}
          </g>
        )
      })}
    </>
  )
}

// ── Grid, measures, hardpoints ───────────────────────────────────────────

/** Fixed: lines sit half a wheel off the axle, so the default front wheel fills one square. */
function Grid() {
  const at = Array.from({ length: 90 }, (_, i) => i * U)
  return (
    <g stroke="#dcdcdc" strokeWidth={0.8}>
      {at.map((v) => <line key={`x${v}`} x1={v - 3950} x2={v - 3950} y1={SHEET.y} y2={SHEET.y + SHEET.h} />)}
      {at.map((v) => <line key={`y${v}`} x1={SHEET.x} x2={SHEET.x + SHEET.w} y1={v - 3900} y2={v - 3900} />)}
    </g>
  )
}

function Label({ x, y, anchor = 'middle', fill = INK, children }: { x: number; y: number; anchor?: 'start' | 'middle' | 'end'; fill?: string; children: ReactNode }) {
  return (
    <text x={x} y={y} fontSize={13.5} textAnchor={anchor} fill={fill} stroke="#ffffff" strokeWidth={4.8} paintOrder="stroke" strokeLinejoin="round">
      {children}
    </text>
  )
}

interface DimProps {
  a: number
  b: number
  at: number
  /** Wheels. */
  value: number
  base: number
  unit?: string
  red?: boolean
  /** Upright measures only: put the text on the left. */
  left?: boolean
}
/** "4.2 wheels (+0.2)": the measure, and in blue what changed against the default. */
function Measure({ value, base, unit, red }: Pick<DimProps, 'value' | 'base' | 'unit' | 'red'>) {
  const diff = Math.round((value - base) * 100) / 100
  return (
    <>
      <tspan fontWeight={600} fill={red ? RED : INK}>{formatUnits(value)}{unit}</tspan>
      {diff !== 0 && <tspan fill={BLUE}> ({diff > 0 ? '+' : '−'}{formatUnits(Math.abs(diff))})</tspan>}
    </>
  )
}
const TICK = 4.8
function Dim({ a, b, at, left, upright, ...m }: DimProps & { upright?: boolean }) {
  const line = upright
    ? `M ${n(at)},${n(-a)} V ${n(-b)} M ${n(at - TICK)},${n(-a)} h ${2 * TICK} M ${n(at - TICK)},${n(-b)} h ${2 * TICK}`
    : `M ${n(a)},${n(at)} H ${n(b)} M ${n(a)},${n(at - TICK)} v ${2 * TICK} M ${n(b)},${n(at - TICK)} v ${2 * TICK}`
  return (
    <g>
      <path d={line} stroke={m.red ? RED : '#525252'} strokeWidth={1.1} />
      {upright ? <Label x={at + (left ? -8 : 8)} y={-(a + b) / 2 + 4} anchor={left ? 'end' : 'start'}><Measure {...m} /></Label> : <Label x={(a + b) / 2} y={at + 18}><Measure {...m} /></Label>}
    </g>
  )
}

function Measures({ sizes: s, base: d, marks, ends }: { sizes: Sizes; base: Sizes; marks: ReadonlySet<Mark>; ends: Ends }) {
  const px = Object.fromEntries(Object.entries(s).map(([k, v]) => [k, v * U])) as Sizes
  const sum = (o: Sizes, ...keys: (keyof Sizes)[]) => keys.reduce((t, k) => t + o[k], 0)
  const [front, rear] = [-px.frontOverhang, px.wheelbase + px.rearOverhang]
  const [belt, top] = [sum(px, 'rideHeight', 'bodyHeight'), sum(px, 'rideHeight', 'bodyHeight', 'cabinHeight')]
  const height = ['rideHeight', 'bodyHeight', 'cabinHeight'] as const
  const length = ['frontOverhang', 'wheelbase', 'rearOverhang'] as const
  return (
    <g>
      <Dim a={front} b={0} at={21} value={s.frontOverhang} base={d.frontOverhang} />
      <Dim a={0} b={px.wheelbase} at={21} value={s.wheelbase} base={d.wheelbase} unit=" wheels" red={marks.has('wheels')} />
      <Dim a={px.wheelbase} b={rear} at={21} value={s.rearOverhang} base={d.rearOverhang} />
      <Dim a={front} b={rear} at={57} value={sum(s, ...length)} base={sum(d, ...length)} unit=" wheels long" />
      <Dim upright a={0} b={px.rideHeight} at={rear + 95} value={s.rideHeight} base={d.rideHeight} red={marks.has('sill')} />
      <Dim upright a={px.rideHeight} b={belt} at={rear + 95} value={s.bodyHeight} base={d.bodyHeight} />
      <Dim upright a={belt} b={top} at={rear + 95} value={s.cabinHeight} base={d.cabinHeight} red={marks.has('cabin')} />
      <Dim upright left a={0} b={top} at={Math.max(front - 115, VIEW.x + 105)} value={sum(s, ...height)} base={sum(d, ...height)} />
      {ends.map(({ x, ground, face }) => (
        <g key={face}>
          <Dim a={x - px.cabinWidth / 2} b={x + px.cabinWidth / 2} at={ground + 21} value={s.cabinWidth} base={d.cabinWidth} unit=" cabin" red={marks.has('cabinWidth')} />
          <Dim a={x - px.width / 2} b={x + px.width / 2} at={ground + 57} value={s.width} base={d.width} unit=" wheels wide" red={marks.has('width')} />
        </g>
      ))}
      <Label x={0} y={-px.wheelDiameter / 2 + 21}><Measure value={s.wheelDiameter} base={d.wheelDiameter} /></Label>
    </g>
  )
}

const NAMED: [point: string, label: string, dx: number, dy: number, anchor: 'start' | 'middle' | 'end'][] = [
  ['frontChin', 'front chin', -13, 5, 'end'], ['frontBumper', 'front bumper', -8, 3, 'end'], ['hoodFront', 'hood front', -3, -10, 'end'], ['cowl', 'windshield base', -3, -10, 'end'],
  ['roofStart', 'roof start', -5, -10, 'end'], ['roofTop', 'roof top', 0, -12, 'middle'], ['roofEnd', 'rear window start', 5, -10, 'start'], ['rearWindowEnd', 'rear window end', 2, -13, 'start'],
  ['tailTop', 'tail top', 9, 3, 'start'], ['tailCut', 'tail cut', 14, 7, 'start'], ['rearBumper', 'rear bumper', 8, 3, 'start'], ['rearChin', 'rear chin', 13, 5, 'start'],
]
function Hardpoints({ map }: { map: CarMap }) {
  const long = map.points.rearBumper[0]
  return (
    <g transform={`translate(${-map.wheels.front.x} 0)`}>
      <g stroke={INK} strokeWidth={0.8} strokeDasharray="4.8 4">
        {[map.points.sillMiddle[1], map.points.beltMiddle[1]].map((y) => <line key={y} x1={0} x2={long} y1={-y} y2={-y} />)}
      </g>
      {NAMED.map(([point, label, dx, dy, anchor]) => {
        const [x, y] = map.points[point]
        return (
          <g key={point}>
            <circle cx={x} cy={-y} r={3.2} fill={INK} stroke="#ffffff" strokeWidth={1} />
            <Label x={x + dx} y={-y + dy} anchor={anchor}>{label}</Label>
          </g>
        )
      })}
    </g>
  )
}

export interface Layers {
  grid: boolean
  base: boolean
  lines: boolean
  hardpoints: boolean
  measures: boolean
}
const NO_MARKS: ReadonlySet<Mark> = new Set()

interface DrawingProps {
  car: DrawnMap
  base: DrawnMap
  marks: ReadonlySet<Mark>
  show: Layers
  /** The control whose sliders are open. */
  active: string | null
  /** A point was clicked, or an arrow key used one of its sliders: they should open. */
  onPick: (key: string, slider?: string) => void
  /** An arrow key moved a point one step of this slider. */
  onNudge: (slider: string, way: 1 | -1) => void
}

export function MapDrawing({ car, base, marks, show, active, onPick, onNudge }: DrawingProps) {
  const ends = endsAt(car.sizes)
  // The default car only moves when the front and rear views do.
  const ghost = useMemo(() => <Views car={base} ends={endsAt(car.sizes)} marks={NO_MARKS} ink={BLUE} ghost />, [base, car.sizes])
  const half = (car.sizes.width * U) / 2 + 19
  return (
    <svg viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}`} className="block h-full w-full" role="group" aria-label="Coupe technical drawing: side, top, front and rear views, with the default car in blue behind">
      {show.grid && <Grid />}
      <g stroke={INK} strokeWidth={1.6}>
        <line x1={SHEET.x} x2={SHEET.x + SHEET.w} y1={0} y2={0} />
        <line x1={ends[1].x - half} x2={ends[1].x + half} y1={REAR_GROUND} y2={REAR_GROUND} />
      </g>
      {show.base && ghost}
      <Views car={car} ends={ends} marks={marks} ink={INK} lines={show.lines} />
      {show.measures && <Measures sizes={car.sizes} base={base.sizes} marks={marks} ends={ends} />}
      {show.hardpoints && <Hardpoints map={car.map} />}
      <Spots car={car} ends={ends} active={active} onPick={onPick} onNudge={onNudge} />
    </svg>
  )
}
