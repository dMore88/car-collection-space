// The coupe's base drawing. Unlike Muscle and SUV (averaged references), the
// coupe starts from one drawn car: the drawing holds the character, sliders only
// stretch the distances between its points, and line styles only bend the lines.
//
// Drawing space: centimeters on the original sheet, x from the front bumper,
// y from the ground. `warp` takes any point of the sheet to real meters under
// the current proportions; wheels are placed on top and stay round.

import { UNIT_M, unitsToM, type Point } from '../../core'
import type { Bezier, Check, Geometry, LabHardpoints, Params, Shape } from './model'

/** The coupe adds its own cabin width to the shared proportions. */
export interface CoupeParams extends Params {
  /** Width of the cabin where the windows meet the body. */
  cabinWidth: number
}

export type LinePart = 'nose' | 'hood' | 'windshield' | 'roof' | 'tail'
export type LineKey = LinePart | 'cut' | 'corners'
/**
 * 0 = straight, 10 = curved; the drawing is 5. Every step bends the same way, out
 * from the straight line. `cut` is the notch under the tail lip (0 none, 10 deep),
 * `corners` goes from sharp to rounded, in all three views.
 */
export type Lines = Record<LineKey, number>
export const LINE_MAX = 10

export const LINE_PARTS: { key: LinePart; label: string }[] = [
  { key: 'nose', label: 'Nose' },
  { key: 'hood', label: 'Hood' },
  { key: 'windshield', label: 'Windshield' },
  { key: 'roof', label: 'Roof to tail' },
  { key: 'tail', label: 'Tail' },
]
export const DEFAULT_LINES: Lines = { nose: 5, hood: 5, windshield: 5, roof: 5, tail: 5, cut: 5, corners: 5 }

/** Default proportions in wheel units: the default wheel is exactly one unit. */
export const COUPE_UNITS: Record<keyof CoupeParams, number> = {
  wheelbase: 4,
  frontOverhang: 1.2,
  rearOverhang: 1.4,
  rideHeight: 0.25,
  bodyHeight: 1.2,
  cabinHeight: 0.55,
  width: 2.7,
  cabinWidth: 1.9,
  wheelDiameter: 1,
}

/** Editor range and step per slider, wheel units. */
export const COUPE_RANGE: Record<keyof CoupeParams, { min: number; max: number; step: number }> = {
  wheelbase: { min: 3, max: 5.5, step: 0.1 },
  frontOverhang: { min: 0.7, max: 1.9, step: 0.1 },
  rearOverhang: { min: 0.7, max: 1.9, step: 0.1 },
  rideHeight: { min: 0.1, max: 0.5, step: 0.05 },
  bodyHeight: { min: 0.9, max: 1.5, step: 0.1 },
  cabinHeight: { min: 0.4, max: 0.9, step: 0.05 },
  width: { min: 2.2, max: 3.4, step: 0.1 },
  cabinWidth: { min: 1.4, max: 2.8, step: 0.1 },
  wheelDiameter: { min: 0.8, max: 1.4, step: 0.1 },
}

export const paramsFromUnits = (u: Record<keyof CoupeParams, number>) =>
  Object.fromEntries(Object.entries(u).map(([k, v]) => [k, unitsToM(v)])) as unknown as CoupeParams

const ARCH_GAP = 0.04 // tire → arch clearance, meters
const ARCH_BODY = 0.125 // body left between the arch and the bumper, meters

/** Shortest overhang that still holds a whole wheel arch plus a strip of body, meters. */
export const minOverhang = (wheelDiameter: number) => wheelDiameter / 2 + ARCH_GAP + ARCH_BODY

/** Overhangs never get shorter than the wheel allows: a bigger wheel pushes them out. */
export function settle(u: Record<keyof CoupeParams, number>): Record<keyof CoupeParams, number> {
  const { step } = COUPE_RANGE.frontOverhang
  const floor = Math.ceil(minOverhang(unitsToM(u.wheelDiameter)) / UNIT_M / step - 1e-6) * step
  const fit = (v: number) => Math.round(Math.max(v, floor) * 100) / 100
  return { ...u, frontOverhang: fit(u.frontOverhang), rearOverhang: fit(u.rearOverhang) }
}

// ── Sheet → meters ───────────────────────────────────────────────────────

const SHEET = { front: 85, wheelbase: 285, rear: 101.2, ride: 16, belt: 98, roof: 135.2, halfWidth: 93, halfCabin: 65 }
const REAR_AXLE = SHEET.front + SHEET.wheelbase
export const SHEET_LENGTH = REAR_AXLE + SHEET.rear

const sheetU = (x: number) =>
  x <= SHEET.front ? x / SHEET.front : x <= REAR_AXLE ? 1 + (x - SHEET.front) / SHEET.wheelbase : 2 + (x - REAR_AXLE) / SHEET.rear
const sheetV = (y: number) =>
  y <= SHEET.belt ? (y - SHEET.ride) / (SHEET.belt - SHEET.ride) : 1 + (y - SHEET.belt) / (SHEET.roof - SHEET.belt)

export interface Warp {
  x: (x: number) => number
  y: (y: number) => number
  /** Front and rear views: distance from the center line, at sheet height y. */
  z: (z: number, y: number) => number
}

export function warp(p: CoupeParams): Warp {
  const body = p.width / 2 / SHEET.halfWidth
  const cabin = p.cabinWidth / 2
  return {
    x: (x) => {
      const u = sheetU(x)
      return u <= 1 ? u * p.frontOverhang : u <= 2 ? p.frontOverhang + (u - 1) * p.wheelbase : p.frontOverhang + p.wheelbase + (u - 2) * p.rearOverhang
    },
    y: (y) => {
      const v = sheetV(y)
      return v <= 1 ? p.rideHeight + v * p.bodyHeight : p.rideHeight + p.bodyHeight + (v - 1) * p.cabinHeight
    },
    // Lamps, grille and bumpers follow the body width, windows and roof the cabin
    // width; the shoulder between them blends from one to the other.
    z: (z, y) => {
      const low = z * body
      const t = Math.min(1, Math.max(0, (y - 88) / 7))
      if (t === 0) return low
      const { halfCabin, halfWidth } = SHEET
      const high = z <= halfCabin ? (z / halfCabin) * cabin : cabin + ((z - halfCabin) / (halfWidth - halfCabin)) * (p.width / 2 - cabin)
      return low + (high - low) * t
    },
  }
}

// ── Outline ──────────────────────────────────────────────────────────────

type XY = [number, number]
/** A line [a, b] or a cubic [a, handle, handle, b]. */
type Seg = [XY, XY] | [XY, XY, XY, XY]

// Points every line shares: bending a line never moves one of them.
const FRONT_LOW: XY = [8, 17.4]
const NOSE: XY = [0, 54]
const HOOD_FRONT: XY = [27, 75]
const COWL: XY = [153, 97]
const ROOF_START: XY = [219, 129.8]
const ROOF_TOP: XY = [261, 135.2]
const TAIL_TOP: XY = [456, 102.8]
const REAR: XY = [471.2, 72]
const REAR_LOW: XY = [459.5, 17.4]

/** The drawing without its tail cut (5) and its two ends (0 and 10). */
interface Bends {
  straight: Seg[]
  drawn: Seg[]
  curved: Seg[]
}

const ROOF_FRONT: Seg = [ROOF_START, [232, 133.4], [246, 135.2], ROOF_TOP]
const PARTS: Record<LinePart, Bends> = {
  nose: {
    straight: [[FRONT_LOW, NOSE], [NOSE, HOOD_FRONT]],
    drawn: [[FRONT_LOW, [1.4, 41]], [[1.4, 41], NOSE], [NOSE, [8, 65.4]], [[8, 65.4], HOOD_FRONT]],
    curved: [[FRONT_LOW, [3, 26], [0, 40], NOSE], [NOSE, [0, 65], [11, 71], HOOD_FRONT]],
  },
  hood: {
    straight: [[HOOD_FRONT, COWL]],
    drawn: [[HOOD_FRONT, [57, 85.6], [103, 92.8], COWL]],
    curved: [[HOOD_FRONT, [48, 89], [100, 96.4], COWL]],
  },
  windshield: {
    straight: [[COWL, ROOF_START]],
    drawn: [[COWL, [175, 110], [197, 123.6], ROOF_START]],
    curved: [[COWL, [166, 112], [190, 125.4], ROOF_START]],
  },
  roof: {
    straight: [[ROOF_START, ROOF_TOP], [ROOF_TOP, TAIL_TOP]],
    drawn: [ROOF_FRONT, [ROOF_TOP, [302, 135.2], [395, 116.5], TAIL_TOP]],
    curved: [ROOF_FRONT, [ROOF_TOP, [325, 135.2], [402, 122], TAIL_TOP]],
  },
  tail: {
    straight: [[TAIL_TOP, REAR], [REAR, REAR_LOW]],
    drawn: [[TAIL_TOP, [464.5, 92.5]], [[464.5, 92.5], REAR], [REAR, [468.6, 44]], [[468.6, 44], REAR_LOW]],
    curved: [[TAIL_TOP, [465, 99], [471.2, 88], REAR], [REAR, [471.2, 50], [468, 30], REAR_LOW]],
  },
}

/**
 * Where simpler versions are cut so all three have the same pieces to blend:
 * [segment, position along it], last segment first. Nose and tail cut at the
 * height of the drawing's own corners, so a corner slides in or out, never up or down.
 */
const CUTS: Record<LinePart, { pieces: number; at: [segment: number, where: { t: number } | { y: number }][] }> = {
  nose: { pieces: 4, at: [[1, { y: 65.4 }], [0, { y: 41 }]] },
  hood: { pieces: 1, at: [] },
  windshield: { pieces: 1, at: [] },
  roof: { pieces: 3, at: [[1, { t: 0.7 }]] },
  tail: { pieces: 4, at: [[1, { y: 44 }], [0, { y: 92.5 }]] },
}

/** Position along a curve that only climbs or only falls, at a given height. */
function atHeight(b: Bezier, y: number): number {
  const up = b.p1.y > b.p0.y
  let [lo, hi] = [0, 1]
  for (let i = 0; i < 30; i++) {
    const t = (lo + hi) / 2
    if (split(b, t)[0].p1.y < y === up) lo = t
    else hi = t
  }
  return (lo + hi) / 2
}

// The tail cut, at its drawn depth: the roof settles into a small lip…
const LIP: Seg[] = [[ROOF_TOP, [297, 135.2], [349, 122.8], [397, 109.6]], [[397, 109.6], [415, 104.8], [435, 102.8], TAIL_TOP]]
// …and the panel under it moves in, from the first point to the second.
const NOTCH: [XY, XY] = [[464.5, 92.5], [454, 91.6]]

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

const lerpBezier = (a: Bezier, b: Bezier, t: number): Bezier => ({
  p0: lerp(a.p0, b.p0, t),
  c1: lerp(a.c1, b.c1, t),
  c2: lerp(a.c2, b.c2, t),
  p1: lerp(a.p1, b.p1, t),
})

const shift = (p: Point, d: Point, k: number): Point => ({ x: p.x + d.x * k, y: p.y + d.y * k })
const minus = (a: Point, b: Point): Point => ({ x: a.x - b.x, y: a.y - b.y })

function rawParts(lines: Lines, w: Warp): OutlinePart[] {
  // Each curve stretches evenly between its own two ends, so a change in one
  // overhang can't put a bump in the middle of it.
  const toMeters = (s: Seg): Bezier => {
    const [a, b] = [s[0], s[s.length - 1]]
    const [ax, bx] = [w.x(a[0]), w.x(b[0])]
    const at = ([x, y]: XY): Point => ({ x: ax + ((x - a[0]) / (b[0] - a[0])) * (bx - ax), y: w.y(y) })
    if (s.length === 4) return { p0: at(s[0]), c1: at(s[1]), c2: at(s[2]), p1: at(s[3]) }
    const [p, q] = [at(a), at(b)]
    return { p0: p, c1: lerp(p, q, 1 / 3), c2: lerp(p, q, 2 / 3), p1: q }
  }
  const pieces = (key: LinePart, segs: Seg[]) => {
    const out = segs.map(toMeters)
    if (out.length < CUTS[key].pieces) for (const [i, where] of CUTS[key].at) out.splice(i, 1, ...split(out[i], 't' in where ? where.t : atHeight(out[i], w.y(where.y))))
    return out
  }

  // Blending happens in meters, after stretching, so "straight" stays straight.
  const parts = LINE_PARTS.map(({ key }) => {
    const { straight, drawn, curved } = PARTS[key]
    const v = lines[key] / LINE_MAX
    const end = pieces(key, v < 0.5 ? straight : curved)
    return { part: key, segments: pieces(key, drawn).map((m, i) => lerpBezier(m, end[i], Math.abs(v - 0.5) * 2)) }
  })

  // The tail cut is added on top, so it never changes which way a line bends.
  const depth = lines.cut / (LINE_MAX / 2)
  const roof = parts.find((p) => p.part === 'roof')!
  const smooth = pieces('roof', PARTS.roof.drawn)
  const [ax, bx] = [w.x(ROOF_TOP[0]), w.x(TAIL_TOP[0])]
  const onRoof = ([x, y]: XY): Point => ({ x: ax + ((x - ROOF_TOP[0]) / (TAIL_TOP[0] - ROOF_TOP[0])) * (bx - ax), y: w.y(y) })
  const lip = Math.min(1, depth) // the lip stays small; only the notch gets deeper
  LIP.forEach((s, i) => {
    const seg = roof.segments[i + 1]
    const from = smooth[i + 1]
    const to = s.map(onRoof)
    roof.segments[i + 1] = {
      p0: shift(seg.p0, minus(to[0], from.p0), lip),
      c1: shift(seg.c1, minus(to[1], from.c1), lip),
      c2: shift(seg.c2, minus(to[2], from.c2), lip),
      p1: shift(seg.p1, minus(to[3], from.p1), lip),
    }
  })

  const tail = parts.find((p) => p.part === 'tail')!
  const [n0, n1] = NOTCH.map(([x, y]): Point => ({ x: w.x(x), y: w.y(y) }))
  const d = minus(n1, n0)
  const [a, b] = tail.segments
  tail.segments[0] = { p0: a.p0, c1: shift(a.c1, d, depth / 3), c2: shift(a.c2, d, (depth * 2) / 3), p1: shift(a.p1, d, depth) }
  tail.segments[1] = { p0: shift(b.p0, d, depth), c1: shift(b.c1, d, (depth * 2) / 3), c2: shift(b.c2, d, depth / 3), p1: b.p1 }
  return parts
}

/** Corner radius of the side outline: sharp (0), the drawing (5 and up). */
const CORNER_M = [0.003, 0.018, 0.018] as const
/** Past the drawing the whole outline softens, over this reach at step 10. */
const SOFTEN_M = [0, 0, 0.075] as const

/** Any value drawn at 0, 5 and 10, read at a step in between. */
export function between([sharp, drawn, rounded]: readonly [number, number, number], step: number) {
  const v = step / (LINE_MAX / 2)
  return v < 1 ? sharp + (drawn - sharp) * v : drawn + (rounded - drawn) * (v - 1)
}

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

/** The same line with evenly spaced points, both ends kept. */
function evenly(pts: Point[], spacing: number): Point[] {
  const along = [0]
  for (let i = 1; i < pts.length; i++) along.push(along[i - 1] + gap(pts[i - 1], pts[i]))
  const total = along[along.length - 1]
  const count = Math.max(1, Math.round(total / spacing))
  let i = 1
  return Array.from({ length: count + 1 }, (_, k) => {
    if (k === 0) return pts[0]
    if (k === count) return pts[pts.length - 1]
    const at = (total * k) / count
    while (along[i] < at) i++
    return lerp(pts[i - 1], pts[i], (at - along[i - 1]) / (along[i] - along[i - 1] || 1))
  })
}

/**
 * Softens the outline by averaging each point with its neighbors. Unlike a corner
 * radius, it also rounds corners that sit on very short edges, as the bumpers do.
 */
function soften(parts: OutlinePart[], reach: number): OutlinePart[] {
  const pts: Point[] = []
  const ends = parts.map((p) => {
    for (const q of evenly(sample([p], 16), 0.015).slice(pts.length ? 1 : 0)) pts.push(q)
    return pts.length - 1
  })
  const along = [0]
  for (let i = 1; i < pts.length; i++) along.push(along[i - 1] + gap(pts[i - 1], pts[i]))
  const total = along[along.length - 1]
  const soft = pts.map((p, i) => {
    const r = Math.min(reach, along[i] / 2.5, (total - along[i]) / 2.5) // the two ends stay put
    if (r < 1e-4) return p
    let [x, y, sum] = [0, 0, 0]
    const add = (j: number) => {
      const d = (along[j] - along[i]) / r
      const w = Math.exp((-d * d) / 2) * (along[Math.min(j + 1, pts.length - 1)] - along[Math.max(j - 1, 0)])
      x += pts[j].x * w
      y += pts[j].y * w
      sum += w
    }
    for (let j = i; j >= 0 && along[i] - along[j] <= 2.5 * r; j--) add(j)
    for (let j = i + 1; j < pts.length && along[j] - along[i] <= 2.5 * r; j++) add(j)
    return { x: x / sum, y: y / sum }
  })
  return parts.map(({ part }, k) => {
    const run = soft.slice(k ? ends[k - 1] : 0, ends[k] + 1)
    return { part, segments: run.slice(1).map((q, i) => ({ p0: run[i], c1: lerp(run[i], q, 1 / 3), c2: lerp(run[i], q, 2 / 3), p1: q })) }
  })
}

/** Adds the start of the sill at both ends, so the lower bumper corners soften too. */
function withSill(parts: OutlinePart[], p: CoupeParams): OutlinePart[] {
  const r = p.wheelDiameter / 2 + ARCH_GAP
  const arch = Math.sqrt(Math.max(0, r * r - (p.rideHeight - p.wheelDiameter / 2) ** 2))
  const line = (a: Point, b: Point): Bezier => ({ p0: a, c1: lerp(a, b, 1 / 3), c2: lerp(a, b, 2 / 3), p1: b })
  const first = parts[0].segments[0].p0
  const last = parts[parts.length - 1].segments.at(-1)!.p1
  const front = lerp(first, { x: p.frontOverhang - arch, y: p.rideHeight }, 0.8)
  const rear = lerp(last, { x: p.frontOverhang + p.wheelbase + arch, y: p.rideHeight }, 0.8)
  return parts.map((q, i) => ({
    part: q.part,
    segments: [...(i === 0 ? [line(front, first)] : []), ...q.segments, ...(i === parts.length - 1 ? [line(last, rear)] : [])],
  }))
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

export interface CoupeGeometry extends Geometry {
  params: CoupeParams
  /** Top of the line between the two side windows. */
  pillarTop: Point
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

/**
 * Side windows: the windshield and roof lines moved inward by the pillar, down to
 * the beltline. They follow every bend because they are made from the outline.
 */
function sideWindow(raw: OutlinePart[], w: Warp): { window: Point[]; pillarTop: Point } {
  const top = sample(raw.filter((x) => x.part === 'windshield' || x.part === 'roof'))
  const sill = w.y(SHEET.belt)
  const [crown, tip] = [w.x(ROOF_TOP[0]), w.x(356)]
  const inset: Point[] = []
  for (let i = 1; i < top.length - 1; i++) {
    const [a, b, c] = [top[i - 1], top[i], top[i + 1]]
    const len = gap(a, c)
    if (len < 1e-9) continue
    // The rear pillar is thicker than the windshield frame.
    const d = 0.05 + 0.035 * Math.min(1, Math.max(0, (b.x - crown) / (tip - crown)))
    const p = { x: b.x + ((c.y - a.y) / len) * d, y: b.y - ((c.x - a.x) / len) * d }
    if (p.y <= sill || p.x > tip) continue
    if (inset.length && p.x <= inset[inset.length - 1].x) continue
    inset.push(p)
  }
  const p0 = inset[0]
  const p1 = inset[1]
  const start = { x: p0.x - ((p0.y - sill) * (p1.x - p0.x)) / Math.max(1e-6, p1.y - p0.y), y: sill }
  const window = [start, ...inset, { x: w.x(342), y: w.y(102.4) }]
  const px = w.x(274)
  const k = inset.findIndex((p) => p.x >= px)
  const pillarTop = k > 0 ? lerp(inset[k - 1], inset[k], (px - inset[k - 1].x) / (inset[k].x - inset[k - 1].x)) : p0
  return { window, pillarTop }
}

/** Muscle and SUV have no cabin width; a coupe without one keeps the drawing's ratio. */
export function buildCoupe(params: Params & { cabinWidth?: number }, lines: Lines = DEFAULT_LINES): CoupeGeometry {
  const p: CoupeParams = { ...params, cabinWidth: params.cabinWidth ?? (params.width * COUPE_UNITS.cabinWidth) / COUPE_UNITS.width }
  const w = warp(p)
  const at = ([x, y]: XY): Point => ({ x: w.x(x), y: w.y(y) })
  const raw = rawParts(lines, w)
  const drawn = roundCorners(raw, between(CORNER_M, lines.corners))
  const reach = between(SOFTEN_M, lines.corners)
  const parts = reach > 0 ? soften(withSill(drawn, p), reach) : drawn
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
    ...sideWindow(raw, w),
    belt: [],
    arch: { gap: ARCH_GAP },
    lines,
    parts,
  }
}

// ── Checks ───────────────────────────────────────────────────────────────

/** Parts of the drawing a failed check turns red. */
export type Mark = LinePart | 'arches' | 'sill' | 'wheels' | 'length' | 'width' | 'cabin' | 'cabinWidth'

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

export function coupeChecks(g: CoupeGeometry, box: { length: number; width: number }): CoupeCheck[] {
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
  const need = minOverhang(p.wheelDiameter) - 1e-9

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
      kind: 'signature', label: 'Cabin narrower than the body', marks: ['cabinWidth'],
      why: 'A coupe needs shoulders: at least 0.2 wheels of body on each side of the cabin.',
      pass: p.width - p.cabinWidth >= 0.4 * UNIT_M - 1e-9, value: `${((p.width - p.cabinWidth) / 2 / UNIT_M).toFixed(2)} wheels`,
    },
    {
      kind: 'wheel', label: 'Body covers the wheels', marks: ['arches'],
      why: 'The wheel arches need at least 3 cm of body above them, or they cut through the hood.',
      pass: fender >= 0.03, value: `${Math.round(fender * 100)} cm`,
    },
    {
      kind: 'wheel', label: 'Bumpers clear the wheels', marks: [...(p.frontOverhang < need ? ['nose' as const] : []), ...(p.rearOverhang < need ? ['tail' as const] : [])],
      why: 'Each overhang has to hold half a wheel, its arch and a strip of body.',
      pass: Math.min(p.frontOverhang, p.rearOverhang) >= need, value: wheelsOf(Math.min(p.frontOverhang, p.rearOverhang)),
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
