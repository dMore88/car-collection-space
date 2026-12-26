// The sculpted coupe: the 2D Lab's closed skin, mirrored, with the wheel openings cut
// open and the glass and details laid on it.
//
// car → bodyForLab3D → skin (right half) + its mirror → flare, arches cut, lip, well
// and inner wall → glass, pillars and details cut from the skin faces along their
// outlines, in the view each is drawn in, both halves
// → placeholder wheels.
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
  /** Build time, ms, and the part of it spent in bodyForLab3D. */
  ms: number
  msData: number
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

/** The part of a polygon (concave is fine) inside a triangle (Sutherland–Hodgman). */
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

type Axis = 0 | 1 | 2
const PLANE: Record<Axis, [number, number]> = { 0: [2, 1], 1: [0, 2], 2: [0, 1] }

/** Finds the skin along one axis: faces that look along it, binned on the other two. */
function projector(b: Builder, tris: number[], axis: Axis, near: (u: number, v: number) => boolean) {
  const [u, v] = PLANE[axis]
  const CELL = 0.03
  const cells = new Map<number, number[]>()
  const key = (i: number, j: number) => (i + 512) * 2048 + j + 512
  const P = b.pos
  for (let t = 0; t < tris.length; t += 3) {
    const [a, c, d] = [3 * tris[t], 3 * tris[t + 1], 3 * tris[t + 2]]
    if (!near((P[a + u] + P[c + u] + P[d + u]) / 3, (P[a + v] + P[c + v] + P[d + v]) / 3)) continue
    const [A, B, C] = [b.p(tris[t]), b.p(tris[t + 1]), b.p(tris[t + 2])]
    // Only faces that look along this axis can carry a detail seen along it.
    const f = cross(sub(B, A), sub(C, A))
    if (Math.abs(f[axis]) < 0.02 * len(f)) continue
    const i0 = Math.floor(Math.min(A[u], B[u], C[u]) / CELL)
    const i1 = Math.floor(Math.max(A[u], B[u], C[u]) / CELL)
    const j0 = Math.floor(Math.min(A[v], B[v], C[v]) / CELL)
    const j1 = Math.floor(Math.max(A[v], B[v], C[v]) / CELL)
    for (let i = i0; i <= i1; i++)
      for (let j = j0; j <= j1; j++) {
        const k = key(i, j)
        const list = cells.get(k)
        if (list) list.push(t)
        else cells.set(k, [t])
      }
  }
  /** The outermost skin point along `dir` (±1) through p, with its normal. */
  return (p: V, dir: number): { p: V; n: V } | null => {
    const N = b.nor
    let best = -Infinity
    let hit: [number, number, number, number] | null = null // face, s, r, depth
    for (const t of cells.get(key(Math.floor(p[u] / CELL), Math.floor(p[v] / CELL))) ?? []) {
      const [a, c, d] = [3 * tris[t], 3 * tris[t + 1], 3 * tris[t + 2]]
      const [au, av, bu, bv, cu, cv] = [P[a + u], P[a + v], P[c + u], P[c + v], P[d + u], P[d + v]]
      const det = (bu - au) * (cv - av) - (cu - au) * (bv - av)
      if (Math.abs(det) < 1e-14) continue
      const s = ((p[u] - au) * (cv - av) - (cu - au) * (p[v] - av)) / det
      const r = ((bu - au) * (p[v] - av) - (p[u] - au) * (bv - av)) / det
      if (s < -1e-9 || r < -1e-9 || s + r > 1 + 1e-9) continue
      const at = P[a + axis] + s * (P[c + axis] - P[a + axis]) + r * (P[d + axis] - P[a + axis])
      if (at * dir <= best) continue
      best = at * dir
      hit = [t, s, r, at]
    }
    if (!hit) return null
    const [t, s, r, at] = hit
    const [a, c, d] = [3 * tris[t], 3 * tris[t + 1], 3 * tris[t + 2]]
    const q: V = [...p]
    q[axis] = at
    const n: V = [0, 1, 2].map((k) => (1 - s - r) * N[a + k] + s * N[c + k] + r * N[d + k]) as V
    return { p: q, n: scale(n, 1 / (len(n) || 1)) }
  }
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

export function buildSculpt(car: Car): Sculpt {
  const t0 = performance.now()
  const g = drawCoupe(car)
  const data = bodyForLab3D(g)
  const msData = performance.now() - t0
  const mid = (data.arches.front.x + data.arches.rear.x) / 2
  const toWorldX = (x: number) => mid - x
  const wheels: Wheel[] = (['front', 'rear'] as const).flatMap((k) => {
    const { center, radius, width } = data.wheels[k]
    return [1, -1].map((side) => ({ x: toWorldX(center[0]), y: center[1], z: side * center[2], radius, width }))
  })
  const arches: Arch[] = [data.arches.front, data.arches.rear]

  // 1 · The skin as given, right half, flared around the arches.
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
  const b = new Builder()
  const world = ([x, y, z]: V): V => [toWorldX(x), y, z]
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
  // Outward faces.
  if (volume(b, tris) < 0) for (let t = 0; t < tris.length; t += 3) [tris[t + 1], tris[t + 2]] = [tris[t + 2], tris[t + 1]]
  smoothNormals(b, tris)
  const skin = { positions: new Float32Array(b.pos), index: new Uint32Array(tris) }

  // 4 · Cut the arches open. Inside = within the arch circle (side view) and outside
  // the well's inner wall. Cut points on the circle are kept for the well.
  const out: Record<Material, number[]> = { clay: [], glass: [], dark: [], trim: [], frame: [] }
  const rims: { a: number; th: number; z: number }[] = []
  // How far inside an arch each skin point is (> 0 inside), and which arch.
  const count = b.pos.length / 3
  const depth = new Float64Array(count)
  const which = new Uint8Array(count)
  for (let i = 0; i < count; i++) {
    const [x, y, z] = [b.pos[3 * i], b.pos[3 * i + 1], Math.abs(b.pos[3 * i + 2])]
    depth[i] = -Infinity
    arches.forEach((a, k) => {
      const dx = toWorldX(a.x) - x
      const v = Math.min((a.radius * a.radius - dx * dx - (y - a.y) ** 2) / (2 * a.radius), z - a.inner)
      if (v > depth[i]) [depth[i], which[i]] = [v, k]
    })
  }
  const val = (i: number) => ({ v: depth[i], arch: which[i] })
  const cutVert = (i: number, j: number) => {
    const [vi, vj] = [val(i), val(j)]
    const t = vi.v / (vi.v - vj.v)
    const p = lerp(b.p(i), b.p(j), t)
    const n = lerp(b.n(i), b.n(j), t)
    const arch = vi.v > vj.v ? vi.arch : vj.arch
    const a = arches[arch]
    const ax = toWorldX(a.x)
    const onCircle = Math.abs(p[2]) - a.inner > 0.003
    if (onCircle) {
      const d = Math.hypot(p[0] - ax, p[1] - a.y) || 1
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
      // Inner wall: the circle above the floor, at the well's inner side.
      const wallN: V = [0, 0, side]
      const c = b.add([ax, a.y, side * a.inner], wallN)
      const arc = filled.map((s) => b.add(at(s.th, a.inner), wallN))
      for (let i = 0; i + 1 < arc.length; i++) face(b, out.dark, [c, arc[i], arc[i + 1]], wallN)
      face(b, out.dark, [c, arc[arc.length - 1], arc[0]], wallN)
    }
  })

  // 6 · Glass, pillar and details: each outline is split into small faces in the view
  // it is drawn in, and every point is laid on the skin, so the edges are the outline's.
  type Area = { points: V[]; open: boolean; axis: Axis; material: Material }
  const VIEW_AXIS: Record<'front' | 'rear' | 'side' | 'top', Axis> = { front: 0, rear: 0, side: 2, top: 1 }
  const { windshield, sideWindow, rearWindow, pillar } = data.glass
  const areas: Area[] = [
    { points: windshield, open: true, axis: 1, material: 'glass' },
    { points: rearWindow, open: true, axis: 1, material: 'glass' },
    { points: sideWindow, open: false, axis: 2, material: 'glass' },
    { points: band(pillar, PILLAR_WIDTH), open: false, axis: 2, material: 'frame' },
    // The windshield's side edge is also the side window's front edge: the A-pillar, drawn the same way.
    { points: band(windshieldSide(windshield), PILLAR_WIDTH), open: false, axis: 2, material: 'frame' },
    ...Object.values(data.details).map((d): Area => ({ points: d.points, open: d.open, axis: VIEW_AXIS[d.face], material: 'trim' })),
  ]
  // Both halves of every area, in world meters: an open one is closed by its mirror.
  const placed = areas.flatMap((ar) => {
    const mirror = (p: V): V => [p[0], p[1], -p[2]]
    if (ar.open) return [{ ...ar, points: [...ar.points, ...ar.points.slice().reverse().map(mirror)].map(world) }]
    return [1, -1].map((side) => ({ ...ar, points: ar.points.map((p) => world(side === 1 ? p : mirror(p))) }))
  })
  const PAD = 0.1
  const finders = new Map<Axis, ReturnType<typeof projector>>()
  for (const axis of [0, 1, 2] as Axis[]) {
    const mine = placed.filter((ar) => ar.axis === axis)
    if (!mine.length) continue
    const [u, v] = PLANE[axis]
    const boxes = mine.map((ar) => [u, v].map((k) => [Math.min(...ar.points.map((p) => p[k])) - PAD, Math.max(...ar.points.map((p) => p[k])) + PAD]))
    finders.set(axis, projector(b, tris, axis, (a, c) => boxes.some(([[lu, hu], [lv, hv]]) => a >= lu && a <= hu && c >= lv && c <= hv)))
  }
  for (const ar of placed) {
    const [u, v] = PLANE[ar.axis]
    const find = finders.get(ar.axis)!
    const level = ar.points.reduce((sum, p) => sum + p[ar.axis], 0) / ar.points.length
    // Look from outside: the side of the car the area is on.
    const dir = ar.axis === 1 ? 1 : Math.sign(level) || 1
    const flat = ar.points.map((p): P2 => [p[u], p[v]])
    const [lu, hu] = [Math.min(...flat.map((q) => q[0])), Math.max(...flat.map((q) => q[0]))]
    const [lv, hv] = [Math.min(...flat.map((q) => q[1])), Math.max(...flat.map((q) => q[1]))]
    const P = b.pos
    for (let t = 0; t < tris.length; t += 3) {
      const [a3, b3, c3] = [3 * tris[t], 3 * tris[t + 1], 3 * tris[t + 2]]
      if (Math.max(P[a3 + u], P[b3 + u], P[c3 + u]) < lu || Math.min(P[a3 + u], P[b3 + u], P[c3 + u]) > hu) continue
      if (Math.max(P[a3 + v], P[b3 + v], P[c3 + v]) < lv || Math.min(P[a3 + v], P[b3 + v], P[c3 + v]) > hv) continue
      const ids = [tris[t], tris[t + 1], tris[t + 2]]
      if (ids.some((i) => depth[i] > 0)) continue // in a wheel opening
      const P3 = ids.map((i) => b.p(i))
      const f = cross(sub(P3[1], P3[0]), sub(P3[2], P3[0]))
      if (f[ar.axis] * dir <= 0) continue // faces away from the view
      // Only the layer the eye sees in that view.
      const c = scale(add(add(P3[0], P3[1]), P3[2]), 1 / 3)
      const hit = find(c, dir)
      if (!hit || Math.abs(hit.p[ar.axis] - c[ar.axis]) > 0.004) continue
      // The part of this face inside the outline, mapped back onto the face's own plane.
      const T = P3.map((p): P2 => [p[u], p[v]])
      const piece = clipToTriangle(flat, T)
      if (piece.length < 3) continue
      const det = (T[1][0] - T[0][0]) * (T[2][1] - T[0][1]) - (T[2][0] - T[0][0]) * (T[1][1] - T[0][1])
      if (Math.abs(det) < 1e-14) continue
      const N3 = ids.map((i) => b.n(i))
      const vid = piece.map((q) => {
        const s1 = ((q[0] - T[0][0]) * (T[2][1] - T[0][1]) - (T[2][0] - T[0][0]) * (q[1] - T[0][1])) / det
        const s2 = ((T[1][0] - T[0][0]) * (q[1] - T[0][1]) - (q[0] - T[0][0]) * (T[1][1] - T[0][1])) / det
        const w = [1 - s1 - s2, s1, s2]
        const p = add(add(scale(P3[0], w[0]), scale(P3[1], w[1])), scale(P3[2], w[2]))
        const n = add(add(scale(N3[0], w[0]), scale(N3[1], w[1])), scale(N3[2], w[2]))
        // Lifted along the smooth normal: pieces on neighbouring faces meet without a crack.
        const nn = scale(n, 1 / (len(n) || 1))
        return b.add(add(p, scale(nn, LIFT[ar.material])), nn)
      })
      const tri = triangulate(piece)
      for (let k = 0; k < tri.length; k += 3) {
        const [i0, i1, i2] = [vid[tri[k]], vid[tri[k + 1]], vid[tri[k + 2]]]
        const n = cross(sub(b.p(i1), b.p(i0)), sub(b.p(i2), b.p(i0)))
        out[ar.material].push(...(dot(n, f) < 0 ? [i0, i2, i1] : [i0, i1, i2]))
      }
    }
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
  return { mesh, skin, wheels, toWorldX, data, top: g.top, ms: performance.now() - t0, msData }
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

/** A line drawn in the side view as a band `width` wide around it, closed. */
function band(line: V[], width: number): V[] {
  const h = width / 2
  const side = (k: number): V[] =>
    line.map((p, i) => {
      const [a, c] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]]
      const [dx, dy] = [c[0] - a[0], c[1] - a[1]]
      const l = Math.hypot(dx, dy) || 1
      return [p[0] + (k * h * dy) / l, p[1] - (k * h * dx) / l, p[2]]
    })
  return [...side(1), ...side(-1).reverse()]
}

/** The windshield's side edge, from its outer base corner (widest) up to its top corner (farthest back). */
function windshieldSide(w: V[]): V[] {
  const corner = w.reduce((m, p, i) => (p[2] > w[m][2] ? i : m), 0)
  const top = w.reduce((m, p, i) => (p[0] > w[m][0] ? i : m), 0)
  return w.slice(Math.min(corner, top), Math.max(corner, top) + 1)
}
