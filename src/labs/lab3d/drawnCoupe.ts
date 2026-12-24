// The drawn coupe as a 3D body, built from the 2D Lab's three views.
//
// Method: the solid the three views allow (a "visual hull"). Two shapes joined at
// the beltline, the lower body and the cabin, each a row of slices along the car.
// A slice is the true-size front-view half outline (blended into the rear-view
// one between the roof end and the rear axle), CUT at the side view's top and bottom at that x, never
// squashed. So the front and rear silhouettes come out exactly, the windshield
// and the hood span the full width, and the pillars appear where the cut meets
// the cabin sides. The only thing not in the views is how the ends round off seen
// from above: a fixed plan radius near the bumpers.
//
// 2D space: x from the front bumper, y up, z = half width. World (pipeline
// rules): origin between the axles on the ground, front toward +X, right side +Z.

import type { CoupeViews, HalfPoint, ProfilePoint } from '../lab2d'

/** Points around each half section, top center → side → bottom center. */
const SECTION_POINTS = 64
/** Plan rounding at the bumpers, seen from above, meters. Not in the drawing. */
const PLAN_RADIUS = 0.22

type Pt = { z: number; y: number }

export interface LoftPart {
  /** Slices × ring points, world xyz. */
  positions: Float32Array
  index: number[]
  slices: number
  ring: number
}

export interface DrawnCoupe {
  body: LoftPart
  cabin: LoftPart
  /** 2D x → world X. */
  toWorldX: (x: number) => number
}

const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/**
 * Half outline (closed along z = 0) → its outer side only, from the top of the
 * center line round to the bottom of it, resampled evenly by length. Meters.
 */
export function outerSide(half: HalfPoint[], n = SECTION_POINTS): Pt[] {
  const axis = half.map((p, i) => ({ p, i })).filter(({ p }) => p.z < 1e-6)
  const start = axis.reduce((a, b) => (b.p.y > a.p.y ? b : a)).i
  const end = axis.reduce((a, b) => (b.p.y < a.p.y ? b : a)).i
  const walk = (step: 1 | -1) => {
    const out: Pt[] = []
    for (let k = start; ; k = (k + step + half.length) % half.length) {
      out.push(half[k])
      if (k === end) return out
    }
  }
  // The outer side is the walk that leaves the center line.
  const a = walk(1)
  const side = a.length > 2 && a.slice(1, -1).some((p) => p.z > 1e-6) ? a : walk(-1)
  return resample(side, n)
}

function resample(pts: Pt[], n: number): Pt[] {
  const d = [0]
  for (let i = 1; i < pts.length; i++) d.push(d[i - 1] + Math.hypot(pts[i].z - pts[i - 1].z, pts[i].y - pts[i - 1].y))
  const total = d[d.length - 1]
  const out: Pt[] = []
  let j = 0
  for (let k = 0; k < n; k++) {
    const s = (k / (n - 1)) * total
    while (j < d.length - 2 && d[j + 1] < s) j++
    const t = (s - d[j]) / Math.max(1e-12, d[j + 1] - d[j])
    out.push({ z: pts[j].z + (pts[j + 1].z - pts[j].z) * t, y: pts[j].y + (pts[j + 1].y - pts[j].y) * t })
  }
  return out
}

/** Widest z of a polyline at height y (null if it doesn't reach that height). */
function widthAt(line: Pt[], y: number): number | null {
  let best: number | null = null
  for (let i = 0; i < line.length - 1; i++) {
    const [p, q] = [line[i], line[i + 1]]
    if ((p.y - y) * (q.y - y) > 0 || p.y === q.y) continue
    const z = p.z + ((y - p.y) / (q.y - p.y)) * (q.z - p.z)
    best = best === null ? z : Math.max(best, z)
  }
  return best
}

/**
 * Front → rear blend at equal heights: each point keeps its height and moves
 * from the front width to the rear width at that height. So a blended section
 * never pokes out past both drawings (matching points by length along the
 * outline did, where the rear has a ledge the front lacks).
 */
function blender(front: Pt[], rear: Pt[]) {
  const ratio = front.map((q) => {
    if (q.z < 1e-6) return 1
    const f = widthAt(front, q.y) ?? q.z
    const r = widthAt(rear, q.y) ?? f
    return f > 1e-6 ? r / f : 1
  })
  return (t: number): Pt[] => front.map((q, i) => ({ z: q.z * (1 + (ratio[i] - 1) * t), y: q.y }))
}

/** Width factor seen from above: 1, rounded off over PLAN_RADIUS at each bumper. */
function planFactor(x: number, length: number, half: number) {
  const r = Math.min(PLAN_RADIUS, half, length / 2)
  const d = Math.min(x, length - x)
  if (d >= r) return 1
  const k = r - Math.max(0, d)
  return (half - r + Math.sqrt(Math.max(0, r * r - k * k))) / half
}

/** The body's bottom with the wheel arches bridged (piece 1 has no arches). */
function noArches(profile: ProfilePoint[], v: CoupeViews): ProfilePoint[] {
  const sill = v.hardpoints.groundClearance
  const reach = v.wheel.archRadius + 0.02
  return profile.map((p) =>
    Math.abs(p.x - v.axles.front) < reach || Math.abs(p.x - v.axles.rear) < reach ? { ...p, bottom: Math.min(p.bottom, sill) } : p,
  )
}

/** One slice: the section cut to [bottom, top], narrowed by the plan factor. */
const cut = (section: Pt[], p: ProfilePoint, plan: number): Pt[] =>
  section.map((q) => ({ z: q.z * plan, y: Math.min(p.top, Math.max(p.bottom, q.y)) }))

function loft(profile: ProfilePoint[], sliceAt: (p: ProfilePoint) => Pt[], toWorldX: (x: number) => number): LoftPart {
  const half = SECTION_POINTS
  const ring = half * 2 - 2 // mirrored, the two center points shared
  const positions = new Float32Array(profile.length * ring * 3)
  profile.forEach((p, i) => {
    const s = sliceAt(p)
    const X = toWorldX(p.x)
    const put = (k: number, q: Pt, side: 1 | -1) => positions.set([X, q.y, side * q.z], (i * ring + k) * 3)
    s.forEach((q, k) => put(k, q, 1)) // right side, top → bottom
    for (let k = 1; k < half - 1; k++) put(half - 1 + k, s[half - 1 - k], -1) // left, bottom → top
  })
  const index: number[] = []
  for (let i = 0; i < profile.length - 1; i++) {
    for (let k = 0; k < ring; k++) {
      const a = i * ring + k
      const b = i * ring + ((k + 1) % ring)
      index.push(a, a + ring, b, b, a + ring, b + ring)
    }
  }
  // Close both ends with a fan (slices there are near zero, but not always).
  for (const i of [0, profile.length - 1]) {
    const base = i * ring
    for (let k = 1; k < ring - 1; k++) {
      if (i === 0) index.push(base, base + k, base + k + 1)
      else index.push(base, base + k + 1, base + k)
    }
  }
  return { positions, index, slices: profile.length, ring }
}

export function buildDrawnCoupe(v: CoupeViews): DrawnCoupe {
  const mid = (v.axles.front + v.axles.rear) / 2
  const toWorldX = (x: number) => mid - x
  const length = v.hardpoints.length
  const halfWidth = v.hardpoints.width / 2

  const body = blender(outerSide(v.front.body), outerSide(v.rear.body, 400))
  const cabin = blender(outerSide(v.front.cabin), outerSide(v.rear.cabin, 400))
  // Front shape up to the end of the roof (where the front view's cabin is seen),
  // rear shape from the rear axle back (where the rear view's haunches are seen).
  const t = (x: number) => smooth(v.hardpoints.roofEnd.x, v.axles.rear, x)
  const plan = (x: number) => planFactor(x, length, halfWidth)

  // Body and cabin use the same blend and plan factor, and in both views the cabin's
  // base is the body's top edge, so they meet at the beltline with no step.
  return {
    body: loft(noArches(v.side.body.profile, v), (p) => cut(body(t(p.x)), p, plan(p.x)), toWorldX),
    cabin: loft(v.side.cabin.profile, (p) => cut(cabin(t(p.x)), p, plan(p.x)), toWorldX),
    toWorldX,
  }
}
