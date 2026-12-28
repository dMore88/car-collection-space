import { useId, type ReactNode } from 'react'
import { UNIT_M, mToUnits, type Point } from '../../core'
import { ROWS, type Row, type XYZ } from './body'
import { BODY_KEYS, PLAN_KEYS, POINT_KEYS } from './car'
import { LINE_PARTS, warpOf, type CoupeGeometry, type LinePart, type Mark, type Warp } from './coupe'
import type { ControlKey } from './controls'
import { drawingOf } from './drawings'
import { cornered, detailRadius, roundDetail, roundPath, tireTop } from './endViews'
import { placeDetails } from './details'
import { STEPS, drawnLines } from './fit'
import { formatUnits } from './format'
import { outlineY } from './model'
import { coupePlan, halfWidthAt, TIRE_REACH, tires, type TopPoint } from './plan'
import { ANCHORS, anchorControls, isBend, isSizeAnchor, type AnchorKey, type SizeAnchor } from './points'
import { endPath, followAnchors, mapPath, pt, sidePath } from './views'

// Technical drawing of the coupe: side, top, front and rear at one scale, on a wheel
// grid that never moves. The front axle is pinned to the grid, so the car grows
// around it. Real meters; screen y = −y, ground at 0.

const U = UNIT_M
// Side view over top view on the left; front view over rear view on the right.
// The default car, with its measures, sits in the middle. The rest of the window shows more grid.
const VIEW = { x: -3.74 * U, y: -3.1 * U, w: 16 * U, h: 8.4 * U }
const SHEET = { x: -40 * U, y: -40 * U, w: 90 * U, h: 90 * U }
const TOP_Y = 2.65 * U // center line of the top view
const REAR_GROUND = TOP_Y + U // the default car's rear view, in the middle of the top view's row; the front view shares the side view's ground
const END_X = 9.8 * U

/** Center line of the front and rear views. They stay put, unless a long car needs their place. */
function endsAt({ wheelbase, rearOverhang, width }: CoupeGeometry['params']): Ends {
  const x = Math.min(VIEW.x + VIEW.w - width / 2 - 0.05 * U, Math.max(END_X, wheelbase + rearOverhang + width / 2 + 1.95 * U))
  return [
    { x, ground: 0, face: 'front' },
    { x, ground: REAR_GROUND, face: 'rear' },
  ]
}
type Ends = readonly { x: number; ground: number; face: 'front' | 'rear' }[]

const INK = '#171717'
const RED = '#dc2626'
const BLUE = '#2563eb'
const FONT = 0.135 * U

const n = (v: number) => v.toFixed(4)

const TIRE_WIDTH = 26 / 70 // over its diameter

// ── Views ────────────────────────────────────────────────────────────────

interface CarProps {
  g: CoupeGeometry
  marks: ReadonlySet<Mark>
  ink: string
  /** The default car: filled, with heavier lines, so it reads behind the edited one. */
  ghost?: boolean
  /** Draw the body lines too. */
  lines?: boolean
}

const GHOST_FILL = { fill: BLUE, fillOpacity: 0.25, stroke: 'none' } as const
const weights = (ghost?: boolean) => (ghost ? { bold: 0.032, fine: 0.02, strokeOpacity: 0.3 } : { bold: 0.021, fine: 0.013, strokeOpacity: 1 })

// The eight lines as each view sees them. The center line, the sill and the floor are
// already part of the outlines.
const THIN = { strokeWidth: 0.007, strokeOpacity: 0.55 } as const
const sideOf = ([x, y]: XYZ) => `${n(x)},${n(-y)}`
const topOf = ([x, , z]: XYZ) => `${n(x)},${n(-z)}`
const endOf = ([, y, z]: XYZ) => `${n(z)},${n(-y)}`
/** The stretch of each line that faces the front and the rear, in steps along the car. */
const FACING: Partial<Record<Row, { front: [number, number]; rear: [number, number] }>> = {
  roofEdge: { front: [50, 61], rear: [80, 101] },
  shoulder: { front: [0, 31], rear: [90, 131] },
  widest: { front: [0, 24], rear: [98, 131] },
  tuck: { front: [0, 21], rear: [100, 131] },
}
function BodyLines({ g, rows, see, part, red }: { g: CoupeGeometry; rows: Row[]; see: (p: XYZ) => string; part?: 'front' | 'rear'; red: boolean }) {
  const skin = drawnLines(g)
  return (
    <g {...THIN} stroke={red ? RED : BLUE}>
      {rows.map((r) => {
        const down = ROWS.indexOf(r) * STEPS
        const line = skin.map((cut) => cut[down])
        return <path key={r} data-line={r} d={`M ${(part ? line.slice(...FACING[r]![part]) : line).map(see).join(' L ')}`} />
      })}
    </g>
  )
}

/** Lamps, grille and handles as one view sees them. */
function Details({ g, faces, see }: { g: CoupeGeometry; faces: string[]; see: (p: XYZ) => readonly [number, number] }) {
  const radius = detailRadius(g.lines.corners) / 100
  return placeDetails(g)
    .filter((d) => faces.includes(d.face) || faces.includes(d.name))
    .map((d) => <path key={d.name} data-detail={d.name} d={roundPath(d.points.map(see), !d.open, radius)} />)
}

function SideView({ g, marks, ink, ghost, lines }: CarProps) {
  const { bold, fine, strokeOpacity } = weights(ghost)
  const clip = useId()
  const w = warpOf(g)
  const { side, window: glass } = drawingOf(g.car.archetype)
  const h = g.hardpoints
  const { body, r, dx, first, last, at, arc } = sidePath(g)
  const color = (m: Mark) => (marks.has(m) ? RED : ink)

  const { corners } = g.lines
  const window = roundPath(g.window.map((p) => [p.x, -p.y] as const), true, detailRadius(corners) / 100)

  const [sill, pillar] = [w.x(glass.pillarFoot[0]), w.y(glass.pillarFoot[1])]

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
        {side.lines.map((d) => (
          <path key={d} d={mapPath(d, w.x, w.y)} stroke={ink} />
        ))}
        <g stroke={ink}>
          <Details g={g} faces={['side', ...side.around]} see={([x, y]) => [x, -y]} />
        </g>
        {!ghost && lines && <BodyLines g={g} rows={['roofEdge', 'shoulder', 'widest', 'tuck']} see={sideOf} red={marks.has('body')} />}
        {side.shapes.map((d) => (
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

function EndView({ g, marks, ink, ghost, lines, face }: CarProps & { face: 'front' | 'rear' }) {
  const { sheet, ends, mirror: shape } = drawingOf(g.car.archetype)
  const art = ends[face]
  const clip = useId()
  const { corners } = g.lines
  const { bold, fine, strokeOpacity } = weights(ghost)
  const w: Warp = warpOf(g)
  const d = (path: string) => mapPath(path, w.z, w.y)
  // Mirrors keep their size and move with the cabin.
  const foot = w.z(shape.foot, shape.y)
  const mirror = mapPath(roundDetail(shape.path, corners), (z) => foot + (z - shape.foot) * 0.0092, w.y)
  const outer = (g.params.width / 2) * TIRE_REACH
  const inner = outer - TIRE_WIDTH * g.params.wheelDiameter
  const gc = n(-g.params.rideHeight)
  const top = n(-w.y(sheet.ride + tireTop(corners)))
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
        <g stroke={ink}>
          <Details g={g} faces={[face]} see={([, y, z]) => [z, -y]} />
        </g>
        {!ghost && lines && <BodyLines g={g} rows={['roofEdge', 'shoulder', 'widest', 'tuck']} see={endOf} part={face} red={marks.has('body')} />}
        <path d={followAnchors(g, d(cornered(art.glass, corners)))} stroke={marks.has('cabin') || marks.has('cabinWidth') ? RED : ink} />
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

function TopHalf({ g, marks, ink, ghost, lines }: CarProps) {
  const { bold, fine } = weights(ghost)
  const clip = useId()
  const w = warpOf(g)
  const { mirror: shape } = drawingOf(g.car.archetype)
  const { body, cabin, roof, windshield, rearWindow } = g.top
  const { tailTop, cowl } = g.hardpoints
  const { front, rear } = g.car.plan ?? coupePlan(g.params, undefined, drawingOf(g.car.archetype))
  const doors = marks.has('doors')
  const glass = doors || marks.has('cabin') || marks.has('cabinWidth') ? RED : ink
  const outline = topLine(body)
  const last = (pts: TopPoint[]) => pts[pts.length - 1]
  const edge = (a: TopPoint[], b: TopPoint[]) => topLine([last(a), last(b)])
  // Same mirror as in the front view: same reach, same place on the door.
  const foot = w.z(shape.foot, shape.y)
  const mx = w.x(shape.x)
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
        {!ghost && lines && <BodyLines g={g} rows={['roofEdge', 'shoulder', 'widest', 'tuck']} see={topOf} red={marks.has('body')} />}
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
      {ends.map(({ x, ground, face }) => (
        <g key={ground} transform={`translate(${x} ${ground})`}>
          <EndView {...car} face={face} />
        </g>
      ))}
    </>
  )
}

// ── Points to click ──────────────────────────────────────────────────────

/** An arrow key's slider, and whether the key makes it go up or down. */
type Arrow = [control: ControlKey, sign: 1 | -1]
interface Spot {
  anchor: AnchorKey
  label: string
  /** Screen position. */
  at: [x: number, y: number]
  /** The same point on the other side of the car. */
  mirror?: [x: number, y: number]
  /** What the arrow keys do in this view: right, and up. */
  right?: Arrow
  up?: Arrow
}

type BodyAnchor = Exclude<AnchorKey, SizeAnchor | LinePart>
type Where = Record<BodyAnchor, XYZ>
/** Every anchor on the body, meters. */
function anchorSpots({ car, params }: CoupeGeometry): Where {
  const plan = car.plan ?? coupePlan(params, undefined, drawingOf(car.archetype))
  return Object.fromEntries([
    ...POINT_KEYS.map((k) => [k, [car.points[k].x, car.points[k].y, 0]]),
    ...PLAN_KEYS.map((k) => [k, [plan[k].x, plan[k].y ?? 0, plan[k].z]]),
    ...BODY_KEYS.map((k) => [k, [car.body?.[k].x ?? 0, car.body?.[k].y ?? 0, car.body?.[k].z ?? 0]]),
  ]) as Where
}

const ALL = (Object.keys(ANCHORS) as AnchorKey[]).filter((k): k is BodyAnchor => !isSizeAnchor(k) && !isBend(k))
const FROM_FRONT: BodyAnchor[] = ['frontChin', 'frontBumper', 'hoodFront', 'cowl', 'roofStart', 'roofEnd', 'windshieldFoot', 'windshieldTop', 'shoulderFront', 'front', 'tuckFront']
const FROM_REAR: BodyAnchor[] = ['roofEnd', 'deckStart', 'tailTop', 'tailCut', 'rearBumper', 'rearChin', 'rearWindowTop', 'rearWindowFoot', 'shoulderRear', 'rear', 'tuckRear']
/** From above, neighbors that nearly touch go on opposite sides of the car. */
const NEAR_SIDE: BodyAnchor[] = ['tuckFront', 'tuckMiddle', 'tuckRear', 'windshieldFoot', 'windshieldTop', 'rearWindowTop', 'rearWindowFoot']

/** The middle of each bent line, where its anchor sits. */
function bendSpots({ car, samples }: CoupeGeometry): Record<LinePart, Point> {
  const { frontBumper, hoodFront, cowl, roofStart, roofEnd, tailTop, rearBumper, rearChin } = car.points
  const over = (a: Point, b: Point): Point => {
    const x = (a.x + b.x) / 2
    return { x, y: outlineY(samples, x) }
  }
  // The nose and the tail stand up, so they are read at a height: the first and the last place the outline crosses it.
  const beside = (a: Point, b: Point, line: Point[]): Point => {
    const y = (a.y + b.y) / 2
    const i = line.findIndex((q, k) => k > 0 && line[k - 1].y < y && q.y >= y)
    if (i < 0) return { x: a.x, y }
    const [p, q] = [line[i - 1], line[i]]
    return { x: p.x + ((q.x - p.x) * (y - p.y)) / (q.y - p.y), y }
  }
  return { nose: beside(frontBumper, hoodFront, samples), hood: over(hoodFront, cowl), windshield: over(cowl, roofStart), roof: over(roofEnd, tailTop), tail: beside(rearBumper, rearChin, [...samples].reverse()) }
}

/** Every view with its points, each one tied to the sliders that move it. */
function spotsOf(g: CoupeGeometry, ends: Ends): { name: string; box: [x: number, y: number, w: number, h: number]; spots: Spot[] }[] {
  const p = g.params
  const h = g.hardpoints
  const nose = -p.frontOverhang
  const where = anchorSpots(g)
  const pad = 0.12
  const half = p.width / 2
  const belt = p.rideHeight + p.bodyHeight
  const bends = bendSpots(g)
  const edgeY = warpOf(g).y(drawingOf(g.car.archetype).sheet.widest)
  const spot = (k: AnchorKey, at: [number, number], rest: Partial<Spot> = {}): Spot => ({ anchor: k, label: ANCHORS[k].name, at, ...rest })
  const doorX = p.wheelbase * 0.46
  const cabinX = p.wheelbase * 0.57
  // Just behind the axle, clear of the shoulder's own point.
  const widthX = p.wheelbase + 0.2
  const sideAbove = halfWidthAt(g.top.body, p.frontOverhang + widthX)
  const anchor = (k: BodyAnchor, at: [number, number], view: 'side' | 'top' | 'end', mirror?: [number, number]): Spot => {
    const { out, up } = anchorControls(k) as Record<'out' | 'up', ControlKey>
    // The center line moves along the car, the sides across it.
    const beside = where[k][2] > 0
    // The front axle never moves on the page, so a longer front goes to the left.
    const along: Arrow = [out, out === 'frontOverhang' ? -1 : 1]
    return spot(k, at, {
      mirror: beside ? mirror : undefined,
      right: view === 'end' ? (beside ? [out, 1] : undefined) : beside ? undefined : along,
      up: view !== 'top' ? [up, 1] : beside ? [out, NEAR_SIDE.includes(k) ? -1 : 1] : undefined,
    })
  }
  return [
    {
      name: 'Side view',
      box: [nose - pad, -h.height - pad, h.length + 2 * pad, h.height + pad],
      spots: [
        spot('wheelDiameter', [0, -p.wheelDiameter / 2], { up: ['wheelDiameter', 1] }),
        spot('wheelbase', [p.wheelbase, -p.wheelDiameter / 2], { right: ['wheelbase', 1] }),
        spot('rideHeight', [doorX, -p.rideHeight], { up: ['rideHeight', 1] }),
        spot('bodyHeight', [cabinX, -belt], { up: ['bodyHeight', 1] }),
        // Pulling a line away from the car bends it more.
        ...LINE_PARTS.map(({ key }) => spot(key, [nose + bends[key].x, -bends[key].y], key === 'nose' ? { right: [key, -1] } : key === 'tail' ? { right: [key, 1] } : { up: [key, 1] })),
        ...ALL.map((k) => anchor(k, [nose + where[k][0], -where[k][1]], 'side')),
      ],
    },
    {
      name: 'Top view',
      box: [nose - pad, TOP_Y - half - pad, h.length + 2 * pad, p.width + 2 * pad],
      spots: [
        spot('width', [widthX, TOP_Y - sideAbove], { mirror: [widthX, TOP_Y + sideAbove], up: ['width', 1] }),
        spot('cabinWidth', [cabinX, TOP_Y - p.cabinWidth / 2], { mirror: [cabinX, TOP_Y + p.cabinWidth / 2], up: ['cabinWidth', 1] }),
        ...ALL.map((k) => {
          const [x, , z] = where[k]
          const side = NEAR_SIDE.includes(k) ? 1 : -1
          return anchor(k, [nose + x, TOP_Y + side * z], 'top', [nose + x, TOP_Y - side * z])
        }),
      ],
    },
    ...ends.map(({ x, ground, face }) => ({
      name: face === 'front' ? 'Front view' : 'Rear view',
      box: [x - half - pad, ground - h.height - pad, p.width + 2 * pad, h.height + pad] as [number, number, number, number],
      spots: [
        spot('width', [x + half, ground - edgeY], { mirror: [x - half, ground - edgeY], right: ['width', 1] }),
        spot('cabinWidth', [x + p.cabinWidth / 2, ground - belt], { mirror: [x - p.cabinWidth / 2, ground - belt], right: ['cabinWidth', 1] }),
        // Beside the center line: the chins sit right there.
        spot('rideHeight', [x + p.width * 0.2, ground - p.rideHeight], { mirror: [x - p.width * 0.2, ground - p.rideHeight], up: ['rideHeight', 1] }),
        ...(face === 'front' ? FROM_FRONT : FROM_REAR).map((k) => {
          const [, y, z] = where[k]
          return anchor(k, [x + z, ground - y], 'end', [x - z, ground - y])
        }),
      ],
    })),
  ]
}

const HIDDEN = 'opacity-0 transition-opacity group-hover/view:opacity-100 group-focus-within/view:opacity-100 [@media(hover:none)]:opacity-100'

/** The points show up when the pointer is over their view; the one in use always shows. */
function Spots({ g, ends, active, onPick, onNudge }: { g: CoupeGeometry; ends: Ends; active: AnchorKey | null; onPick: DrawingProps['onPick']; onNudge: DrawingProps['onNudge'] }) {
  return (
    <g>
      {spotsOf(g, ends).map(({ name, box: [x, y, w, h], spots }) => (
        <g key={name} className="group/view" role="group" aria-label={`${name}: points`}>
          <rect x={x} y={y} width={w} height={h} fill="transparent" />
          {spots.map(({ anchor, label, at: [cx, cy], mirror, right, up }) => {
            const on = anchor === active
            const arrows: Record<string, [Arrow | undefined, 1 | -1]> = { ArrowRight: [right, 1], ArrowLeft: [right, -1], ArrowUp: [up, 1], ArrowDown: [up, -1] }
            return (
              <g
                key={label}
                role="button"
                tabIndex={0}
                aria-label={label}
                aria-pressed={on}
                className={`group/spot cursor-pointer outline-none ${on ? '' : HIDDEN}`}
                onClick={(e) => {
                  e.currentTarget.focus({ preventScroll: true }) // so the arrow keys work right away
                  onPick(anchor)
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    onPick(anchor)
                    return
                  }
                  if (!(e.key in arrows)) return
                  e.preventDefault()
                  const [arrow, way] = arrows[e.key]
                  if (!arrow) return
                  onPick(anchor, arrow[0])
                  onNudge(arrow[0], (arrow[1] * way) as 1 | -1)
                }}
              >
                {mirror && <circle cx={mirror[0]} cy={mirror[1]} r={0.026} fill="#ffffff" stroke={BLUE} strokeWidth={0.01} strokeOpacity={0.6} />}
                <circle cx={cx} cy={cy} r={0.06} fill="transparent" />
                <circle cx={cx} cy={cy} r={0.06} fill="none" stroke={BLUE} strokeWidth={0.012} className="opacity-0 group-hover/spot:opacity-100 group-focus-visible/spot:opacity-100" />
                <circle cx={cx} cy={cy} r={0.034} fill={on ? BLUE : '#ffffff'} stroke={BLUE} strokeWidth={0.014} />
                <g className="pointer-events-none opacity-0 group-hover/spot:opacity-100 group-focus-visible/spot:opacity-100">
                  <Label x={cx} y={cy - 0.1} fill={BLUE}>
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
  const xs = Array.from({ length: 90 }, (_, i) => (i - 39.5) * U)
  const ys = Array.from({ length: 90 }, (_, i) => (i - 39) * U)
  return (
    <g stroke="#dcdcdc" strokeWidth={0.005}>
      {xs.map((x) => (
        <line key={x} x1={x} x2={x} y1={SHEET.y} y2={SHEET.y + SHEET.h} />
      ))}
      {ys.map((y) => (
        <line key={y} x1={SHEET.x} x2={SHEET.x + SHEET.w} y1={y} y2={y} />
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
      {/* Under the wheel's own anchor */}
      <Label x={0} y={-p.wheelDiameter / 2 + 0.135}>
        <Measure value={p.wheelDiameter} base={d.wheelDiameter} />
      </Label>
    </g>
  )
}

function Hardpoints({ g }: { g: CoupeGeometry }) {
  const h = g.hardpoints
  const points: [string, Point, number, number, 'start' | 'middle' | 'end'][] = [
    ['front chin', g.car.points.frontChin, -0.08, 0.03, 'end'],
    ['front bumper', h.frontBumper, -0.05, 0.02, 'end'],
    ['hood front', h.hoodFront, -0.02, -0.06, 'end'],
    ['windshield base', h.cowl, -0.02, -0.06, 'end'],
    ['roof start', h.roofStart, -0.03, -0.06, 'end'],
    ['roof end', h.roofEnd, 0.03, -0.06, 'start'],
    // A trunk of its own leaves room over it; on a coupe the roof ends there.
    drawingOf(g.car.archetype).tailCut ? ['trunk start', g.car.points.deckStart, 0, -0.06, 'middle'] : ['trunk start', g.car.points.deckStart, 0.02, -0.06, 'start'],
    ['tail top', h.tailTop, 0.05, -0.04, 'start'],
    ['tail cut', g.car.points.tailCut, 0.09, 0.03, 'start'],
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
  lines: boolean
  hardpoints: boolean
  measures: boolean
}

const TYPE_NAME = { coupe: 'Coupe', muscle: 'Muscle car', suv: 'SUV' }
const NO_MARKS: ReadonlySet<Mark> = new Set()

interface DrawingProps {
  g: CoupeGeometry
  base: CoupeGeometry
  marks: ReadonlySet<Mark>
  show: Layers
  /** The anchor whose sliders are open. */
  anchor: AnchorKey | null
  /** A point was clicked, or an arrow key used one of its sliders: they should open. */
  onPick: (anchor: AnchorKey, control?: ControlKey) => void
  /** An arrow key moved a point one step of this slider. */
  onNudge: (k: ControlKey, way: 1 | -1) => void
}

export function CoupeDrawing({ g, base, marks, show, anchor, onPick, onNudge }: DrawingProps) {
  const ends = endsAt(g.params)
  return (
    <svg
      viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}`}
      className="block h-full w-full"
      role="group"
      aria-label={`${TYPE_NAME[g.car.archetype]} technical drawing: side, top, front and rear views, with the default car in blue behind`}
    >
      {show.grid && <Grid />}
      <g stroke={INK} strokeWidth={0.01}>
        <line x1={SHEET.x} x2={SHEET.x + SHEET.w} y1={0} y2={0} />
        <line x1={ends[1].x - g.params.width / 2 - 0.12} x2={ends[1].x + g.params.width / 2 + 0.12} y1={REAR_GROUND} y2={REAR_GROUND} />
      </g>
      {show.base && (
        <Views g={base} ends={ends} marks={NO_MARKS} ink={BLUE} ghost />
      )}
      <Views g={g} ends={ends} marks={marks} ink={INK} lines={show.lines} />
      {show.measures && (
        <Measures g={g} base={base} marks={marks} ends={ends} />
      )}
      {show.hardpoints && <Hardpoints g={g} />}
      <Spots g={g} ends={ends} active={anchor} onPick={onPick} onNudge={onNudge} />
    </svg>
  )
}
