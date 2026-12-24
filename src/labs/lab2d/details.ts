// Lamps, grille and the other parts pressed into the body. Each one is drawn once,
// in the view that faces it, and laid on the skin; every other view and the 3D Lab
// read it from there, so a lamp can't sit in two places.

import type { Point } from '../../core'
import { skinOf, type XYZ } from './body'
import type { CoupeGeometry } from './coupe'
import { warp } from './coupe'

type Face = 'front' | 'rear' | 'side'
interface Detail {
  name: string
  face: Face
  /** Corners in sheet centimeters: from the center line out (from the nose in the side view), and up. */
  corners: [number, number][]
  /** Runs into the center line, so its last side stays open. */
  open?: boolean
  /** Pressed in (−) or standing out (+), centimeters. */
  depth: number
}

const DETAILS: Detail[] = [
  { name: 'headlight', face: 'front', corners: [[49, 64.4], [80, 76], [83, 70], [58, 60.6]], depth: -1 },
  { name: 'grille', face: 'front', corners: [[0, 53], [42, 53], [50, 43], [42, 26.4], [0, 26.4]], open: true, depth: -2 },
  { name: 'intake', face: 'front', corners: [[62, 39], [87, 42], [84, 27.6], [65, 26.4]], depth: -2 },
  { name: 'taillight', face: 'rear', corners: [[40, 87.6], [78, 87], [83, 79.4], [51, 80.6]], depth: -0.5 },
  { name: 'plate', face: 'rear', corners: [[0, 73], [27, 73], [24, 59], [0, 59]], open: true, depth: -1 },
  { name: 'diffuser', face: 'rear', corners: [[0, 34], [50, 34], [56, 20], [0, 20]], open: true, depth: -2 },
  { name: 'exhaust', face: 'rear', corners: [[62, 29], [80, 29], [78, 22.6], [64, 22.6]], depth: -2 },
  { name: 'handle', face: 'side', corners: [[263, 86.6], [280, 87.2], [280, 83], [263, 82.4]], depth: 1 },
]
/** The steps along the body each face can see. */
const SEEN: Record<Face, [from: number, to: number]> = { front: [0, 45], rear: [95, 130], side: [0, 130] }

/** The centers of the nose and the tail, where the skin closes. */
export function tips(g: CoupeGeometry): [XYZ, XYZ] {
  const { frontBumper, rearBumper, rearChin } = g.car.points
  return [[frontBumper.x, frontBumper.y, 0], [rearBumper.x - 0.016, rearChin.y + 0.488 * (rearBumper.y - rearChin.y), 0]]
}

export interface PlacedDetail extends Pick<Detail, 'name' | 'face' | 'open' | 'depth'> {
  points: XYZ[]
}

/** How far along the car its nose or tail is at one height, on the center line. */
function centerAt(g: CoupeGeometry, face: Face, y: number): number | undefined {
  const middle = g.hardpoints.length / 2
  for (let i = 1; i < g.samples.length; i++) {
    const [a, b] = [g.samples[i - 1], g.samples[i]]
    if (a.x < middle !== (face === 'front') || a.y === b.y || (a.y - y) * (b.y - y) > 0) continue
    return a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y)
  }
}

const cache = new WeakMap<object, PlacedDetail[]>()

/** Every detail of the right half, on the body, in meters. */
export function placeDetails(g: CoupeGeometry): PlacedDetail[] {
  const known = cache.get(g)
  if (known) return known
  const w = warp(g.params)
  const plain = skinOf(g.plain)
  const skin = skinOf(g.body)
  const ends = tips(g)
  const out = DETAILS.map(({ corners, name, face, open, depth }): PlacedDetail => {
    const [from, to] = SEEN[face]
    const [across, away] = face === 'side' ? [0, 2] : [2, 0]
    const sign = face === 'front' ? -1 : 1
    const points = corners.map(([a, b]): XYZ => {
      const [u, v] = [face === 'side' ? w.x(a) : w.z(a, b), w.y(b)]
      let hit: { p: XYZ; i: number; j: number } | undefined
      let near = { d: Infinity, i: from, j: 0 }
      const corner = (p: XYZ, q: XYZ, r: XYZ, i: number, j: number) => {
        const d = (q[across] - p[across]) * (r[1] - p[1]) - (r[across] - p[across]) * (q[1] - p[1])
        if (Math.abs(d) < 1e-12) return
        const s = ((u - p[across]) * (r[1] - p[1]) - (r[across] - p[across]) * (v - p[1])) / d
        const t = ((q[across] - p[across]) * (v - p[1]) - (u - p[across]) * (q[1] - p[1])) / d
        if (s < -1e-6 || t < -1e-6 || s + t > 1 + 1e-6) return
        const at = [0, 1, 2].map((k) => p[k] + s * (q[k] - p[k]) + t * (r[k] - p[k])) as XYZ
        if (!hit || (at[away] - hit.p[away]) * sign > 0) hit = { p: at, i, j }
      }
      for (let i = from; i <= to; i++)
        for (let j = 0; j < plain[i].length; j++) {
          const p = plain[i][j]
          const d = (p[across] - u) ** 2 + (p[1] - v) ** 2
          if (d < near.d) near = { d, i, j }
          if (j === 0) continue
          if (i > from) {
            corner(plain[i - 1][j - 1], plain[i][j - 1], p, i, j)
            corner(plain[i - 1][j - 1], p, plain[i - 1][j], i, j)
          }
          if (face === 'front' && i === 0) corner(plain[0][j - 1], p, ends[0], i, j)
          if (face === 'rear' && i === plain.length - 1) corner(plain[i][j - 1], p, ends[1], i, j)
        }
      // Off the body, which only odd proportions can do: the closest place on it.
      const { p, i, j } = hit ?? { p: plain[near.i][near.j], i: near.i, j: near.j }
      const [a0, a1] = [plain[i][j], skin[i][j]]
      return [p[0] + a1[0] - a0[0], p[1] + a1[1] - a0[1], p[2] === 0 ? 0 : p[2] + a1[2] - a0[2]]
    })
    // An open one crosses the center of the car, level with its first corner, on the center line.
    if (open && g.body !== g.plain)
      for (const [end, next] of [[0, 1], [points.length - 1, points.length - 2]]) {
        const lift = points[next][1] - w.y(corners[next][1])
        if (Math.abs(lift) < 1e-6) continue
        const y = w.y(corners[end][1]) + lift
        points[end] = [centerAt(g, face, y) ?? points[end][0], y, 0]
      }
    return { name, face, open, depth, points }
  })
  cache.set(g, out)
  return out
}

// ── Front and rear outlines ──────────────────────────────────────────────

const LEVELS = 160
const outlines = new WeakMap<object, (y: number) => number>()

/** The widest the body gets at each height, seen from the front. */
function reachOf(g: CoupeGeometry, body: CoupeGeometry['body']): (y: number) => number {
  const known = outlines.get(body)
  if (known) return known
  const [low, high] = [g.params.rideHeight, g.hardpoints.height + 0.04]
  const wide = Array<number>(LEVELS + 1).fill(0)
  const level = (y: number) => ((y - low) / (high - low)) * LEVELS
  for (const cut of skinOf(body))
    for (let j = 1; j < cut.length; j++) {
      const [a, b] = [cut[j - 1], cut[j]]
      const [ya, yb] = [level(a[1]), level(b[1])]
      for (let k = Math.max(0, Math.ceil(Math.min(ya, yb))); k <= Math.min(LEVELS, Math.max(ya, yb)); k++) {
        const t = ya === yb ? 1 : (k - ya) / (yb - ya)
        wide[k] = Math.max(wide[k], a[2] + (b[2] - a[2]) * t)
      }
    }
  const read = (y: number) => {
    const v = Math.min(LEVELS, Math.max(0, level(y)))
    const i = Math.min(LEVELS - 1, Math.floor(v))
    return wide[i] + (wide[i + 1] - wide[i]) * (v - i)
  }
  outlines.set(body, read)
  return read
}

/** The front and rear outlines, moved toward the body by no more than the anchors moved it at that height. */
export function widenEnd(g: CoupeGeometry): ((p: Point) => Point) | null {
  if (g.body === g.plain) return null
  const [now, before] = [reachOf(g, g.body), reachOf(g, g.plain)]
  return ({ x, y }) => {
    const skin = now(y)
    const moved = [-0.03, -0.015, 0, 0.015, 0.03].reduce((sum, d) => sum + now(y + d) - before(y + d), 0) / 5
    const by = moved * Math.min(1, x / (skin || 1)) // the center stays
    return { x: by > 0 ? Math.max(x, Math.min(x + by, skin)) : Math.min(x, Math.max(x + by, skin)), y }
  }
}
