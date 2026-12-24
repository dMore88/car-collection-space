// The coupe from above. Three anchors shape the edge of the body: the nose corner,
// the narrowest point of the doors and the tail corner. Everything else is worked
// out from the car: the widest part is the body width, held over all four wheels,
// and the cabin and roof follow the side view's points and the cabin width.
//
// Real meters: x from the front bumper, z = half width from the center line.

import type { Car, PlanKey, PlanPoint } from './car'
import { LINE_MAX, between, coupeParams, type CoupeParams } from './coupe'

export interface TopPoint {
  x: number
  z: number
}

/** One half of the car from above; the other half is its mirror image. */
export interface TopView {
  /** Outlines run from the center line at the front to the center line at the back. */
  body: TopPoint[]
  cabin: TopPoint[]
  roof: TopPoint[]
  /** Glass edges, center line to corner: `base` on the body, `top` on the roof. */
  windshield: { base: TopPoint[]; top: TopPoint[] }
  rearWindow: { base: TopPoint[]; top: TopPoint[] }
}

// ── Controls ─────────────────────────────────────────────────────────────

export type TopKey = `${PlanKey}${'Z' | 'X' | 'Round'}`
/** 0 to 10. Z: in to out. X: forward to back. Round: sharp to soft. */
export type Top = Record<TopKey, number>
export const DEFAULT_TOP: Top = { frontZ: 5, frontX: 5, frontRound: 2, middleZ: 5, middleX: 5, middleRound: 6, rearZ: 5, rearX: 5, rearRound: 7 }

/**
 * Where each anchor sits at steps 0, 5 (as drawn) and 10. Shares, not meters, so
 * the anchors move with the car: z of the half body width; x of the room in front
 * of the front tire, between the tires, and behind the rear tire.
 */
const PLACE: Record<PlanKey, { z: readonly [number, number, number]; x: readonly [number, number, number] }> = {
  front: { z: [0.4, 0.608, 0.88], x: [0.05, 0.213, 0.6] },
  middle: { z: [0.8, 0.87, 1], x: [0.22, 0.4217, 0.72] },
  rear: { z: [0.55, 0.889, 0.96], x: [0.4, 0.6843, 0.95] },
}

/** The three stretches of the car the anchors live in: [start, length]. */
function rooms({ frontAxle, rearAxle, length, radius }: { frontAxle: number; rearAxle: number; length: number; radius: number }): Record<PlanKey, [number, number]> {
  return {
    front: [0, frontAxle - radius],
    middle: [frontAxle + radius, rearAxle - frontAxle - 2 * radius],
    rear: [rearAxle + radius, length - rearAxle - radius],
  }
}

/** Puts the anchors where the sliders say. */
export function coupePlan(p: CoupeParams, top: Top = DEFAULT_TOP): Record<PlanKey, PlanPoint> {
  const frontAxle = p.frontOverhang
  const rearAxle = frontAxle + p.wheelbase
  const room = rooms({ frontAxle, rearAxle, length: rearAxle + p.rearOverhang, radius: p.wheelDiameter / 2 })
  const anchor = (k: PlanKey): PlanPoint => ({
    x: room[k][0] + room[k][1] * between(PLACE[k].x, top[`${k}X`]),
    z: (p.width / 2) * between(PLACE[k].z, top[`${k}Z`]),
    round: top[`${k}Round`],
  })
  return { front: anchor('front'), middle: anchor('middle'), rear: anchor('rear') }
}

/** Measures the top view needs, read from the car. */
function measures({ points, sizes }: Car) {
  const frontAxle = sizes.frontAxleX
  const rearAxle = frontAxle + sizes.wheelbase
  return { frontAxle, rearAxle, length: points.rearBumper.x, radius: sizes.wheelDiameter / 2, half: sizes.bodyWidth / 2 }
}

/** Anchors a coupe can't have: outside the ends of their own sliders. */
export function anchorsOutOfRange(car: Car, plan: Record<PlanKey, PlanPoint>): PlanKey[] {
  const m = measures(car)
  const room = rooms(m)
  const off = (v: number, [min, , max]: readonly [number, number, number], size: number) => v < min * size - 1e-3 || v > max * size + 1e-3
  return (['front', 'middle', 'rear'] as const).filter((k) => off(plan[k].z, PLACE[k].z, m.half) || off(plan[k].x - room[k][0], PLACE[k].x, room[k][1]))
}

// ── Tires ────────────────────────────────────────────────────────────────

/** Share of the half body width that the outer side of the tire reaches, as in the front view. */
const TIRE_REACH = 90 / 93

/** The four tires from above, one side of the car. */
export function tires(car: Car): { x0: number; x1: number; inner: number; outer: number }[] {
  const { frontAxle, rearAxle, radius, half } = measures(car)
  const outer = half * TIRE_REACH
  return [frontAxle, rearAxle].map((x) => ({ x0: x - radius, x1: x + radius, inner: outer - (26 / 70) * 2 * radius, outer }))
}

// ── Curves ───────────────────────────────────────────────────────────────

const STEPS = 16
const mix = (a: TopPoint, b: TopPoint, t: number): TopPoint => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t })
const far = (a: TopPoint, b: TopPoint) => Math.hypot(b.x - a.x, b.z - a.z)

/** A curve from a to b, pulled toward its handle. A straight line has none. */
type Curve = [a: TopPoint, handle: TopPoint, b: TopPoint]
const line = (a: TopPoint, b: TopPoint): Curve => [a, mix(a, b, 0.5), b]
const on = ([a, h, b]: Curve, t: number) => mix(mix(a, h, t), mix(h, b, t), t)

/** Curves joined end to end, each joint rounded over its own reach in meters. */
function join(curves: Curve[], reach: number[]): TopPoint[] {
  const out: TopPoint[] = [curves[0][0]]
  curves.forEach((c, i) => {
    const size = far(c[0], c[2]) || 1
    const trim = (r: number) => Math.min(0.48, r / size)
    const [t0, t1] = [i === 0 ? 0 : trim(reach[i - 1]), i === curves.length - 1 ? 1 : 1 - trim(reach[i])]
    const start = on(c, t0)
    if (i > 0 && t0 > 0) {
      const bend: Curve = [out[out.length - 1], c[0], start]
      for (let k = 1; k <= STEPS; k++) out.push(on(bend, k / STEPS))
    }
    for (let k = 1; k <= STEPS; k++) out.push(on(c, t0 + ((t1 - t0) * k) / STEPS))
  })
  return out
}

const SHOULDER_GAP = 0.05 // the widest part starts this far before the tire
const SHOULDER_REACH = 0.2 // and its corner is rounded over this much…
const TIRE_COVER = 0.002 // …or less, when it would uncover the tire by more than this short of its edge

/**
 * How much of the shoulder can be rounded without showing the tire. `corner` is the
 * nose or tail anchor, `shoulder` the start of the widest part, `edge` the tire's end.
 */
function shoulderReach(corner: TopPoint, shoulder: TopPoint, edge: number): number {
  const size = far(corner, shoulder) || 1
  const way = Math.sign(edge - shoulder.x)
  const spare = shoulder.z * (1 - TIRE_REACH) - TIRE_COVER
  const covered = (r: number) => {
    const bend: Curve = [mix(shoulder, corner, Math.min(0.48, r / size)), shoulder, { x: shoulder.x + way * r, z: shoulder.z }]
    let [lo, hi] = [0, 1]
    for (let i = 0; i < 20; i++) {
      const t = (lo + hi) / 2
      if ((on(bend, t).x - edge) * way < 0) lo = t
      else hi = t
    }
    return shoulder.z - on(bend, lo).z <= spare
  }
  if (covered(SHOULDER_REACH)) return SHOULDER_REACH
  let [lo, hi] = [0, SHOULDER_REACH]
  for (let i = 0; i < 16; i++) {
    const r = (lo + hi) / 2
    if (covered(r)) lo = r
    else hi = r
  }
  return lo
}

const CORNER_REACH = 0.3 // meters rounded at an anchor with round 10
const FACE = 0.6 // how square the nose and the tail are between the two corners

/** The edge of the body from above, one half, nose to tail. */
export function bodyOutline(car: Car): TopPoint[] {
  const known = edges.get(car)
  if (known) return known
  const out = traceEdge(car, car.plan ?? coupePlan(coupeParams(car)))
  edges.set(car, out)
  return out
}
const edges = new WeakMap<Car, TopPoint[]>()

function traceEdge(car: Car, plan: Record<PlanKey, PlanPoint>): TopPoint[] {
  const { frontAxle, rearAxle, length, radius, half } = measures(car)
  const { front, middle, rear } = plan
  const wide = (x: number): TopPoint => ({ x, z: half })
  const reach = (p: PlanPoint) => (p.round / LINE_MAX) * CORNER_REACH
  const [tire0, tire1, tire2, tire3] = [frontAxle - radius, frontAxle + radius, rearAxle - radius, rearAxle + radius]
  const [s0, s1] = [wide(tire0 - SHOULDER_GAP), wide(tire3 + SHOULDER_GAP)]

  const nose = join([[{ x: 0, z: 0 }, { x: 0, z: FACE * front.z }, front], line(front, s0), line(s0, wide(tire1))], [reach(front), shoulderReach(front, s0, tire0)])
  const tail = join([line(wide(tire2), s1), line(s1, rear), [rear, { x: length, z: FACE * rear.z }, { x: length, z: 0 }]], [shoulderReach(rear, s1, tire3), reach(rear)])
  // The doors: level at the tires and at the anchor. Round 0 makes it a crease.
  const door = (a: TopPoint, b: TopPoint) => {
    const pull = ((b.x - a.x) * middle.round) / LINE_MAX / 2
    return Array.from({ length: STEPS }, (_, k) => {
      const t = (k + 1) / STEPS
      const s = 1 - t
      const near = s * s * s + 3 * s * s * t
      return { x: a.x * near + b.x * (1 - near) + pull * (3 * s * s * t - 3 * s * t * t), z: a.z * near + b.z * (1 - near) }
    })
  }
  return [...nose, ...door(wide(tire1), middle), ...door(middle, wide(tire2)), ...tail.slice(1)].map(({ x, z }) => ({ x, z }))
}

// ── Cabin and roof ───────────────────────────────────────────────────────

const ROOF_SHARE = 0.668 // roof half width over cabin half width, as in the front view

interface Glasshouse {
  front: number
  back: number
  /** How far the glass curves away from its middle; the corners sit that much behind (or ahead). */
  frontBow: number
  backBow: number
  half: number
  /** Width left at the back. */
  taper: number
  shoulder: number
  backReach: number
}

function glasshouse({ front, back, frontBow, backBow, half, taper, shoulder, backReach }: Glasshouse) {
  const a = { x: front + frontBow, z: 0.9 * half }
  const top = { x: a.x + shoulder, z: half }
  const b = { x: back - backBow, z: half * taper }
  const glass0: Curve = [{ x: front, z: 0 }, { x: front, z: 0.5 * half }, a]
  const glass1: Curve = [b, { x: back, z: 0.5 * b.z }, { x: back, z: 0 }]
  const curve = (c: Curve) => Array.from({ length: STEPS + 1 }, (_, k) => on(c, k / STEPS))
  return {
    outline: join([glass0, line(a, top), [top, { x: mix(top, b, 0.55).x, z: half }, b], glass1], [0.05, 0.08, backReach]),
    front: curve(glass0),
    back: curve(glass1).reverse(),
  }
}

/** The car from above, as sampled lines. This is what the page draws and what the 3D Lab reads. A car without a plan gets the default one. */
export function coupeTopView(car: Car): TopView {
  const plan = car.plan ?? coupePlan(coupeParams(car))
  const { cowl, roofStart, roofEnd, tailTop } = car.points
  const half = car.sizes.cabinWidth / 2
  const wide = car.sizes.bodyWidth / 2
  // The cabin narrows toward the back when the tail or the doors do.
  const taper = 1 - 0.45 * (1 - plan.rear.z / wide) - 0.5 * (1 - plan.middle.z / wide)
  const rake = roofStart.x - cowl.x
  const slope = tailTop.x - roofEnd.x
  const shoulder = 0.17 * rake
  const cabin = glasshouse({ front: cowl.x, back: roofEnd.x + 0.933 * slope, frontBow: 0.19 * rake, backBow: 0.14 * slope, half, taper, shoulder, backReach: 0.03 })
  const roof = glasshouse({ front: roofStart.x, back: roofEnd.x + 0.291 * slope, frontBow: 0.128 * rake, backBow: -0.07 * slope, half: half * ROOF_SHARE, taper, shoulder, backReach: 0.02 })
  return {
    body: bodyOutline(car),
    cabin: cabin.outline,
    roof: roof.outline,
    windshield: { base: cabin.front, top: roof.front },
    rearWindow: { base: cabin.back, top: roof.back },
  }
}

// ── Reading it back, for the checks ──────────────────────────────────────

/** Half width of an outline at one x. */
export function halfWidthAt(outline: TopPoint[], x: number): number {
  let z = 0
  for (let i = 1; i < outline.length; i++) {
    const [a, b] = [outline[i - 1], outline[i]]
    if (x < Math.min(a.x, b.x) || x > Math.max(a.x, b.x)) continue
    z = Math.max(z, a.x === b.x ? Math.max(a.z, b.z) : a.z + ((b.z - a.z) * (x - a.x)) / (b.x - a.x))
  }
  return z
}

/** Least body outside the tires, meters. Below zero, a tire shows. */
export const tireCover = (car: Car, body: TopPoint[]) =>
  Math.min(
    ...tires(car).flatMap(({ x0, x1, outer }) =>
      [halfWidthAt(body, x0), halfWidthAt(body, x1), ...body.filter((p) => p.x > x0 && p.x < x1).map((p) => p.z)].map((z) => z - outer),
    ),
  )

/** Least body beside the cabin, meters. Both lines run front to back, so one pass is enough. */
export function cabinRoom({ body, cabin }: TopView): number {
  let room = Infinity
  let i = 1
  for (const p of cabin) {
    while (i < body.length - 1 && body[i].x < p.x) i++
    const [a, b] = [body[i - 1], body[i]]
    const z = b.x === a.x ? Math.max(a.z, b.z) : a.z + ((b.z - a.z) * (p.x - a.x)) / (b.x - a.x)
    room = Math.min(room, z - p.z)
  }
  return room
}
