// The coupe's skin: eight lines from nose to tail, each crossed by the same fourteen
// cuts. That grid of 112 points is what the 3D Lab builds from, and ten anchors on it
// move the roof edge, the shoulder and the lower tuck. The center line comes from the
// side view and the widest line from the top view, so no measure is kept twice.
//
// car → autoGrid (where the sliders and side points put every point)
//     → moveGrid (plus how far the car's own anchors sit from there) → lines → skin
//
// Real meters: x from the front bumper, y up, z = half width from the center line.

import type { Point } from '../../core'
import { BODY_KEYS, PLAN_KEYS, type BodyKey, type BodyPoint, type Car, type PlanKey } from './car'
import { coupeParams } from './coupe'
import { coupePlan, halfWidthAt, type TopPoint, type TopView } from './plan'

export type XYZ = [x: number, y: number, z: number]

export const ROWS = ['center', 'roofEdge', 'windowBase', 'shoulder', 'widest', 'tuck', 'sill', 'bottom'] as const
export type Row = (typeof ROWS)[number]
const [CENTER, ROOF_EDGE, WINDOW_BASE, SHOULDER, WIDEST, TUCK, SILL, BOTTOM] = [0, 1, 2, 3, 4, 5, 6, 7]
export const CUTS = ['noseFace', 'noseCorner', 'hoodFront', 'frontAxle', 'frontArchEnd', 'windshieldBase', 'roofStart', 'roofEnd', 'rearRoof', 'rearAxle', 'rearArchEnd', 'tailTop', 'tailCorner', 'tailFace'] as const

// ── The drawing ──────────────────────────────────────────────────────────

// The approved coupe, in meters: one row per cut, front to back, and in it the eight
// lines from the center of the roof down to the center of the floor.
const DRAWN: XYZ[][] = [
  [[0.053, 0.5861, 0], [0.056, 0.58, 0.17], [0.062, 0.567, 0.27], [0.062, 0.545, 0.34], [0.04, 0.5, 0.367], [0.052, 0.35, 0.35], [0.082, 0.205, 0.32], [0.0712, 0.1704, 0]], // nose face
  [[0.15, 0.6542, 0], [0.15, 0.64, 0.215], [0.146, 0.625, 0.345], [0.135, 0.605, 0.49], [0.094, 0.508, 0.5084], [0.108, 0.345, 0.5], [0.142, 0.19, 0.47], [0.15, 0.166, 0]], // nose corner
  [[0.2401, 0.7015, 0], [0.25, 0.7, 0.25], [0.29, 0.7105, 0.43], [0.36, 0.7085, 0.742], [0.4, 0.518, 0.8094], [0.4, 0.335, 0.8], [0.4, 0.182, 0.77], [0.36, 0.16, 0]], // hood front
  [[0.756, 0.8291, 0], [0.756, 0.825, 0.32], [0.756, 0.813, 0.475], [0.756, 0.785, 0.758], [0.756, 0.53, 0.8505], [0.756, 0.335, 0.838], [0.756, 0.18, 0.812], [0.756, 0.1575, 0]], // front axle
  [[1.13, 0.8816, 0], [1.13, 0.875, 0.4], [1.13, 0.866, 0.525], [1.13, 0.8, 0.738], [1.13, 0.54, 0.8483], [1.13, 0.335, 0.822], [1.13, 0.18, 0.8], [1.13, 0.1575, 0]], // front arch end
  [[1.3573, 0.9043, 0], [1.475, 0.9035, 0.505], [1.505, 0.893, 0.56], [1.47, 0.812, 0.715], [1.45, 0.545, 0.7991], [1.45, 0.335, 0.77], [1.45, 0.18, 0.765], [1.45, 0.1575, 0]], // windshield base
  [[1.9408, 1.2097, 0], [2.03, 1.176, 0.362], [1.99, 0.9135, 0.597], [1.95, 0.815, 0.686], [1.92, 0.548, 0.741], [1.92, 0.335, 0.722], [1.92, 0.18, 0.728], [1.92, 0.1575, 0]], // roof start
  [[2.3122, 1.26, 0], [2.36, 1.203, 0.396], [2.35, 0.9135, 0.592], [2.35, 0.818, 0.704], [2.35, 0.548, 0.7859], [2.35, 0.335, 0.762], [2.35, 0.18, 0.758], [2.35, 0.1575, 0]], // roof end
  [[2.82, 1.1974, 0], [2.92, 1.125, 0.352], [2.9, 0.9135, 0.573], [2.9, 0.822, 0.742], [2.9, 0.545, 0.8493], [2.9, 0.335, 0.824], [2.9, 0.18, 0.8], [2.9, 0.1575, 0]], // rear roof
  [[3.3, 1.0803, 0], [3.3, 1.032, 0.428], [3.29, 0.912, 0.556], [3.276, 0.82, 0.752], [3.276, 0.542, 0.8505], [3.276, 0.335, 0.836], [3.276, 0.18, 0.806], [3.276, 0.1575, 0]], // rear axle
  [[3.8, 0.9685, 0], [3.68, 0.945, 0.5], [3.67, 0.9, 0.56], [3.65, 0.818, 0.735], [3.64, 0.542, 0.838], [3.64, 0.335, 0.822], [3.64, 0.18, 0.788], [3.64, 0.1575, 0]], // rear arch end
  [[4.0255, 0.9582, 0], [4.005, 0.946, 0.34], [3.965, 0.915, 0.48], [3.915, 0.828, 0.65], [3.88, 0.548, 0.7773], [3.88, 0.34, 0.755], [3.87, 0.185, 0.725], [3.88, 0.163, 0]], // tail top
  [[4.0081, 0.8545, 0], [3.998, 0.845, 0.34], [3.985, 0.828, 0.46], [3.985, 0.768, 0.61], [3.979, 0.56, 0.7047], [3.965, 0.345, 0.69], [3.945, 0.19, 0.655], [3.99, 0.168, 0]], // tail corner
  [[4.158, 0.6738, 0], [4.136, 0.668, 0.27], [4.112, 0.652, 0.38], [4.098, 0.62, 0.445], [4.094, 0.56, 0.462], [4.083, 0.35, 0.445], [4.04, 0.2, 0.42], [4.056, 0.1704, 0]], // tail face
]
// How sharp every point is: along its line, then across it. 0 is soft, 1 is a corner.
const ALONG = [
  [0.4, 0.4, 0.4, 0.4, 0.4, 0.4, 0.4, 0.4],
  [0, 0.3, 0.3, 0.3, 0.6, 0.3, 0.3, 0.3],
  [0, 0.6, 0.6, 0.6, 0.3, 0.18, 0.18, 0.18],
  [0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0],
  [1, 0.7, 0.7, 0.7, 0, 0.21, 0.21, 0.21],
  [0.1, 0.4, 0.4, 0.4, 0, 0.12, 0.12, 0.12],
  [0, 0, 0, 0, 0.2, 0, 0, 0],
  [0, 0.2, 0.2, 0.2, 0.06, 0.06, 0.06, 0.06],
  [0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0],
  [1, 1, 1, 1, 0, 0.4, 0.4, 0.4],
  [1, 1, 1, 1, 0, 0.6, 0.6, 0.6],
  [0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6],
]
const ACROSS = [
  [0, 0, 0.2, 0.3, 0.2, 0.3, 0.8, 0],
  [0, 0, 0.3, 0.4, 0.2, 0.3, 0.8, 0],
  [0, 0, 0.5, 0.6, 0.1, 0.2, 0.8, 0],
  [0, 0, 0.5, 0.5, 0, 0.1, 0.8, 0],
  [0, 0.1, 0.5, 0.4, 0, 0.1, 0.8, 0],
  [0, 0.5, 0.6, 0.3, 0, 0.2, 0.8, 0],
  [0, 0.6, 0.7, 0.3, 0, 0.2, 0.8, 0],
  [0, 0.6, 0.7, 0.3, 0, 0.2, 0.8, 0],
  [0, 0.6, 0.7, 0.4, 0, 0.1, 0.8, 0],
  [0, 0.5, 0.5, 0.5, 0, 0.1, 0.8, 0],
  [0, 0.4, 0.3, 0.5, 0, 0.1, 0.8, 0],
  [0, 0.3, 0.3, 0.6, 0.1, 0.2, 0.8, 0],
  [0, 0.2, 0.2, 0.6, 0.2, 0.3, 0.8, 0],
  [0, 0, 0.2, 0.4, 0.2, 0.3, 0.8, 0],
]

/** The drawn coupe's own sizes, in meters: what the tables above are measured on. */
const BASE = { front: 0.756, wheelbase: 2.52, rear: 0.882, ride: 0.1575, body: 0.756, cabin: 0.3465, cabinWidth: 1.197 }
const LAST = DRAWN.length - 1

// ── Anchors ──────────────────────────────────────────────────────────────

/** The line and the cut each anchor sits on. */
const SEAT: Record<BodyKey, [row: number, cut: number]> = {
  windshieldFoot: [ROOF_EDGE, 5], windshieldTop: [ROOF_EDGE, 6], rearWindowTop: [ROOF_EDGE, 8], rearWindowFoot: [ROOF_EDGE, 10],
  shoulderFront: [SHOULDER, 3], shoulderMiddle: [SHOULDER, 6], shoulderRear: [SHOULDER, 9],
  tuckFront: [TUCK, 1], tuckMiddle: [TUCK, 6], tuckRear: [TUCK, 12],
}
const PLAN_CUT: Record<PlanKey, number> = { front: 1, middle: 6, rear: 12 }
/** Between which cuts a line follows its anchors. Without ends, the whole line does. */
const REACH: { row: number; from?: number; to?: number }[] = [{ row: ROOF_EDGE, from: 2, to: 12 }, { row: SHOULDER, from: 0, to: 13 }, { row: TUCK }]

/** Round as drawn, per anchor. */
export const BODY_ROUND: Record<BodyKey, number> = {
  windshieldFoot: 5, windshieldTop: 4, rearWindowTop: 4, rearWindowFoot: 6, shoulderFront: 5, shoulderMiddle: 7, shoulderRear: 5, tuckFront: 7, tuckMiddle: 8, tuckRear: 7,
}

export type BodyControl = `${BodyKey}:${'x' | 'y' | 'z' | 'round'}` | `${PlanKey}Y`
/** Moves from where the other sliders put the anchor, in centimeters (back, up and out are positive); round from 0 to 10. */
export type BodyEdits = Partial<Record<BodyControl, number>>

type Span = [min: number, max: number]
const CM: Record<BodyKey, { x: Span; y: Span; z: Span }> = {
  windshieldFoot: { x: [-12, 12], y: [-2, 3], z: [-6, 4] },
  windshieldTop: { x: [-15, 15], y: [-5, 3], z: [-8, 8] },
  rearWindowTop: { x: [-20, 15], y: [-6, 3], z: [-10, 8] },
  rearWindowFoot: { x: [-20, 10], y: [-4, 2], z: [-8, 4] },
  shoulderFront: { x: [-20, 20], y: [-6, 2], z: [-5, 5] },
  shoulderMiddle: { x: [-25, 25], y: [-7, 5], z: [-5, 3] },
  shoulderRear: { x: [-20, 20], y: [-6, 5], z: [-6, 6] },
  tuckFront: { x: [-3, 8], y: [-8, 8], z: [-14, 0] },
  tuckMiddle: { x: [-25, 25], y: [-10, 6], z: [-12, 0] },
  tuckRear: { x: [-8, 4], y: [-8, 10], z: [-16, 2] },
}
const PLAN_CM: Record<PlanKey, Span> = { front: [-8, 6], middle: [-7, 12], rear: [-10, 8] }
/** Slider range per control. */
export const BODY_RANGE = Object.fromEntries([
  ...BODY_KEYS.flatMap((k) => [
    ...(['x', 'y', 'z'] as const).map((axis) => [`${k}:${axis}`, { min: CM[k][axis][0], max: CM[k][axis][1], step: 1 }]),
    [`${k}:round`, { min: 0, max: 10, step: 1 }],
  ]),
  ...PLAN_KEYS.map((k) => [`${k}Y`, { min: PLAN_CM[k][0], max: PLAN_CM[k][1], step: 1 }]),
]) as Record<BodyControl, { min: number; max: number; step: number }>

/** A side point goes out until it reaches the body width: the most centimeters its slider allows. */
const outStop = (k: BodyKey, auto: XYZ[][], half: number) => {
  const [row, cut] = SEAT[k]
  return Math.max(0, Math.min(CM[k].z[1], Math.floor((half - auto[cut][row][2]) * 100 + 1e-6)))
}
export const bodyStop = (car: Car, plain: Body, k: BodyKey) => outStop(k, plain.grid, car.sizes.bodyWidth / 2)

// ── Where the sliders and the side points put the grid ───────────────────

/** What the grid is worked out from, besides the car. */
export interface Outlines {
  /** The side outline, nose to tail. */
  side: Point[]
  /** The edge of the body from above. */
  top: TopPoint[]
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t
/** Share of the way from a to b. */
const share = (v: number, a: number, b: number) => (v - a) / (b - a)

function heightAt(side: Point[], x: number): number {
  let y = -Infinity
  for (let i = 1; i < side.length; i++) {
    const [a, b] = [side[i - 1], side[i]]
    if (x < Math.min(a.x, b.x) || x > Math.max(a.x, b.x)) continue
    y = Math.max(y, a.x === b.x ? Math.max(a.y, b.y) : a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x))
  }
  return y
}

/** How much of the center line's own moves each line takes along, per cut: roof edge, window base, shoulder. */
const FOLLOW_X: Record<number, readonly [number, number, number]> = { 5: [1, 0.8, 0], 6: [1, 0, 0], 7: [1, 0, 0], 8: [1, 0, 0], 9: [1, 0, 0], 10: [1, 0.5, 0] }
const FOLLOW_ENDS = [1, 0.7, 0.3] as const
/** How much a low roofline pushes the window base and the shoulder down, behind the doors. */
const PUSH: Record<number, readonly [number, number]> = { 9: [0.5, 0.2], 10: [0.8, 0.4] }
/** How much of the cabin width, against the body width, the roof edge and window base follow. */
const CABIN = [0, 0, 0, 0.3, 0.6, 1, 1, 1, 1, 1, 1, 0.5, 0, 0]

const planOf = (car: Car) => coupePlan(coupeParams(car))

function autoGrid(car: Car, { side, top }: Outlines): XYZ[][] {
  const { points: p, sizes: s } = car
  const plan = car.plan ?? planOf(car)
  const front = s.frontAxleX
  const rear = front + s.wheelbase
  const length = p.rearBumper.x
  const bodyHeight = s.beltline - s.rideHeight
  const cabinHeight = p.roofEnd.y - s.beltline
  const [axle, belt] = [BASE.front + BASE.wheelbase, BASE.ride + BASE.body]
  const X = (x: number) => (x <= BASE.front ? (x / BASE.front) * front : x <= axle ? front + ((x - BASE.front) / BASE.wheelbase) * s.wheelbase : rear + ((x - axle) / BASE.rear) * (length - rear))
  const Y = (y: number) => (y <= belt ? s.rideHeight + ((y - BASE.ride) / BASE.body) * bodyHeight : s.beltline + ((y - belt) / BASE.cabin) * cabinHeight)
  const G = DRAWN.map((cut) => cut.map(([x, y, z]): XYZ => [X(x), Y(y), z]))
  const auto = G.map((cut) => [cut[CENTER][0], cut[CENTER][1]])
  const drawnX = (cut: number, row: number) => X(DRAWN[cut][row][0])

  // Center line: the side points themselves, and the outline between them.
  const at: [cut: number, x: number, y?: number][] = [[-1, 0], [2, p.hoodFront.x, p.hoodFront.y], [5, p.cowl.x, p.cowl.y], [6, p.roofStart.x, p.roofStart.y], [7, p.roofEnd.x, p.roofEnd.y], [11, p.tailTop.x, p.tailTop.y], [12, p.tailCut.x, p.tailCut.y], [13, p.rearBumper.x, p.rearBumper.y]]
  const moved = (cut: number, x: number) => (cut < 0 ? 0 : x - auto[cut][0])
  at.forEach(([cut, x, y], i) => {
    if (y !== undefined) G[cut][CENTER] = [x, y, 0]
    const next = at[i + 1]
    if (!next) return
    const x0 = cut < 0 ? 0 : auto[cut][0]
    for (let c = cut + 1; c < next[0]; c++) {
      const cx = auto[c][0] + mix(moved(cut, x), moved(next[0], next[1]), share(auto[c][0], x0, auto[next[0]][0]))
      G[c][CENTER] = [cx, heightAt(side, cx), 0]
    }
  })

  // Floor: from one chin to the other.
  const chin = (cut: number, by: number, point: Point, inner: number) => {
    G[cut][BOTTOM] = [point.x, point.y, 0]
    const drawn = share(DRAWN[by][BOTTOM][0], DRAWN[cut][BOTTOM][0], DRAWN[inner][BOTTOM][0])
    const y = share(DRAWN[by][BOTTOM][1], DRAWN[cut][BOTTOM][1], DRAWN[inner][BOTTOM][1])
    G[by][BOTTOM] = [mix(point.x, G[inner][BOTTOM][0], drawn), mix(point.y, G[inner][BOTTOM][1], y), 0]
  }
  const chins = [p.frontChin.x - G[0][BOTTOM][0], p.rearChin.x - G[LAST][BOTTOM][0]]
  chin(0, 1, p.frontChin, 2)
  chin(LAST, 12, p.rearChin, 11)

  // Widest line: the edge seen from above, on its three anchors.
  const wide = (c: number) => G[c][WIDEST]
  const corner = [plan.front.x - wide(1)[0], plan.rear.x - wide(12)[0]]
  const doors = plan.middle.x - wide(6)[0]
  const tire = rear + s.wheelDiameter / 2
  const old = DRAWN.map((cut) => cut[WIDEST][0])
  wide(0)[0] = plan.front.x * share(old[0], 0, old[1])
  wide(1)[0] = plan.front.x
  for (const [c, k] of [[4, 0.26], [5, 0.74], [6, 1], [7, 0.74], [8, 0.26]]) wide(c)[0] += doors * k
  wide(11)[0] = mix(tire, plan.rear.x, share(old[11], axle + 0.315, old[12]))
  wide(12)[0] = plan.rear.x
  wide(LAST)[0] = mix(plan.rear.x, length, share(old[LAST], old[12], BASE.front + BASE.wheelbase + BASE.rear))

  G.forEach((cut, c) => {
    const drawn = DRAWN[c]
    const z = halfWidthAt(top, wide(c)[0])
    wide(c)[2] = z
    const ratio = z / drawn[WIDEST][2]
    const cabin = mix(ratio, s.cabinWidth / BASE.cabinWidth, CABIN[c])
    cut[ROOF_EDGE][2] *= cabin
    cut[WINDOW_BASE][2] *= cabin
    cut[SHOULDER][2] = mix(cut[WINDOW_BASE][2], z, share(drawn[SHOULDER][2], drawn[WINDOW_BASE][2], drawn[WIDEST][2]))
    cut[TUCK][2] *= ratio
    cut[SILL][2] *= ratio

    // Along: with the center line above, with the corners and the chins below.
    const dx = cut[CENTER][0] - auto[c][0]
    const follow = FOLLOW_X[c] ?? (c < 2 ? [0, 0, 0] : FOLLOW_ENDS)
    follow.forEach((k, i) => (cut[ROOF_EDGE + i][0] += dx * k))
    const near = [1 - c, c - 12].map((d) => (d === 0 ? 1 : d === 1 ? 0.45 : 0)) // the corner cut and the face in front of it
    const e = near[0] ? 0 : near[1] ? 1 : -1
    if (e >= 0) {
      ;[0.3, 0.3, 0.6, 0, 1, 0.8].forEach((k, i) => (cut[ROOF_EDGE + i][0] += corner[e] * near[e] * k))
      const low = near[e] === 1 ? 0.3 : 0.8
      cut[SILL][0] += chins[e] * low
      cut[TUCK][0] += chins[e] * low * 0.45
    }

    // Up: at the ends everything keeps its share of the height; over the hood and the
    // tail the upper lines do; along the cabin they stay on the beltline.
    const [mid, high, floor] = [cut[WIDEST][1], cut[CENTER][1], cut[BOTTOM][1]]
    if (c < 2 || c > 11) for (let r = ROOF_EDGE; r < BOTTOM; r++) cut[r][1] = mix(floor, high, share(drawn[r][1], drawn[BOTTOM][1], drawn[CENTER][1]))
    else if (c < 6 || c === 11) for (let r = ROOF_EDGE; r < WIDEST; r++) cut[r][1] = mix(mid, high, share(drawn[r][1], drawn[WIDEST][1], drawn[CENTER][1]))
    else {
      const down = Math.min(0, high - auto[c][1])
      const push = PUSH[c] ?? [0, 0]
      cut[WINDOW_BASE][1] += down * push[0]
      cut[SHOULDER][1] += down * push[1]
      cut[ROOF_EDGE][1] = mix(cut[WINDOW_BASE][1], high, share(drawn[ROOF_EDGE][1], drawn[WINDOW_BASE][1], drawn[CENTER][1]))
    }
  })
  // The lower lines at the tail top follow the tail corner, so they never run backward to it.
  for (const r of [TUCK, SILL]) {
    const [from, to] = [drawnX(10, r), drawnX(12, r)]
    G[11][r][0] += (G[12][r][0] - to) * share(drawnX(11, r), from, to)
  }
  G[11][SHOULDER][0] = Math.min(G[11][SHOULDER][0], G[12][SHOULDER][0])
  return G
}

// ── Moving the anchors ───────────────────────────────────────────────────

/** Full at each stop, fading smoothly to the next one. */
function ease(cut: number, stops: number[], values: number[]): number {
  if (cut <= stops[0]) return values[0]
  const i = stops.findIndex((s) => s >= cut)
  if (i < 0) return values[values.length - 1]
  const u = share(cut, stops[i - 1], stops[i])
  return mix(values[i - 1], values[i], u * u * (3 - 2 * u))
}

/** What every line does at one cut while its anchors move by `by`. */
function spread(row: number, from: number | undefined, to: number | undefined, by: (k: BodyKey) => number): (cut: number) => number {
  const keys = BODY_KEYS.filter((k) => SEAT[k][0] === row)
  const stops = [...(from === undefined ? [] : [from]), ...keys.map((k) => SEAT[k][1]), ...(to === undefined ? [] : [to])]
  const values = [...(from === undefined ? [] : [0]), ...keys.map(by), ...(to === undefined ? [] : [0])]
  return (cut) => ease(cut, stops, values)
}

/** Copies the grid with the anchors moved. `by` in meters. */
function moveGrid(auto: XYZ[][], by: Record<BodyKey, XYZ>, widest: Record<PlanKey, number>): XYZ[][] {
  const G = auto.map((cut) => cut.map((p): XYZ => [...p]))
  for (const { row, from, to } of REACH) {
    const d = [0, 1, 2].map((axis) => spread(row, from, to, (k) => by[k][axis]))
    G.forEach((cut, c) => {
      const [x, y, z] = d.map((f) => f(c))
      const add = (r: number, kx: number, ky: number, kz: number) => {
        cut[r][0] += x * kx
        cut[r][1] += y * ky
        cut[r][2] += z * kz
      }
      add(row, 1, 1, 1)
      if (row === TUCK) add(SILL, 0.5, 0, 1) // the sill follows, so the tuck never leaves a groove
      if (row === ROOF_EDGE) {
        const foot = c === 5 || c === 10 // the window base goes with the glass that stands on it
        const next = c === 4 || c === 11
        add(WINDOW_BASE, foot ? 0.8 : 0, foot ? 0.8 : next ? 0.4 : 0, foot || next ? 0.5 : 0.15)
      }
    })
  }
  const stops = PLAN_KEYS.map((k) => PLAN_CUT[k])
  const lift = PLAN_KEYS.map((k) => widest[k])
  G.forEach((cut, c) => (cut[WIDEST][1] += ease(c, stops, lift)))
  return G
}

// ── Lines ────────────────────────────────────────────────────────────────

/** Steps drawn between two cuts, and between two lines. */
const STEPS = 10
const clamp = (v: number) => Math.min(1, Math.max(0, v))

/** Through every point without a bump in between; sharp 1 turns a joint into a corner. */
function curve(p: readonly XYZ[], along: number[], sharp: readonly number[], steps: number): XYZ[] {
  const n = p.length
  const h = Array.from({ length: n - 1 }, (_, i) => along[i + 1] - along[i])
  const chord = h.map((d, i) => [0, 1, 2].map((a) => (p[i + 1][a] - p[i][a]) / d))
  const slope = p.map((_, i) => {
    if (i === 0) return chord[0]
    if (i === n - 1) return chord[n - 2]
    const [w1, w2] = [2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]]
    return [0, 1, 2].map((a) => (chord[i - 1][a] * chord[i][a] > 0 ? (w1 + w2) / (w1 / chord[i - 1][a] + w2 / chord[i][a]) : 0))
  })
  const out: XYZ[] = [[...p[0]]]
  for (let i = 0; i < n - 1; i++)
    for (let k = 1; k <= steps; k++) {
      const t = k / steps
      const [t2, t3] = [t * t, t * t * t]
      const [b0, b1, b2, b3] = [2 * t3 - 3 * t2 + 1, t3 - 2 * t2 + t, 3 * t2 - 2 * t3, t3 - t2]
      const v = (a: number) => b0 * p[i][a] + b1 * h[i] * mix(slope[i][a], chord[i][a], sharp[i]) + b2 * p[i + 1][a] + b3 * h[i] * mix(slope[i + 1][a], chord[i][a], sharp[i + 1])
      out.push([v(0), v(1), v(2)])
    }
  return out
}

const distances = (p: readonly XYZ[], measure: (a: XYZ, b: XYZ) => number) => {
  const out = [0]
  for (let i = 1; i < p.length; i++) out.push(out[i - 1] + Math.max(1e-3, measure(p[i - 1], p[i])))
  return out
}
const far = (a: XYZ, b: XYZ) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])

/** The body as a grid: `grid[cut][line]`, how sharp each point is along and across, and the lines drawn through it. */
export interface Body {
  grid: XYZ[][]
  /** 0 soft, 1 a corner: along the line, and across it. */
  along: number[][]
  across: number[][]
  /** `lines[line]`, ten steps from cut to cut. */
  lines: XYZ[][]
}

function drawGrid(grid: XYZ[][], sharper: (row: number, cut: number) => number): Body {
  const along = ALONG.map((cut, c) => cut.map((v, r) => clamp(v + sharper(r, c))))
  const across = ACROSS.map((cut, c) => cut.map((v, r) => clamp(v + sharper(r, c))))
  const lines = ROWS.map((_, r) => {
    const p = grid.map((cut) => cut[r])
    return curve(p, distances(p, far), along.map((cut) => cut[r]), STEPS)
  })
  return { grid, along, across, lines }
}

/** The ten body anchors and the height of the widest line, where the sliders say. */
export function placeBody(car: Car, outlines: Outlines, edits: BodyEdits = {}): { body: Record<BodyKey, BodyPoint>; widestY: Record<PlanKey, number> } {
  const auto = autoGrid(car, outlines)
  const cm = (k: BodyControl) => (edits[k] ?? 0) / 100
  const body = Object.fromEntries(
    BODY_KEYS.map((k) => {
      const [row, cut] = SEAT[k]
      const [x, y, z] = auto[cut][row]
      return [k, { x: x + cm(`${k}:x`), y: y + cm(`${k}:y`), z: z + Math.min(cm(`${k}:z`), outStop(k, auto, car.sizes.bodyWidth / 2) / 100), round: edits[`${k}:round`] ?? BODY_ROUND[k] }]
    }),
  ) as Record<BodyKey, BodyPoint>
  const widestY = Object.fromEntries(PLAN_KEYS.map((k) => [k, auto[PLAN_CUT[k]][WIDEST][1] + cm(`${k}Y`)])) as Record<PlanKey, number>
  return { body, widestY }
}

/** The same car with one body control at another value. */
export function withControl(car: Car, plain: Body, k: BodyControl, v: number): Car {
  const [key, axis] = k.split(':') as [BodyKey, 'x' | 'y' | 'z' | 'round' | undefined]
  if (!axis) {
    const p = PLAN_KEYS.find((name) => k === `${name}Y`)!
    return { ...car, plan: { ...car.plan!, [p]: { ...car.plan![p], y: plain.grid[PLAN_CUT[p]][WIDEST][1] + v / 100 } } }
  }
  const [row, cut] = SEAT[key]
  const at = axis === 'z' ? Math.min(v, bodyStop(car, plain, key)) : v
  const to = axis === 'round' ? v : plain.grid[cut][row][{ x: 0, y: 1, z: 2 }[axis]] + at / 100
  return { ...car, body: { ...car.body!, [key]: { ...car.body![key], [axis]: to } } }
}

const NEAR = 2e-4 // the JSON is rounded to 0.1 mm

/** How far each anchor sits from where the sliders put it, in meters. */
function moves(car: Car, auto: XYZ[][]) {
  const off = (v: number | undefined, from: number) => (v === undefined || Math.abs(v - from) < NEAR ? 0 : v - from)
  const by = Object.fromEntries(
    BODY_KEYS.map((k) => {
      const [row, cut] = SEAT[k]
      const p = car.body?.[k]
      return [k, [off(p?.x, auto[cut][row][0]), off(p?.y, auto[cut][row][1]), off(p?.z, auto[cut][row][2])]]
    }),
  ) as Record<BodyKey, XYZ>
  const widest = Object.fromEntries(PLAN_KEYS.map((k) => [k, off(car.plan?.[k].y, auto[PLAN_CUT[k]][WIDEST][1])])) as Record<PlanKey, number>
  const soft = Object.fromEntries(BODY_KEYS.map((k) => [k, (car.body?.[k].round ?? BODY_ROUND[k]) - BODY_ROUND[k]])) as Record<BodyKey, number>
  return { by, widest, soft }
}

/** Anchors a coupe can't have: further out than their own sliders go. */
export function bodyOutOfRange(car: Car, outlines: Outlines): string[] {
  const { by, widest } = moves(car, autoGrid(car, outlines))
  const outside = (m: number, [min, max]: Span) => m * 100 < min - 0.05 || m * 100 > max + 0.05
  return [
    ...BODY_KEYS.filter((k) => (['x', 'y', 'z'] as const).some((axis, i) => outside(by[k][i], CM[k][axis]))),
    ...PLAN_KEYS.filter((k) => outside(widest[k], PLAN_CM[k])),
  ]
}

/** The car's grid and lines. `plain` is the same car with its body anchors where the sliders put them; the same object when none has moved. */
export const drawBody = (car: Car, outlines: Outlines) => moveBody(car, drawGrid(autoGrid(car, outlines), () => 0))

/** The same, when only the body anchors changed: `plain` is already known. */
export function moveBody(car: Car, plain: Body): { body: Body; plain: Body } {
  const auto = plain.grid
  const { by, widest, soft } = moves(car, auto)
  const still = Object.values(by).every((v) => v.every((d) => d === 0)) && Object.values(widest).every((d) => d === 0) && Object.values(soft).every((d) => d === 0)
  if (still) return { body: plain, plain }
  const sharper = Object.fromEntries(REACH.map(({ row, from, to }) => [row, spread(row, from, to, (k) => -soft[k] / 10)])) as Record<number, (cut: number) => number>
  const half = car.sizes.bodyWidth / 2
  const grid = moveGrid(auto, by, widest)
  for (const cut of grid) for (const p of cut) p[2] = Math.min(p[2], half) // between two anchors nothing passes the body width either
  return { body: drawGrid(grid, (r, c) => sharper[r]?.(c) ?? 0), plain }
}

// ── Skin ─────────────────────────────────────────────────────────────────

/** The surface between the lines: `skin[step along][step down]`. */
export function skinOf(body: Body): XYZ[][] {
  const known = skins.get(body)
  if (known) return known
  const out = stretch(body)
  skins.set(body, out)
  return out
}
const skins = new WeakMap<Body, XYZ[][]>()

function stretch({ lines, across }: Body): XYZ[][] {
  const mirror = ([x, y, z]: XYZ): XYZ => [x, y, -z]
  const measure = (a: XYZ, b: XYZ) => Math.sqrt(Math.hypot(b[1] - a[1], b[2] - a[2]))
  return lines[0].map((_, i) => {
    const cut = lines.map((l) => l[i])
    const c = Math.min(LAST - 1, Math.floor(i / STEPS))
    const sharp = ROWS.map((_, r) => mix(across[c][r], across[c + 1][r], i / STEPS - c))
    // Two lines of the other side on each end, so the slope at the center is the car's own.
    const full = [mirror(cut[2]), mirror(cut[1]), ...cut, mirror(cut[6]), mirror(cut[5])]
    const all = [sharp[2], sharp[1], ...sharp, sharp[6], sharp[5]]
    return curve(full, distances(full, measure), all, STEPS).slice(2 * STEPS, 9 * STEPS + 1)
  })
}

// ── Moving what was drawn before the anchors ─────────────────────────────

/** Where a line passes one x, and how far it moved there. */
function shiftAt(from: XYZ[], to: XYZ[], x: number): { at: XYZ; by: XYZ } {
  let i = 1
  while (i < from.length - 1 && from[i][0] < x) i++
  const t = clamp(share(x, from[i - 1][0], from[i][0]) || 0)
  const at = [0, 1, 2].map((a) => mix(from[i - 1][a], from[i][a], t)) as XYZ
  return { at, by: [0, 1, 2].map((a) => mix(to[i - 1][a], to[i][a], t) - at[a]) as XYZ }
}

/** The glass and the roof from above, following the roof edge and the window base. */
export function moveTop(top: TopView, { body, plain }: { body: Body; plain: Body }): TopView {
  if (body === plain) return top
  const along = (row: number) => (pts: TopPoint[]) =>
    pts.map((p): TopPoint => {
      const { at, by } = shiftAt(plain.lines[row], body.lines[row], p.x)
      const k = Math.min(1.1, p.z / (at[2] || 1)) // the center of the glass stays with the side view
      return { x: p.x + by[0] * k * k, z: Math.max(0, p.z + by[2] * k) }
    })
  const [base, edge] = [along(WINDOW_BASE), along(ROOF_EDGE)]
  return {
    body: top.body,
    cabin: base(top.cabin),
    roof: edge(top.roof),
    windshield: { base: base(top.windshield.base), top: edge(top.windshield.top) },
    rearWindow: { base: base(top.rearWindow.base), top: edge(top.rearWindow.top) },
  }
}

/** A point of the side windows, between the window base and the roof edge. */
export function moveWindow(p: Point, { body, plain }: { body: Body; plain: Body }): Point {
  if (body === plain) return p
  const [low, high] = [WINDOW_BASE, ROOF_EDGE].map((r) => shiftAt(plain.lines[r], body.lines[r], p.x))
  const t = clamp(share(p.y, low.at[1], Math.max(low.at[1] + 0.02, high.at[1])))
  return { x: p.x + mix(low.by[0], high.by[0], t), y: p.y + mix(low.by[1], high.by[1], t) }
}

// ── Reading it back, for the checks ──────────────────────────────────────

/** Lines that crossed, by name. Read between the hood front and the tail top, where all eight exist. */
export function crossedLines({ lines }: Body): string[] {
  const out = new Set<string>()
  const [hood, glass0, glass1, tail] = [2.5, 6, 10, 10.8].map((c) => Math.round(c * STEPS))
  const gap = (a: number, b: number, axis: 1 | 2, from: number, to: number) => {
    let least = Infinity
    for (let i = from; i < to; i++) least = Math.min(least, lines[a][i][axis] - lines[b][i][axis])
    return least
  }
  const need = (what: string, least: number, by: number) => {
    if (least < by) out.add(what)
  }
  const [y, z] = [1, 2] as const
  need('roof edge and window base', gap(WINDOW_BASE, ROOF_EDGE, z, glass0, glass1), 0.01)
  need('roof edge and window base', gap(ROOF_EDGE, WINDOW_BASE, y, glass0 + 5, glass1), 0.01)
  need('roof edge and center line', gap(CENTER, ROOF_EDGE, y, glass0 + 1, glass1), 0)
  need('window base and shoulder', gap(SHOULDER, WINDOW_BASE, z, hood, tail), 0.01)
  need('window base and shoulder', gap(WINDOW_BASE, SHOULDER, y, hood + 5, tail), 0.005)
  need('shoulder and body edge', gap(WIDEST, SHOULDER, z, hood, tail), 0)
  need('shoulder and body edge', gap(SHOULDER, WIDEST, y, hood, tail), 0.03)
  need('body edge and lower body', gap(WIDEST, TUCK, z, hood, tail), 0)
  need('body edge and lower body', gap(WIDEST, TUCK, y, hood, tail), 0.05)
  need('lower body and sill', gap(TUCK, SILL, y, hood, tail), 0.03)
  return [...out]
}

/** How deep the lower tuck cuts in behind the sill, meters. Zero or less is no groove. */
export const groove = ({ lines }: Body) => Math.max(...lines[TUCK].map((p, i) => lines[SILL][i][2] - p[2]))
