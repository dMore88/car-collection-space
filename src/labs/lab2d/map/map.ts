// The map of a car: named points, lines and panels, each saved once with its x, y, z.
// The four views only look at it from different sides, so two of them can't disagree.
//
// Pixels, in one box of 800 × 600 × 400. One wheel unit is 100 px.
//   x = 0 at the front bumper, grows to the back
//   y = 0 at the ground, grows up
//   z = 0 at the center of the car, grows to the side. Only this half is saved; the other is its mirror.

export type XYZ = readonly [x: number, y: number, z: number]
export const BOX = { length: 800, width: 600, height: 400 } as const
/** One wheel unit, in pixels. Fixed: a bigger wheel doesn't change it. */
export const WHEEL_PX = 100

export interface Line {
  /** The points it goes through, in order. */
  points: readonly string[]
  /** An arc is part of a circle around that wheel, so it stays round. */
  kind: 'straight' | 'curve' | { arcOf: Wheel }
  /** From 0, soft, to 1, a corner: how the line itself turns at a point. Soft when missing. */
  corners?: Readonly<Record<string, number>>
  /** From 0, soft, to 1, a sharp edge: how the panels at both sides meet along it. */
  edge: number
  /** The views that draw it. Without any, it only holds the shape. */
  drawn?: readonly View[]
}

export type View = 'side' | 'front' | 'rear' | 'top'
export type Wheel = 'front' | 'rear'
/** Three or four sides, each one a walk from point to point along lines of the map. They run counterclockwise seen from outside. */
export type Face = readonly (readonly string[])[]

export interface Panel {
  kind: 'body' | 'glass'
  faces: readonly Face[]
  /** How far the middle stands out from the surface its lines make, in px: along the first side and across it. */
  roundness: { along: number; across: number }
  /** How far a glass sits inside the body around it, px. */
  depth?: number
}

export interface Opening {
  /** The panels it sits on. */
  panels: readonly string[]
  /** Its corners, on those panels. An open one meets its mirror at the center. */
  points: readonly XYZ[]
  open?: boolean
  /** Pressed in (−) or standing out (+), px. Zero is only a line on the body. */
  depth: number
  /** How far its corners are rounded, px. Sharp when missing. */
  round?: number
  drawn: readonly View[]
}

export interface CarMap {
  archetype: string
  version: number
  points: Readonly<Record<string, XYZ>>
  lines: Readonly<Record<string, Line>>
  panels: Readonly<Record<string, Panel>>
  openings: Readonly<Record<string, Opening>>
  /** `inner` and `outer` are the two sides of the tire, from the center line. */
  wheels: Readonly<Record<Wheel, { x: number; y: number; radius: number; inner: number; outer: number }>>
  /** `lip` is how deep its edge folds in, and `inner` where the wheel well ends. */
  arches: Readonly<Record<Wheel, { radius: number; lip: number; inner: number }>>
  /** The housing as two outlines, near the car and far from it, and the foot that holds it. */
  mirror: { foot: XYZ; near: readonly XYZ[]; far: readonly XYZ[] }
  /** Named places where a part could attach later: a point, or the panel it covers. */
  places: Readonly<Record<string, { at: XYZ } | { panel: string }>>
}

// ── Lines ────────────────────────────────────────────────────────────────
// 2D and 3D must use this same formula. If not, the points match but the lines between them don't.

export const add = (a: XYZ, b: XYZ, k = 1): XYZ => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
export const minus = (a: XYZ, b: XYZ): XYZ => add(a, b, -1)
export const size = (a: XYZ) => Math.hypot(...a)
export const mix = (a: XYZ, b: XYZ, t: number): XYZ => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
const scale = (a: XYZ, k: number): XYZ => [a[0] * k, a[1] * k, a[2] * k]

/** Steps between two points of a line. */
export const STEPS = 12

/** The stretch between each pair of neighbors, as sampled points with both ends. */
export function stretches(map: CarMap, name: string): XYZ[][] {
  const { points, kind, corners = {} } = map.lines[name]
  const at = points.map((p) => map.points[p])
  const walk = (one: (i: number, t: number) => XYZ) => at.slice(1).map((_, i) => Array.from({ length: STEPS + 1 }, (_, k) => (k === 0 ? at[i] : k === STEPS ? at[i + 1] : one(i, k / STEPS))))

  if (kind === 'straight') return walk((i, t) => mix(at[i], at[i + 1], t))

  if (kind !== 'curve') {
    const { x, y } = map.wheels[kind.arcOf]
    const { radius } = map.arches[kind.arcOf]
    // Angles grow from the front, over the top, to the back.
    const angle = (p: XYZ) => {
      const a = Math.atan2(p[1] - y, x - p[0])
      return a < -Math.PI / 2 ? a + 2 * Math.PI : a
    }
    return walk((i, t) => {
      const a = angle(at[i]) + (angle(at[i + 1]) - angle(at[i])) * t
      return [x - radius * Math.cos(a), y + radius * Math.sin(a), at[i][2] + (at[i + 1][2] - at[i][2]) * t]
    })
  }

  // A smooth curve through its points. The direction at each one leans to its nearest neighbor.
  const last = at.length - 1
  const flat = at.every((p) => p[2] === 0)
  // A line that ends on the center goes on as its own mirror, so it crosses the center level.
  const mirrored = (end: number, next: number): XYZ | undefined => (!flat && at[end][2] === 0 ? [at[next][0], at[next][1], -at[next][2]] : undefined)
  const before = mirrored(0, 1)
  const after = mirrored(last, last - 1)
  const all = [...(before ? [before] : []), ...at, ...(after ? [after] : [])]
  const shift = before ? 1 : 0
  const length = all.slice(1).map((p, i) => size(minus(p, all[i])))
  const slope = all.slice(1).map((p, i) => scale(minus(p, all[i]), 1 / length[i]))
  const middle = (i: number): XYZ => mix(slope[i - 1], slope[i], length[i - 1] / (length[i - 1] + length[i]))
  const lean = (i: number): XYZ => {
    if (all.length === 2) return slope[0]
    if (i === 0) return add(scale(slope[0], 1.5), middle(1), -0.5)
    if (i === all.length - 1) return add(scale(slope[i - 1], 1.5), middle(i - 1), -0.5)
    return middle(i)
  }
  const sharp = (i: number) => corners[points[i]] ?? 0
  return walk((i, t) => {
    const j = i + shift
    const h = length[j]
    const [m0, m1] = [mix(lean(j), slope[j], sharp(i)), mix(lean(j + 1), slope[j], sharp(i + 1))]
    const s = 1 - t
    const [a, b] = [add(at[i], m0, h / 3), add(at[i + 1], m1, -h / 3)]
    return [0, 1, 2].map((k) => s * s * s * at[i][k] + 3 * s * s * t * a[k] + 3 * s * t * t * b[k] + t * t * t * at[i + 1][k]) as unknown as XYZ
  })
}

const join = (parts: XYZ[][]): XYZ[] => parts.flatMap((p, i) => (i ? p.slice(1) : p))

/** A whole line, or the part of it between two of its points, in either direction. */
export function trace(map: CarMap, name: string, from?: string, to?: string): XYZ[] {
  const { points } = map.lines[name]
  const [a, b] = [from ? points.indexOf(from) : 0, to ? points.indexOf(to) : points.length - 1]
  const part = join(stretches(map, name).slice(Math.min(a, b), Math.max(a, b)))
  return a <= b ? part : part.reverse()
}

/** The lines that go through both points. A map has exactly one for each step of a side. */
export const linesBetween = (map: CarMap, a: string, b: string) => Object.keys(map.lines).filter((k) => map.lines[k].points.includes(a) && map.lines[k].points.includes(b))

/** One side of a face, along its lines. */
export function side(map: CarMap, walk: readonly string[]): XYZ[] {
  if (walk.length === 1) return [map.points[walk[0]]]
  return join(walk.slice(1).map((to, i) => trace(map, linesBetween(map, walk[i], to)[0], walk[i], to)))
}

// ── Panels ───────────────────────────────────────────────────────────────

/** `n + 1` points at even distances along a line. */
function even(line: XYZ[], n: number): XYZ[] {
  const reach = [0]
  for (let i = 1; i < line.length; i++) reach.push(reach[i - 1] + size(minus(line[i], line[i - 1])))
  const total = reach[reach.length - 1]
  let i = 1
  return Array.from({ length: n + 1 }, (_, k) => {
    if (!total || k === n) return line[k === n ? line.length - 1 : 0]
    const d = (total * k) / n
    while (reach[i] < d) i++
    return mix(line[i - 1], line[i], (d - reach[i - 1]) / (reach[i] - reach[i - 1] || 1))
  })
}

const cross = (a: XYZ, b: XYZ): XYZ => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
/** Highest in the middle, nothing at both ends. */
const hill = (t: number) => 4 * t * (1 - t)
/** Level in the middle, nothing at both ends. */
const table = (t: number) => 1 - (2 * t - 1) ** 6

/**
 * A face as a grid of points: the surface its sides make, plus the panel's roundness.
 * `[i][j]` goes i along the first side and j across it. All sides but the last run around
 * the face; a face with three sides closes in one point.
 */
export function faceGrid(map: CarMap, panel: string, face: Face, n = 8): XYZ[][] {
  const { along, across } = map.panels[panel].roundness
  const [first, second, third, fourth = [face[0][0]]] = face
  const bottom = even(side(map, first), n)
  const right = even(side(map, second), n)
  const top = even(side(map, third), n).reverse()
  const left = even(side(map, fourth), n).reverse()
  const [p00, p10, p01, p11] = [bottom[0], bottom[n], top[0], top[n]]
  const flat = bottom.map((_, i) =>
    left.map((_, j): XYZ => {
      const [u, v] = [i / n, j / n]
      const [across0, along0, corners] = [mix(bottom[i], top[i], v), mix(left[j], right[j], u), mix(mix(p00, p10, u), mix(p01, p11, u), v)]
      return minus(add(across0, along0), corners)
    }),
  )
  if (!along && !across) return flat
  const out = outward(flat)
  return flat.map((row, i) => row.map((p, j) => add(p, out, along * hill(i / n) * table(j / n) + across * table(i / n) * hill(j / n))))
}

/** The way a face looks, away from the car: its sides run counterclockwise seen from outside. */
export function outward(grid: XYZ[][]): XYZ {
  const n = grid.length - 1
  const normal = cross(minus(grid[n][n], grid[0][0]), minus(grid[0][n], grid[n][0]))
  return scale(normal, 1 / (size(normal) || 1))
}

/** A face as triangles, for painting it. Two faces that meet use the very same points along their border. */
export interface Mesh {
  points: XYZ[]
  /** Three places in `points` each, counterclockwise seen from outside. */
  triangles: [number, number, number][]
}

/** A side with `steps` between each two points of its lines, and how far along each one is, 0 to 1. */
function border(map: CarMap, walk: readonly string[], steps: number) {
  const line = side(map, walk)
  const reach = [0]
  for (let i = 1; i < line.length; i++) reach.push(reach[i - 1] + size(minus(line[i], line[i - 1])))
  const total = reach[reach.length - 1] || 1
  const at: { p: XYZ; t: number }[] = []
  line.forEach((p, i) => {
    if (i % (STEPS / steps) === 0) at.push({ p, t: reach[i] / total })
  })
  return at
}

export function faceMesh(map: CarMap, panel: string, face: Face, n = 8, steps = 4): Mesh {
  const grid = faceGrid(map, panel, face, n)
  const points: XYZ[] = []
  const put = (p: XYZ) => points.push(p) - 1
  const inside = Array.from({ length: n - 1 }, (_, i) => Array.from({ length: n - 1 }, (_, j) => put(grid[i + 1][j + 1])))
  const triangles: Mesh['triangles'] = []
  for (let i = 0; i < n - 2; i++)
    for (let j = 0; j < n - 2; j++) {
      const [a, b, c, d] = [inside[i][j], inside[i + 1][j], inside[i + 1][j + 1], inside[i][j + 1]]
      triangles.push([a, b, c], [a, c, d])
    }

  // The ring between the inside and the border.
  const m = n - 2
  const inner = [
    inside.map((row) => row[0]),
    inside[m].slice(),
    inside.map((row) => row[m]).reverse(),
    inside[0].slice().reverse(),
  ]
  const corner = face.map((walk) => put(map.points[walk[0]]))
  for (let k = 0; k < 4; k++) {
    const walk = face[k]
    const start = corner[k] ?? corner[0]
    const samples = walk ? border(map, walk, steps) : []
    const last = samples.length - 1
    const outer = walk ? samples.map(({ p, t }, i) => ({ t, at: i === 0 ? start : i === last ? corner[(k + 1) % face.length] : put(p) })) : [{ t: 0, at: start }]
    let [o, i] = [0, 0]
    while (o < outer.length - 1 || i < m) {
      const next = o < outer.length - 1 && (i === m || (outer[o].t + outer[o + 1].t) / 2 <= (i + 1.5) / n)
      if (next) triangles.push([outer[o].at, outer[++o].at, inner[k][i]])
      else triangles.push([outer[o].at, inner[k][i + 1], inner[k][i++]])
    }
  }
  return { points, triangles }
}
