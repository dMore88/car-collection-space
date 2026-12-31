// The sculpted coupe: the 2D Lab's closed skin, mirrored, with the wheel openings cut
// open and the glass and details laid on it.
//
// car → bodyForLab3D → skin (right half) + its mirror → flare, arches cut, lip, well
// and inner wall → glass, pillars and details cut from the skin faces along their
// outlines, in the view each is drawn in, both halves
// → placeholder wheels.
//
// The bare shape (shape.ts) brings its own closed surface and takes steps 4–5 and 7 only.
//
// Pure: same car, same mesh. Nothing here changes or adds to the 2D shape: the skin is
// used as given (only the arch flare moves it). World meters: origin between the axles on the ground, front +X,
// up +Y, right side +Z.

import type { Car } from '../../core'
import { bodyForLab3D, drawCoupe, type BodyFor3D, type TopView, type XYZ } from '../lab2d'

/** How far around an arch the flare fades out, meters. */
const FLARE_REACH = 0.09
/** Glass and details lie this far off the skin's faces; pillars over the glass. */
const LIFT: Record<Material, number> = { glass: 0.0015, trim: 0.0015, frame: 0.003, clay: 0, dark: 0 }
/** The pillar is drawn as a line in the 2D data; on the car it is a band this wide. */
const PILLAR_WIDTH = 0.05

export type Material = 'clay' | 'glass' | 'dark' | 'trim' | 'frame'
export const MATERIALS: readonly Material[] = ['clay', 'glass', 'dark', 'trim', 'frame']
export interface Group {
  material: Material
  start: number
  count: number
}
export interface Mesh {
  positions: Float32Array
  normals: Float32Array
  index: Uint32Array
  groups: Group[]
}
export interface Wheel {
  x: number
  y: number
  z: number
  radius: number
  width: number
}
export interface Sculpt {
  mesh: Mesh
  /** The skin alone, closed, before the arches are cut: for checks. */
  skin: { positions: Float32Array; index: Uint32Array }
  wheels: Wheel[]
  /** Lab x (from the front bumper) → world X. */
  toWorldX: (x: number) => number
  data: BodyFor3D
  /** The 2D top view of the same car, for the overlay and checks. */
  top: TopView
  /** Each glass pane, pillar and detail: its outline from the data and its faces in the mesh. */
  areas: PlacedArea[]
  /** The bare shape's cage lines on its surface, as line segments in world meters: hard creases and soft panel lines. */
  panels?: { soft: Float32Array; hard: Float32Array }
  /** Build time, ms, and the part of it spent in bodyForLab3D. */
  ms: number
  msData: number
}

/** A view a shape is drawn in. */
export type View = 'front' | 'rear' | 'side' | 'top'
export interface PlacedArea {
  name: string
  /** The view it is drawn in; none for a pillar band. */
  face?: View
  /** Its outline on the skin, world meters. */
  outline: XYZ[]
  /** Its triangles, into the mesh positions. */
  index: number[]
}

// ── Small vector helpers ────────────────────────────────────────────────

type V = XYZ
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const scale = (a: V, s: number): V => [a[0] * s, a[1] * s, a[2] * s]
const lerp = (a: V, b: V, t: number): V => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
const len = (a: V) => Math.hypot(a[0], a[1], a[2])
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const smooth = (t: number) => t * t * (3 - 2 * t)
/** Where the eye is for each view, from a point on the car: the outside of the half it is on. */
const EYE: Record<View, (p: V) => V> = { front: () => [1, 0, 0], rear: () => [-1, 0, 0], side: (p) => [0, 0, Math.sign(p[2]) || 1], top: () => [0, 1, 0] }

// ── Areas on the skin ───────────────────────────────────────────────────

type P2 = [number, number]
const area2 = (p: P2[]) => p.reduce((s, a, i) => s + a[0] * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * a[1], 0) / 2

/** Ear clipping: triangles of a simple polygon, as index triples. */
function triangulate(poly: P2[]): number[] {
  const idx = poly.map((_, i) => i)
  if (area2(poly) < 0) idx.reverse()
  const out: number[] = []
  const crossAt = (a: P2, b: P2, c: P2) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
  const inTri = (p: P2, a: P2, b: P2, c: P2) => crossAt(a, b, p) > 1e-12 && crossAt(b, c, p) > 1e-12 && crossAt(c, a, p) > 1e-12
  let guard = 0
  while (idx.length > 3 && guard++ < 10000) {
    let cut = false
    for (let i = 0; i < idx.length; i++) {
      const [ia, ib, ic] = [idx[(i + idx.length - 1) % idx.length], idx[i], idx[(i + 1) % idx.length]]
      const [a, b, c] = [poly[ia], poly[ib], poly[ic]]
      if (crossAt(a, b, c) <= 1e-12) continue
      if (idx.some((j) => j !== ia && j !== ib && j !== ic && inTri(poly[j], a, b, c))) continue
      out.push(ia, ib, ic)
      idx.splice(i, 1)
      cut = true
      break
    }
    if (!cut) idx.splice(0, 1) // only a degenerate corner is left: drop it
  }
  if (idx.length === 3) out.push(idx[0], idx[1], idx[2])
  return out
}

/** The part of a convex polygon inside a triangle (Sutherland–Hodgman). */
function clipToTriangle(poly: P2[], tri: P2[]): P2[] {
  const t = area2(tri) < 0 ? [tri[0], tri[2], tri[1]] : tri
  let out = poly
  for (let e = 0; e < 3; e++) {
    const [a, b] = [t[e], t[(e + 1) % 3]]
    const side = (p: P2) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])
    const next: P2[] = []
    for (let i = 0; i < out.length; i++) {
      const [p, q] = [out[i], out[(i + 1) % out.length]]
      const [sp, sq] = [side(p), side(q)]
      if (sp >= 0) next.push(p)
      if (sp >= 0 !== sq >= 0) {
        const k = sp / (sp - sq)
        next.push([p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k])
      }
    }
    out = next
    if (out.length < 3) return []
  }
  return out
}

// ── Building ─────────────────────────────────────────────────────────────

class Builder {
  pos: number[] = []
  nor: number[] = []
  add(p: V, n: V = [0, 0, 0]) {
    this.pos.push(p[0], p[1], p[2])
    this.nor.push(n[0], n[1], n[2])
    return this.pos.length / 3 - 1
  }
  p(i: number): V {
    return [this.pos[3 * i], this.pos[3 * i + 1], this.pos[3 * i + 2]]
  }
  n(i: number): V {
    return [this.nor[3 * i], this.nor[3 * i + 1], this.nor[3 * i + 2]]
  }
}

/** Area-weighted smooth normals over an indexed triangle list. */
function smoothNormals(b: Builder, tris: number[]) {
  const [p, n] = [b.pos, b.nor]
  n.fill(0)
  for (let t = 0; t < tris.length; t += 3) {
    const [a, c, d] = [3 * tris[t], 3 * tris[t + 1], 3 * tris[t + 2]]
    const [ux, uy, uz] = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]]
    const [vx, vy, vz] = [p[d] - p[a], p[d + 1] - p[a + 1], p[d + 2] - p[a + 2]]
    const [fx, fy, fz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]
    n[a] += fx
    n[a + 1] += fy
    n[a + 2] += fz
    n[c] += fx
    n[c + 1] += fy
    n[c + 2] += fz
    n[d] += fx
    n[d + 1] += fy
    n[d + 2] += fz
  }
  for (let i = 0; i < n.length; i += 3) {
    const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1
    n[i] /= l
    n[i + 1] /= l
    n[i + 2] /= l
  }
}

function volume(b: Builder, tris: number[]) {
  const p = b.pos
  let v = 0
  for (let t = 0; t < tris.length; t += 3) {
    const [a, c, d] = [3 * tris[t], 3 * tris[t + 1], 3 * tris[t + 2]]
    v += p[a] * (p[c + 1] * p[d + 2] - p[c + 2] * p[d + 1]) + p[a + 1] * (p[c + 2] * p[d] - p[c] * p[d + 2]) + p[a + 2] * (p[c] * p[d + 1] - p[c + 1] * p[d])
  }
  return v / 6
}

interface Arch {
  x: number
  y: number
  radius: number
  lip: number
  flare: number
  /** Inner wall of the wheel well, half width. */
  inner: number
}

/** A closed body surface, both halves, lab meters: points and quads (4 indices each, wound alike). */
export interface Surface {
  points: XYZ[]
  quads: number[]
}
export interface SculptOptions {
  /** Another body made from the data (the bare shape's), in place of the 2D skin. */
  surface?: (data: BodyFor3D) => Surface
  /** Lay the glass, pillars and details. Default true. */
  areas?: boolean
  /** Push the surface out round the arches (`arches.flare`). Default true. */
  flare?: boolean
}

export function buildSculpt(car: Car, opts: SculptOptions = {}): Sculpt {
  const t0 = performance.now()
  const g = drawCoupe(car)
  const data = bodyForLab3D(g)
  const msData = performance.now() - t0
  return finish(g, data, opts, opts.surface ? opts.surface(data) : null, t0, msData)
}

function finish(g: ReturnType<typeof drawCoupe>, data: BodyFor3D, opts: SculptOptions, surface: Surface | null, t0: number, msData: number): Sculpt {
  const mid = (data.arches.front.x + data.arches.rear.x) / 2
  const toWorldX = (x: number) => mid - x
  const wheels: Wheel[] = (['front', 'rear'] as const).flatMap((k) => {
    const { center, radius, width } = data.wheels[k]
    return [1, -1].map((side) => ({ x: toWorldX(center[0]), y: center[1], z: side * center[2], radius, width }))
  })
  const arches: Arch[] = [data.arches.front, data.arches.rear]
  const b = new Builder()
  const world = ([x, y, z]: V): V => [toWorldX(x), y, z]
  let tris: number[] = []
  let sillLine: V[]
  if (surface) {
    // 1–3 · A whole closed surface: flared around the arches like the skin, then faces.
    const pts = surface.points.map((p) => [...p] as V)
    const nor = pts.map((): V => [0, 0, 0])
    for (let q = 0; q < surface.quads.length; q += 4) {
      const [i0, i1, i2, i3] = surface.quads.slice(q, q + 4)
      const n = cross(sub(pts[i2], pts[i0]), sub(pts[i3], pts[i1]))
      for (const i of [i0, i1, i2, i3]) nor[i] = add(nor[i], n)
    }
    const vol = (() => {
      let v = 0
      for (let q = 0; q < surface.quads.length; q += 4) {
        const [i0, i1, i2, i3] = surface.quads.slice(q, q + 4)
        v += dot(pts[i0], cross(pts[i1], pts[i2])) + dot(pts[i0], cross(pts[i2], pts[i3]))
      }
      return v
    })()
    const outward = vol < 0 ? -1 : 1
    pts.forEach((p, i) => {
      if (opts.flare === false) return void b.add(world(p))
      const n = scale(nor[i], outward / (len(nor[i]) || 1))
      const side = Math.sign(p[2]) || 1
      for (const a of arches) {
        if (Math.abs(p[2]) <= a.inner) continue
        const d = Math.hypot(p[0] - a.x, p[1] - a.y) - a.radius
        if (d >= FLARE_REACH) continue
        const out = smooth(Math.min(1, (Math.abs(p[2]) - a.inner) / 0.06)) * smooth(Math.min(1, Math.max(0, (n[2] * side - 0.5) / 0.4)))
        const by = out * a.flare * (d <= 0 ? 1 : 1 - smooth(d / FLARE_REACH))
        for (let c = 0; c < 3; c++) p[c] += by * n[c]
      }
      b.add(world(p))
    })
    for (let q = 0; q < surface.quads.length; q += 4) {
      const [i0, i1, i2, i3] = surface.quads.slice(q, q + 4)
      // Split along the shorter diagonal: the same on both halves, and never across a fold.
      if (len(sub(pts[i0], pts[i2])) <= len(sub(pts[i1], pts[i3]))) tris.push(i0, i1, i2, i0, i2, i3)
      else tris.push(i0, i1, i3, i1, i2, i3)
    }
    sillLine = data.rows.sill.points
  } else {
    const built = skinFaces(b, data, arches, world)
    tris = built.tris
    sillLine = built.sill
  }
  // Outward faces.
  if (volume(b, tris) < 0) for (let t = 0; t < tris.length; t += 3) [tris[t + 1], tris[t + 2]] = [tris[t + 2], tris[t + 1]]
  smoothNormals(b, tris)
  const skin = { positions: new Float32Array(b.pos), index: new Uint32Array(tris) }
  return cutAndLay(b, tris, skin, sillLine, data, g, opts, arches, wheels, toWorldX, world, t0, msData)
}

/** 1–3 · The 2D skin as given, right half, flared around the arches; mirrored; faces. */
function skinFaces(b: Builder, data: BodyFor3D, arches: Arch[], world: (p: V) => V): { tris: number[]; sill: V[] } {
  const half = data.skin.points.map((col) => col.map((p) => [...p] as V))
  const K = half.length
  const J = half[0].length
  // The flare pushes skin out along its normal, only where it faces sideways, fading in
  // from the well's wall. Normals come from the skin before any point moves.
  const facing = half.map((row, k) =>
    row.map((_, j) => {
      const along = sub(half[Math.min(K - 1, k + 1)][j], half[Math.max(0, k - 1)][j])
      const across = sub(row[Math.min(J - 1, j + 1)], row[Math.max(0, j - 1)])
      const n = cross(along, across)
      const l = len(n) || 1
      return scale(n, Math.sign(n[2]) / l)
    }),
  )
  half.forEach((row, k) =>
    row.forEach((p, j) => {
      for (const a of arches) {
        if (p[2] <= a.inner) continue
        const d = Math.hypot(p[0] - a.x, p[1] - a.y) - a.radius
        if (d >= FLARE_REACH) continue
        const n = facing[k][j]
        const out = smooth(Math.min(1, (p[2] - a.inner) / 0.06)) * smooth(Math.min(1, Math.max(0, (n[2] - 0.5) / 0.4)))
        const by = out * a.flare * (d <= 0 ? 1 : 1 - smooth(d / FLARE_REACH))
        for (let c = 0; c < 3; c++) p[c] += by * n[c]
      }
    }),
  )

  // 2 · Vertices in world meters: right half, then the left half without the center
  // line. The nose and tail tips, where a whole column meets in one point, are one vertex.
  const N = 2 * (J - 1)
  const isTip = (col: V[]) => col.every((p) => len(sub(p, col[0])) < 1e-6)
  const ringIdx: number[][] = half.map((col) => {
    if (isTip(col)) {
      const i = b.add(world(col[0]))
      return Array<number>(N).fill(i)
    }
    const right = col.map((p) => b.add(world(p)))
    const left = col.slice(1, J - 1).map((p) => b.add(world([p[0], p[1], -p[2]])))
    return [...right, ...left.reverse()]
  })

  // 3 · Faces. A quad that meets a tip is one triangle.
  const tris: number[] = []
  for (let k = 0; k < K - 1; k++)
    for (let j = 0; j < N; j++) {
      const j1 = (j + 1) % N
      const [a, c, d, e] = [ringIdx[k][j], ringIdx[k + 1][j], ringIdx[k + 1][j1], ringIdx[k][j1]]
      if (a === e) tris.push(a, c, d)
      else if (c === d) tris.push(a, c, e)
      else tris.push(a, c, d, a, d, e)
    }
  return { tris, sill: half.map((col) => col[data.skin.rows.sill]) }
}

/** 4–7 · Wheel openings cut, wells, glass and details laid, one buffer. */
function cutAndLay(
  b: Builder,
  tris: number[],
  skin: Sculpt['skin'],
  sillLine: V[],
  data: BodyFor3D,
  g: ReturnType<typeof drawCoupe>,
  opts: SculptOptions,
  arches: Arch[],
  wheels: Wheel[],
  toWorldX: (x: number) => number,
  world: (p: V) => V,
  t0: number,
  msData: number,
): Sculpt {
  // 4 · Cut the arches open. Inside = within the arch circle (side view) and outside
  // the well's inner wall. Cut points on the circle are kept for the well.
  const out: Record<Material, number[]> = { clay: [], glass: [], dark: [], trim: [], frame: [] }
  const rims: { a: number; th: number; z: number }[] = []
  // How far inside an arch each skin point is (> 0 inside), and which arch.
  const count = b.pos.length / 3
  // Below the sill line the opening runs straight down to the floor, as on a real car:
  // a circle there would leave the rocker sticking out in thin blades.
  const straight = arches.map((a) => {
    const ends = [a.x - a.radius, a.x + a.radius].map((x) => sillLine.reduce((m, p) => (Math.abs(p[0] - x) < Math.abs(m[0] - x) ? p : m), sillLine[0]))
    return Math.max(...ends.map((p) => p[1]))
  })
  const depth = new Float64Array(count)
  const which = new Uint8Array(count)
  for (let i = 0; i < count; i++) {
    const [x, y, z] = [b.pos[3 * i], b.pos[3 * i + 1], Math.abs(b.pos[3 * i + 2])]
    depth[i] = -Infinity
    arches.forEach((a, k) => {
      const dx = toWorldX(a.x) - x
      const dy = Math.max(y, straight[k]) - a.y
      const v = Math.min((a.radius * a.radius - dx * dx - dy * dy) / (2 * a.radius), z - a.inner)
      if (v > depth[i]) [depth[i], which[i]] = [v, k]
    })
  }
  const val = (i: number) => ({ v: depth[i], arch: which[i] })
  // The floor under each arch: the well's lip, liner and wall stop there.
  const floor = arches.map((a) => {
    let y = Infinity
    for (let i = 0; i < count; i++) if (Math.abs(b.pos[3 * i] - toWorldX(a.x)) < a.radius && Math.abs(b.pos[3 * i + 2]) > a.inner) y = Math.min(y, b.pos[3 * i + 1])
    return y
  })
  const cutVert = (i: number, j: number) => {
    const [vi, vj] = [val(i), val(j)]
    const t = vi.v / (vi.v - vj.v)
    const p = lerp(b.p(i), b.p(j), t)
    const n = lerp(b.n(i), b.n(j), t)
    const arch = vi.v > vj.v ? vi.arch : vj.arch
    const a = arches[arch]
    const ax = toWorldX(a.x)
    const d = Math.hypot(p[0] - ax, p[1] - a.y) || 1
    const side = Math.abs(p[2]) - a.inner > 0.003
    // Below the sill line the cut edge is straight: only x goes onto the opening's edge.
    if (side && p[1] < straight[arch]) {
      const dy = straight[arch] - a.y
      p[0] = ax + Math.sign(p[0] - ax) * Math.sqrt(Math.max(0, a.radius * a.radius - dy * dy))
    }
    // A cut on the arch's circle goes onto it.
    const onCircle = side && p[1] >= straight[arch]
    if (onCircle) {
      p[0] = ax + ((p[0] - ax) * a.radius) / d
      p[1] = a.y + ((p[1] - a.y) * a.radius) / d
      let th = Math.atan2(p[1] - a.y, ax - p[0])
      if (th < -Math.PI / 2) th += 2 * Math.PI
      rims.push({ a: arch, th, z: p[2] })
    }
    return b.add(p, scale(n, 1 / (len(n) || 1)))
  }
  for (let t = 0; t < tris.length; t += 3) {
    const list = out.clay
    if (depth[tris[t]] <= 0 && depth[tris[t + 1]] <= 0 && depth[tris[t + 2]] <= 0) {
      list.push(tris[t], tris[t + 1], tris[t + 2])
      continue
    }
    const tri = [tris[t], tris[t + 1], tris[t + 2]]
    const ins = tri.map((i) => depth[i] > 0)
    if (ins.every(Boolean)) continue
    const poly: number[] = []
    for (let e = 0; e < 3; e++) {
      const [i, j] = [tri[e], tri[(e + 1) % 3]]
      const [a, c] = [ins[e], ins[(e + 1) % 3]]
      if (!a) poly.push(i)
      if (a !== c) poly.push(cutVert(i, j))
    }
    // A cut piece that turned over (a sliver where the circle meets the well's wall) is dropped.
    const was = cross(sub(b.p(tri[1]), b.p(tri[0])), sub(b.p(tri[2]), b.p(tri[0])))
    for (let e = 1; e + 1 < poly.length; e++) {
      const now = cross(sub(b.p(poly[e]), b.p(poly[0])), sub(b.p(poly[e + 1]), b.p(poly[0])))
      const smoothN = add(add(b.n(poly[0]), b.n(poly[e])), b.n(poly[e + 1]))
      if (dot(now, was) > 0 && dot(now, smoothN) > 0) list.push(poly[0], poly[e], poly[e + 1])
    }
  }

  // 5 · Wheel wells: the lip turns in from the cut edge, a dark liner and an inner wall.
  const BINS = 72
  arches.forEach((a, ai) => {
    const ax = toWorldX(a.x)
    for (const side of [1, -1]) {
      const pts = rims.filter((r) => r.a === ai && Math.sign(r.z) === side)
      if (pts.length < 4) continue
      const lo = pts.reduce((m, r) => Math.min(m, r.th), Infinity)
      const hi = pts.reduce((m, r) => Math.max(m, r.th), -Infinity)
      const bins: (number | undefined)[] = Array(BINS + 1).fill(undefined)
      for (const r of pts) {
        const i = Math.round(((r.th - lo) / (hi - lo)) * BINS)
        bins[i] = Math.max(bins[i] ?? 0, Math.abs(r.z))
      }
      const filled = bins.map((z, i) => ({ th: lo + ((hi - lo) * i) / BINS, z })).filter((s): s is { th: number; z: number } => s.z !== undefined)
      const at = (th: number, z: number): V => [ax - a.radius * Math.cos(th), a.y + a.radius * Math.sin(th), side * z]
      const toCenter = (th: number): V => [Math.cos(th), -Math.sin(th), 0]
      const strip = (from: (s: { z: number }) => number, to: (s: { z: number }) => number, list: number[]) => {
        const rows = filled.map((s) => [b.add(at(s.th, from(s)), toCenter(s.th)), b.add(at(s.th, to(s)), toCenter(s.th))])
        for (let i = 0; i + 1 < rows.length; i++) face(b, list, [rows[i][0], rows[i + 1][0], rows[i + 1][1], rows[i][1]], toCenter((filled[i].th + filled[i + 1].th) / 2))
      }
      strip((s) => s.z, (s) => Math.max(a.inner, s.z - a.lip), out.clay)
      strip((s) => Math.max(a.inner, s.z - a.lip), () => a.inner, out.dark)
      // Inner wall: the whole circle down to the floor, at the well's inner side, so the
      // floor's edge never shows below it.
      const wallN: V = [0, 0, side]
      const c = b.add([ax, a.y, side * a.inner], wallN)
      const th0 = Math.asin(Math.max(-1, Math.min(1, (floor[ai] - a.y) / a.radius)))
      const WALL = 48
      const arc = Array.from({ length: WALL + 1 }, (_, i) => b.add(at(th0 + ((Math.PI - 2 * th0) * i) / WALL, a.inner), wallN))
      for (let i = 0; i + 1 < arc.length; i++) face(b, out.dark, [c, arc[i], arc[i + 1]], wallN)
      face(b, out.dark, [c, arc[arc.length - 1], arc[0]], wallN)
    }
  })

  // 6 · Glass, pillars and details. Every outline lies on the skin. Each is seen in the
  // view it is drawn in, and the skin faces under it are cut along it there, so its
  // edges are the drawn ones and the pieces lie on the skin's own faces. The pillars are
  // lines, drawn as even bands seen along the skin's own normal.
  const { windshield, sideWindow, rearWindow, pillar } = data.glass
  const mirror = (p: V): V => [p[0], p[1], -p[2]]
  /** Both halves, in world meters: an open outline is closed by its mirror. */
  const halves = (points: V[], open: boolean): V[][] =>
    open ? [[...points, ...points.slice().reverse().map(mirror)].map(world)] : [points.map(world), points.map((p) => world(mirror(p)))]
  type Area = { name: string; outline: V[]; material: Material; face?: View; line?: true }
  const areas: Area[] = opts.areas === false ? [] : [
    ...halves(windshield, true).map((outline) => ({ name: 'windshield', outline, material: 'glass' as const, face: 'top' as const })),
    ...halves(rearWindow, true).map((outline) => ({ name: 'rearWindow', outline, material: 'glass' as const, face: 'top' as const })),
    ...halves(sideWindow, false).map((outline) => ({ name: 'sideWindow', outline, material: 'glass' as const, face: 'side' as const })),
    // The windshield's side edge is also the side window's front edge: the A-pillar.
    ...[pillar, windshieldSide(windshield)].flatMap((l, k) => halves(l, false).map((outline) => ({ name: k ? 'aPillar' : 'bPillar', outline, line: true as const, material: 'frame' as const }))),
    ...Object.entries(data.details).flatMap(([name, d]) => halves(d.points, d.open).map((outline) => ({ name, outline, material: 'trim' as const, face: d.face }))),
  ]
  const placed: PlacedArea[] = []
  const P = b.pos
  const nearest = (p: V) => {
    let [best, at] = [Infinity, 0]
    for (let i = 0; i < count; i++) {
      const d = (P[3 * i] - p[0]) ** 2 + (P[3 * i + 1] - p[1]) ** 2 + (P[3 * i + 2] - p[2]) ** 2
      if (d < best) [best, at] = [d, i]
    }
    return at
  }
  for (const ar of areas) {
    // The view: the one it is drawn in, looking at the half it is on; a band, along the skin.
    const mean = scale(ar.outline.reduce(add), 1 / ar.outline.length)
    const d = ar.face ? EYE[ar.face](mean) : ar.outline.map((p) => b.n(nearest(p))).reduce(add)
    const w = scale(d, 1 / (len(d) || 1))
    const mine: number[] = []
    const e1 = cross(Math.abs(w[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], w)
    const eu = scale(e1, 1 / len(e1))
    const ev = cross(w, eu)
    const flatOf = (p: V): P2 => [dot(p, eu), dot(p, ev)]
    const flat = ar.line ? bandFlat(ar.outline.map(flatOf), PILLAR_WIDTH) : ar.outline.map(flatOf)
    // The outline split once into triangles.
    const cut = triangulate(flat)
    const shape: P2[][] = []
    for (let k = 0; k < cut.length; k += 3) shape.push([flat[cut[k]], flat[cut[k + 1]], flat[cut[k + 2]]])
    const [lu, hu] = [Math.min(...flat.map((q) => q[0])), Math.max(...flat.map((q) => q[0]))]
    const [lv, hv] = [Math.min(...flat.map((q) => q[1])), Math.max(...flat.map((q) => q[1]))]
    // Only the skin from the outline's own depth toward the eye: the far side and the floor never count.
    const near = Math.min(...ar.outline.map((p) => dot(p, w))) - PILLAR_WIDTH
    for (let t = 0; t < tris.length; t += 3) {
      const ids = [tris[t], tris[t + 1], tris[t + 2]]
      if (ids.every((i) => P[3 * i] * w[0] + P[3 * i + 1] * w[1] + P[3 * i + 2] * w[2] < near)) continue
      if (ids.some((i) => depth[i] > 0)) continue // in a wheel opening
      const P3 = ids.map((i) => b.p(i))
      const f = cross(sub(P3[1], P3[0]), sub(P3[2], P3[0]))
      if (dot(f, w) <= 1e-9 * len(f)) continue // faces away from the view
      const T = P3.map(flatOf)
      if (T.every((q) => q[0] < lu) || T.every((q) => q[0] > hu) || T.every((q) => q[1] < lv) || T.every((q) => q[1] > hv)) continue
      const det = (T[1][0] - T[0][0]) * (T[2][1] - T[0][1]) - (T[2][0] - T[0][0]) * (T[1][1] - T[0][1])
      if (Math.abs(det) < 1e-14) continue
      const N3 = ids.map((i) => b.n(i))
      // A face where the skin folds back (against its own smooth normals) carries nothing:
      // a pane laid there would turn over with it. The clay below still shows the fold.
      if (dot(f, add(add(N3[0], N3[1]), N3[2])) <= 0) continue
      const lay = (q: P2) => {
        const s1 = ((q[0] - T[0][0]) * (T[2][1] - T[0][1]) - (T[2][0] - T[0][0]) * (q[1] - T[0][1])) / det
        const s2 = ((T[1][0] - T[0][0]) * (q[1] - T[0][1]) - (q[0] - T[0][0]) * (T[1][1] - T[0][1])) / det
        const k = [1 - s1 - s2, s1, s2]
        const p = add(add(scale(P3[0], k[0]), scale(P3[1], k[1])), scale(P3[2], k[2]))
        const n = add(add(scale(N3[0], k[0]), scale(N3[1], k[1])), scale(N3[2], k[2]))
        // Lifted along the smooth normal: pieces on neighbouring faces meet without a crack.
        const nn = scale(n, 1 / (len(n) || 1))
        return b.add(add(p, scale(nn, LIFT[ar.material])), nn)
      }
      // The part of this face inside the outline: the face against each of the outline's
      // own triangles, two convex shapes, so every piece is exact and convex. Each piece
      // is mapped back onto the face's own plane.
      for (const O of shape) {
        if (Math.max(...O.map((q) => q[0])) < Math.min(...T.map((q) => q[0])) || Math.min(...O.map((q) => q[0])) > Math.max(...T.map((q) => q[0]))) continue
        if (Math.max(...O.map((q) => q[1])) < Math.min(...T.map((q) => q[1])) || Math.min(...O.map((q) => q[1])) > Math.max(...T.map((q) => q[1]))) continue
        const piece = clipToTriangle(O, T)
        if (piece.length < 3) continue
        const vid = piece.map(lay)
        for (let k = 1; k + 1 < vid.length; k++) {
          const [i0, i1, i2] = [vid[0], vid[k], vid[k + 1]]
          // Wound like the skin face. Its own corners' shading normals must agree once it is
          // lifted: on a fold, or on a sliver smaller than the lift, they don't, and it is
          // left out (the clay under it still shows).
          const n = cross(sub(b.p(i1), b.p(i0)), sub(b.p(i2), b.p(i0)))
          // Slivers under 0.1 mm² are left out: far too small to see, and too thin to keep
          // their winding once the mesh is stored in 32-bit floats.
          if (len(n) / 2 < 1e-7) continue
          const flip = dot(n, f) < 0
          if (dot(flip ? scale(n, -1) : n, add(add(b.n(i0), b.n(i1)), b.n(i2))) <= 0) continue
          const face3 = flip ? [i0, i2, i1] : [i0, i1, i2]
          out[ar.material].push(...face3)
          mine.push(...face3)
        }
      }
    }
    placed.push({ name: ar.name, face: ar.face, outline: ar.outline, index: mine })
  }

  // 7 · One buffer, one group per material.
  const groups: Group[] = []
  const index = new Uint32Array(Object.values(out).reduce((n, l) => n + l.length, 0))
  let at = 0
  for (const material of MATERIALS) {
    groups.push({ material, start: at, count: out[material].length })
    index.set(out[material], at)
    at += out[material].length
  }
  const mesh: Mesh = { positions: new Float32Array(b.pos), normals: new Float32Array(b.nor), index, groups }
  return { mesh, skin, wheels, toWorldX, data, top: g.top, areas: placed, ms: performance.now() - t0, msData }
}

/** Adds a polygon fan, each face wound to look along `want`; edge-on slivers are left out. */
function face(b: Builder, list: number[], poly: number[], want: V) {
  for (let i = 1; i + 1 < poly.length; i++) {
    const n = cross(sub(b.p(poly[i]), b.p(poly[0])), sub(b.p(poly[i + 1]), b.p(poly[0])))
    const d = dot(n, want)
    if (Math.abs(d) < 0.2 * len(n) * len(want)) continue
    list.push(...(d < 0 ? [poly[0], poly[i + 1], poly[i]] : [poly[0], poly[i], poly[i + 1]]))
  }
}

/** A line as a band `width` wide around it, closed, in a flat view. */
function bandFlat(points: P2[], width: number): P2[] {
  const h = width / 2
  // Each end runs on by half the width, so the band covers the corners of the panes it parts.
  const on = (a: P2, b: P2): P2 => {
    const l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1
    return [a[0] + ((a[0] - b[0]) * h) / l, a[1] + ((a[1] - b[1]) * h) / l]
  }
  const line = [on(points[0], points[1]), ...points, on(points[points.length - 1], points[points.length - 2])]
  const side = (k: number): P2[] =>
    line.map((p, i) => {
      const [a, c] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]]
      const [dx, dy] = [c[0] - a[0], c[1] - a[1]]
      const l = Math.hypot(dx, dy) || 1
      return [p[0] + (k * h * dy) / l, p[1] - (k * h * dx) / l]
    })
  return [...side(1), ...side(-1).reverse()]
}

/** The windshield's side edge, from its outer base corner (widest) up to its top corner (farthest back). */
function windshieldSide(w: V[]): V[] {
  const corner = w.reduce((m, p, i) => (p[2] > w[m][2] ? i : m), 0)
  const top = w.reduce((m, p, i) => (p[0] > w[m][0] ? i : m), 0)
  return w.slice(Math.min(corner, top), Math.max(corner, top) + 1)
}

