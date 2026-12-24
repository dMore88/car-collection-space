// The coupe's base drawing. Unlike Muscle and SUV (averaged references), the
// coupe starts from one drawn car: the drawing holds the character, sliders only
// stretch the distances between its points, and line styles only bend the lines.
//
// Drawing space: centimeters on the original sheet, x from the front bumper,
// y from the ground. `warp` takes any point of the sheet to real meters under
// the current proportions; wheels are placed on top and stay round.

import { UNIT_M, unitsToM, type Point } from '../../core'
import type { Bezier, Check, Geometry, LabHardpoints, Params, Shape } from './model'

export type LineStyle = 'straight' | 'soft' | 'curved'
export type LinePart = 'nose' | 'hood' | 'windshield' | 'roof' | 'tail'
export type Corners = 'sharp' | 'rounded'
export interface Lines extends Record<LinePart, LineStyle> {
  corners: Corners
}

export const LINE_PARTS: { key: LinePart; label: string }[] = [
  { key: 'nose', label: 'Nose' },
  { key: 'hood', label: 'Hood' },
  { key: 'windshield', label: 'Windshield' },
  { key: 'roof', label: 'Roof to tail' },
  { key: 'tail', label: 'Tail' },
]
export const LINE_STYLES: LineStyle[] = ['straight', 'soft', 'curved']
export const DEFAULT_LINES: Lines = { nose: 'soft', hood: 'soft', windshield: 'soft', roof: 'soft', tail: 'soft', corners: 'sharp' }

/** Default proportions in wheel units: the default wheel is exactly one unit. */
export const COUPE_UNITS: Record<keyof Params, number> = {
  wheelbase: 4,
  frontOverhang: 1.2,
  rearOverhang: 1.4,
  rideHeight: 0.25,
  bodyHeight: 1.2,
  cabinHeight: 0.55,
  width: 2.7,
  wheelDiameter: 1,
}

/** Editor range and step per slider, wheel units. */
export const COUPE_RANGE: Record<keyof Params, { min: number; max: number; step: number }> = {
  wheelbase: { min: 3, max: 5.5, step: 0.1 },
  frontOverhang: { min: 0.6, max: 1.9, step: 0.1 },
  rearOverhang: { min: 0.6, max: 1.9, step: 0.1 },
  rideHeight: { min: 0.1, max: 0.5, step: 0.05 },
  bodyHeight: { min: 0.9, max: 1.5, step: 0.1 },
  cabinHeight: { min: 0.4, max: 0.9, step: 0.05 },
  width: { min: 2.2, max: 3.4, step: 0.1 },
  wheelDiameter: { min: 0.8, max: 1.4, step: 0.1 },
}

export const paramsFromUnits = (u: Record<keyof Params, number>) =>
  Object.fromEntries(Object.entries(u).map(([k, v]) => [k, unitsToM(v)])) as unknown as Params

// ── Sheet → meters ───────────────────────────────────────────────────────

const SHEET = { front: 85, wheelbase: 285, rear: 101.2, ride: 16, belt: 98, roof: 135.2, halfWidth: 93 }
const REAR_AXLE = SHEET.front + SHEET.wheelbase
export const SHEET_LENGTH = REAR_AXLE + SHEET.rear

const sheetU = (x: number) =>
  x <= SHEET.front ? x / SHEET.front : x <= REAR_AXLE ? 1 + (x - SHEET.front) / SHEET.wheelbase : 2 + (x - REAR_AXLE) / SHEET.rear
const sheetV = (y: number) =>
  y <= SHEET.belt ? (y - SHEET.ride) / (SHEET.belt - SHEET.ride) : 1 + (y - SHEET.belt) / (SHEET.roof - SHEET.belt)

export interface Warp {
  x: (x: number) => number
  y: (y: number) => number
  /** Front and rear views: distance from the center line. */
  z: (z: number) => number
}

export function warp(p: Params): Warp {
  return {
    x: (x) => {
      const u = sheetU(x)
      return u <= 1 ? u * p.frontOverhang : u <= 2 ? p.frontOverhang + (u - 1) * p.wheelbase : p.frontOverhang + p.wheelbase + (u - 2) * p.rearOverhang
    },
    y: (y) => {
      const v = sheetV(y)
      return v <= 1 ? p.rideHeight + v * p.bodyHeight : p.rideHeight + p.bodyHeight + (v - 1) * p.cabinHeight
    },
    z: (z) => (z / SHEET.halfWidth) * (p.width / 2),
  }
}

// ── Outline ──────────────────────────────────────────────────────────────

type XY = [number, number]
/** A line [a, b] or a cubic [a, handle, handle, b]. */
type Seg = [XY, XY] | [XY, XY, XY, XY]

// Points every line style shares: styles bend lines, they never move a point.
const FRONT_LOW: XY = [8, 17.4]
const NOSE: XY = [0, 54]
const HOOD_FRONT: XY = [27, 75]
const COWL: XY = [153, 97]
const ROOF_START: XY = [219, 129.8]
const ROOF_TOP: XY = [261, 135.2]
const TAIL_TOP: XY = [456, 102.8]
const REAR: XY = [471.2, 72]
const REAR_LOW: XY = [459.5, 17.4]
const DECK: XY = [397, 109.6]

const PARTS: Record<LinePart, Record<LineStyle, Seg[]>> = {
  nose: {
    straight: [[FRONT_LOW, NOSE], [NOSE, HOOD_FRONT]],
    soft: [[FRONT_LOW, [1.4, 41]], [[1.4, 41], NOSE], [NOSE, [8, 65.4]], [[8, 65.4], HOOD_FRONT]],
    curved: [[FRONT_LOW, [3, 26], [0, 40], NOSE], [NOSE, [0, 65], [11, 71], HOOD_FRONT]],
  },
  hood: {
    straight: [[HOOD_FRONT, COWL]],
    soft: [[HOOD_FRONT, [57, 85.6], [103, 92.8], COWL]],
    curved: [[HOOD_FRONT, [48, 89], [100, 96.4], COWL]],
  },
  windshield: {
    straight: [[COWL, ROOF_START]],
    soft: [[COWL, [175, 110], [197, 123.6], ROOF_START]],
    curved: [[COWL, [166, 112], [190, 125.4], ROOF_START]],
  },
  roof: {
    straight: [[ROOF_START, ROOF_TOP], [ROOF_TOP, TAIL_TOP]],
    soft: [[ROOF_START, [232, 133.4], [246, 135.2], ROOF_TOP], [ROOF_TOP, [297, 135.2], [349, 122.8], DECK], [DECK, [415, 104.8], [435, 102.8], TAIL_TOP]],
    curved: [[ROOF_START, [232, 133.4], [246, 135.2], ROOF_TOP], [ROOF_TOP, [325, 135.2], [402, 122], TAIL_TOP]],
  },
  tail: {
    straight: [[TAIL_TOP, REAR], [REAR, REAR_LOW]],
    soft: [[TAIL_TOP, [454, 91.6]], [[454, 91.6], [470.6, 74]], [[470.6, 74], [468.6, 44]], [[468.6, 44], REAR_LOW]],
    curved: [[TAIL_TOP, [465, 99], [471.2, 88], REAR], [REAR, [471.2, 50], [468, 30], REAR_LOW]],
  },
}

const lerp = (a: Point, b: Point, t: number): Point => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
const gap = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y)

function split(b: Bezier, t: number): [Bezier, Bezier] {
  const a1 = lerp(b.p0, b.c1, t)
  const m = lerp(b.c1, b.c2, t)
  const c2 = lerp(b.c2, b.p1, t)
  const a2 = lerp(a1, m, t)
  const c1 = lerp(m, c2, t)
  const p = lerp(a2, c1, t)
  return [{ p0: b.p0, c1: a1, c2: a2, p1: p }, { p0: p, c1, c2, p1: b.p1 }]
}

export interface OutlinePart {
  part: LinePart
  segments: Bezier[]
}

function rawParts(lines: Lines, w: Warp): OutlinePart[] {
  const at = ([x, y]: XY): Point => ({ x: w.x(x), y: w.y(y) })
  // Where two curves meet smoothly over an axle, both handles use the stretch at
  // the meeting point, so the joint can't kink when the two spans stretch apart.
  const handle = (h: XY, node: XY): Point => {
    if (node !== DECK) return at(h)
    const o = at(node)
    const e = at([node[0] + 1, node[1] + 1])
    return { x: o.x + (h[0] - node[0]) * (e.x - o.x), y: o.y + (h[1] - node[1]) * (e.y - o.y) }
  }
  return LINE_PARTS.map(({ key }) => ({
    part: key,
    segments: PARTS[key][lines[key]].map((s): Bezier => {
      if (s.length === 4) return { p0: at(s[0]), c1: handle(s[1], s[0]), c2: handle(s[2], s[3]), p1: at(s[3]) }
      const [a, b] = [at(s[0]), at(s[1])]
      return { p0: a, c1: lerp(a, b, 1 / 3), c2: lerp(a, b, 2 / 3), p1: b }
    }),
  }))
}

const CORNER_M: Record<Corners, number> = { sharp: 0.018, rounded: 0.075 }

/** Rounds every corner between segments; smooth joints pass through untouched. */
function roundCorners(parts: OutlinePart[], radius: number): OutlinePart[] {
  const flat = parts.flatMap((p) => p.segments.map((s) => ({ part: p.part, s })))
  const out: OutlinePart[] = parts.map((p) => ({ part: p.part, segments: [] }))
  const put = (part: LinePart, s: Bezier) => out.find((o) => o.part === part)!.segments.push(s)
  for (let i = 0; i < flat.length; i++) {
    const cur = flat[i]
    const next = flat[i + 1]
    if (!next) {
      put(cur.part, cur.s)
      break
    }
    const a = Math.atan2(cur.s.p1.y - cur.s.c2.y, cur.s.p1.x - cur.s.c2.x)
    const b = Math.atan2(next.s.c1.y - next.s.p0.y, next.s.c1.x - next.s.p0.x)
    const turn = Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a)))
    const la = gap(cur.s.p0, cur.s.p1)
    const lb = gap(next.s.p0, next.s.p1)
    const r = Math.min(radius, la * 0.4, lb * 0.4)
    if (turn < 0.05) {
      put(cur.part, cur.s)
      continue
    }
    const corner = cur.s.p1
    const [keep] = split(cur.s, 1 - r / la)
    const [, rest] = split(next.s, r / lb)
    put(cur.part, keep)
    put(next.part, { p0: keep.p1, c1: lerp(keep.p1, corner, 0.6), c2: lerp(rest.p0, corner, 0.6), p1: rest.p0 })
    flat[i + 1] = { part: next.part, s: rest }
  }
  return out
}

function sample(parts: OutlinePart[], n = 24): Point[] {
  const pts: Point[] = []
  for (const { segments } of parts)
    for (const b of segments)
      for (let k = pts.length ? 1 : 0; k <= n; k++) {
        const t = k / n
        const s = 1 - t
        const c = [s * s * s, 3 * s * s * t, 3 * s * t * t, t * t * t]
        pts.push({
          x: c[0] * b.p0.x + c[1] * b.c1.x + c[2] * b.c2.x + c[3] * b.p1.x,
          y: c[0] * b.p0.y + c[1] * b.c1.y + c[2] * b.c2.y + c[3] * b.p1.y,
        })
      }
  return pts
}

// ── Geometry ─────────────────────────────────────────────────────────────

const ARCH_GAP = 0.04 // tire → arch clearance, meters

export interface CoupeGeometry extends Geometry {
  lines: Lines
  /** The drawn outline, split by part, corners rounded. */
  parts: OutlinePart[]
}

/** The base drawing as normalized hardpoints, to compare it with real cars. */
export const COUPE_SHAPE: Shape = {
  nose: sheetV(NOSE[1]),
  hood: { u: sheetU(HOOD_FRONT[0]), v: sheetV(HOOD_FRONT[1]) },
  cowl: { u: sheetU(COWL[0]), v: sheetV(COWL[1]) },
  roofStart: sheetU(ROOF_START[0]),
  roofEnd: sheetU(ROOF_TOP[0]),
  tail: { u: sheetU(TAIL_TOP[0]), v: sheetV(TAIL_TOP[1]) },
  rear: sheetV(REAR[1]),
}

export function buildCoupe(p: Params, lines: Lines = DEFAULT_LINES): CoupeGeometry {
  const w = warp(p)
  const at = ([x, y]: XY): Point => ({ x: w.x(x), y: w.y(y) })
  const raw = rawParts(lines, w)
  const parts = roundCorners(raw, CORNER_M[lines.corners])
  const length = p.frontOverhang + p.wheelbase + p.rearOverhang
  const hardpoints: LabHardpoints = {
    frontBumper: at(NOSE),
    hoodFront: at(HOOD_FRONT),
    cowl: at(COWL),
    roofStart: at(ROOF_START),
    roofEnd: at(ROOF_TOP),
    tailTop: at(TAIL_TOP),
    rearBumper: at(REAR),
    beltline: p.rideHeight + p.bodyHeight,
    groundClearance: p.rideHeight,
    frontAxleX: p.frontOverhang,
    rearAxleX: p.frontOverhang + p.wheelbase,
    wheelbase: p.wheelbase,
    wheelDiameter: p.wheelDiameter,
    length,
    width: p.width,
    height: p.rideHeight + p.bodyHeight + p.cabinHeight,
  }
  return {
    params: p,
    shape: COUPE_SHAPE,
    hardpoints,
    outline: parts.flatMap((x) => x.segments),
    samples: sample(raw),
    window: [],
    belt: [],
    arch: { gap: ARCH_GAP },
    lines,
    parts,
  }
}

// ── Checks ───────────────────────────────────────────────────────────────

/** Parts of the drawing a failed check turns red. */
export type Mark = LinePart | 'arches' | 'sill' | 'wheels' | 'length' | 'width' | 'cabin'

export interface CoupeCheck extends Check {
  /** What the rule protects, in plain words. */
  why: string
  marks: Mark[]
}

const wheelsOf = (m: number) => `${(m / UNIT_M).toFixed(1)} wheels`

function minAbove(samples: Point[], x0: number, x1: number) {
  let y = Infinity
  for (const s of samples) if (s.x >= x0 && s.x <= x1) y = Math.min(y, s.y)
  return y
}

export function coupeChecks(g: Geometry, box: { length: number; width: number }): CoupeCheck[] {
  const h = g.hardpoints
  const p = g.params
  const drop = h.roofEnd.y - h.tailTop.y
  const run = h.tailTop.x - h.roofEnd.x
  const slope = (Math.atan2(drop, run) * 180) / Math.PI

  // One sweep: never rises after the roof, and only dips a little under the
  // straight roof → tail line. A trunk step would dip far more.
  let low = Infinity
  let rise = 0
  let dip = 0
  for (const s of g.samples) {
    if (s.x < h.roofEnd.x || s.x > h.tailTop.x || s.y < h.tailTop.y - 1e-6) continue
    rise = Math.max(rise, s.y - low)
    low = Math.min(low, s.y)
    dip = Math.max(dip, h.roofEnd.y - (drop * (s.x - h.roofEnd.x)) / run - s.y)
  }
  const dipShare = dip / drop
  const oneSweep = rise < 0.002 && dipShare <= 0.2

  const cabin = p.cabinHeight / h.height
  const R = p.wheelDiameter / 2 + g.arch.gap
  const archTop = p.wheelDiameter / 2 + R
  const cover = Math.min(...[h.frontAxleX, h.rearAxleX].map((x) => minAbove(g.samples, x - R * 0.7, x + R * 0.7))) - archTop
  const belowBelt = h.beltline - archTop
  const fender = Math.min(cover, belowBelt)
  const gapWheels = p.wheelbase - p.wheelDiameter

  return [
    {
      kind: 'signature', label: 'Roof falls to the tail in one sweep', marks: ['roof'],
      why: 'This line is what makes it a coupe. A small lip is fine, a trunk step is not.',
      pass: oneSweep, value: oneSweep ? 'one sweep' : 'step',
    },
    {
      kind: 'signature', label: 'Roof slope between 8° and 30°', marks: ['roof'],
      why: 'Flatter reads as a wagon, steeper reads as a hatchback.',
      pass: slope >= 8 && slope <= 30, value: `${slope.toFixed(1)}°`,
    },
    {
      kind: 'signature', label: 'Low cabin, up to 38% of the height', marks: ['cabin'],
      why: 'A taller cabin starts to look like a sedan or an SUV.',
      pass: cabin <= 0.38, value: `${Math.round(cabin * 100)}%`,
    },
    {
      kind: 'wheel', label: 'Body covers the wheels', marks: ['arches'],
      why: 'The wheel arches need at least 3 cm of body above them, or they cut through the hood.',
      pass: fender >= 0.03, value: `${Math.round(fender * 100)} cm`,
    },
    {
      kind: 'wheel', label: 'Body sits lower than the wheel tops', marks: ['sill'],
      why: 'Otherwise the car floats above its wheels.',
      pass: p.rideHeight < p.wheelDiameter - 0.05, value: `${Math.round((p.wheelDiameter - p.rideHeight) * 100)} cm`,
    },
    {
      kind: 'wheel', label: 'Room for a door between the wheels', marks: ['wheels'],
      why: 'At least 2 wheels of space between the front and rear tire.',
      pass: gapWheels >= 2 * UNIT_M - 1e-9, value: wheelsOf(gapWheels),
    },
    {
      kind: 'fit', label: `Length fits the display box (${wheelsOf(box.length)})`, marks: ['length', 'nose', 'tail'],
      why: 'The 1:64 model has to fit in a box 8 cm long.',
      pass: h.length <= box.length + 1e-9, value: wheelsOf(h.length),
    },
    {
      kind: 'fit', label: `Width fits the display box (${wheelsOf(box.width)})`, marks: ['width'],
      why: 'The 1:64 model has to fit in a box 5 cm wide.',
      pass: p.width <= box.width + 1e-9, value: wheelsOf(p.width),
    },
  ]
}
