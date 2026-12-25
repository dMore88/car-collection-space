// The sculpted coupe: one smooth, closed skin through the 2D Lab's 8 lines × 14 cuts.
//
// car → bodyForLab3D → lines along (through the 14 cuts) → sections across (through
// the 8 lines, mirrored at the center) → nose and tail caps → arches cut open, with
// lip, flare and a dark well → glass faces, details, placeholder wheels.
//
// Sharpness from the data sets the tangents: 0 is a smooth curve, 1 a corner.
// Pure: same car, same mesh. World meters: origin between the axles on the ground,
// front +X, up +Y, right side +Z.

import type { Car } from '../../core'
import { bodyForLab3D, drawCoupe, ROWS, type BodyFor3D, type TopView, type XYZ } from '../lab2d'
import { tires } from '../lab2d/plan'

/** Samples between two cuts, and between two lines. */
const ALONG = 12
const ACROSS = 10
/** Rings from the end of the skin to the nose or tail tip. */
const CAP = 8
/** How far around an arch the flare fades out, meters. */
const FLARE_REACH = 0.09

export type Material = 'clay' | 'glass' | 'dark' | 'trim'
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
  /** Build time, ms. */
  ms: number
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
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const smooth = (t: number) => t * t * (3 - 2 * t)

/**
 * A C1 curve through every point (centripetal Hermite, Bessel tangents). At a point
 * with sharp 1 each side takes its own chord, so the joint becomes a corner.
 */
export function curve(p: readonly V[], sharp: readonly number[], steps: number): V[] {
  const n = p.length
  const h = p.slice(1).map((q, i) => Math.max(1e-6, Math.sqrt(len(sub(q, p[i])))))
  const c = h.map((d, i) => scale(sub(p[i + 1], p[i]), 1 / d))
  const m = p.map((_, i) => (i === 0 ? c[0] : i === n - 1 ? c[n - 2] : scale(add(scale(c[i - 1], h[i]), scale(c[i], h[i - 1])), 1 / (h[i - 1] + h[i]))))
  const out: V[] = [[...p[0]]]
  for (let i = 0; i < n - 1; i++) {
    const t0 = lerp(m[i], c[i], sharp[i])
    const t1 = lerp(m[i + 1], c[i], sharp[i + 1])
    for (let k = 1; k <= steps; k++) {
      const t = k / steps
      const [t2, t3] = [t * t, t * t * t]
      const [b0, b1, b2, b3] = [2 * t3 - 3 * t2 + 1, t3 - 2 * t2 + t, 3 * t2 - 2 * t3, t3 - t2]
      out.push([0, 1, 2].map((a) => b0 * p[i][a] + b1 * h[i] * t0[a] + b2 * p[i + 1][a] + b3 * h[i] * t1[a]) as V)
    }
  }
  return out
}

/** A value given per cut, read at an along sample, eased between cuts. */
const atSample = (perCut: readonly number[], k: number) => {
  const c = Math.min(perCut.length - 2, Math.floor(k / ALONG))
  return mix(perCut[c], perCut[c + 1], smooth(k / ALONG - c))
}

// ── The skin ─────────────────────────────────────────────────────────────

/** `half[k][j]`: k along (cut to cut), j across (roof center → floor center), right half. */
function halfSkin(b: BodyFor3D): V[][] {
  const rows = ROWS.map((r) => b.rows[r])
  const lines = rows.map((r) => curve(r.points, r.sharpAlong, ALONG))
  const mirror = ([x, y, z]: V): V => [x, y, -z]
  return lines[0].map((_, k) => {
    const q = lines.map((l) => l[k])
    const s = rows.map((r) => atSample(r.sharpAcross, k))
    // Two lines of the other half on each side, so the center has the car's own slope.
    const chain = [mirror(q[2]), mirror(q[1]), ...q, mirror(q[6]), mirror(q[5])]
    const sharp = [s[2], s[1], ...s, s[6], s[5]]
    const all = curve(chain, sharp, ACROSS).slice(2 * ACROSS, 9 * ACROSS + 1)
    all[0][2] = 0
    all[all.length - 1][2] = 0
    return all
  })
}

/**
 * Rings from the last section to the tip on the center line: a shallow dome whose
 * edge leaves the section along the skin's own slope (eased by the cut's sharpness).
 */
function cap(ring: V[], next: V[], tip: V, sharp: number[]): V[][] {
  const n = ring.length
  const tipSharp = sharp.reduce((a, b) => a + b, 0) / n
  // Per point: offset from the tip across (y, z), depth to the tip (x) and the slope there.
  const plain = ring.map((r, j): V => {
    const [wy, wz] = [r[1] - tip[1], r[2]]
    const a = sub(next[j], r)
    const ayz = a[1] * a[1] + a[2] * a[2]
    const dx = r[0] - tip[0]
    let slope = ayz > 1e-12 ? (a[0] * (wy * a[1] + wz * a[2])) / ayz : dx
    slope = Math.sign(dx) * Math.min(3 * Math.abs(dx) + 0.05, Math.max(0, slope * Math.sign(dx)))
    return [wy, wz, mix(slope, dx, sharp[j])]
  })
  // The section's corners fade toward the tip, so they don't run into it as creases.
  let cur = new Float64Array(n * 4)
  plain.forEach((p, j) => cur.set([p[0], p[1], p[2], ring[j][0] - tip[0]], 4 * j))
  let nxt = new Float64Array(n * 4)
  for (let it = 0; it < 80; it++) {
    for (let j = 0; j < n; j++) {
      const [l, r] = [4 * ((j + n - 1) % n), 4 * ((j + 1) % n)]
      for (let k = 0; k < 4; k++) nxt[4 * j + k] = 0.5 * cur[4 * j + k] + 0.25 * (cur[l + k] + cur[r + k])
    }
    ;[cur, nxt] = [nxt, cur]
  }
  const soft = Array.from({ length: n }, (_, j) => Array.from(cur.subarray(4 * j, 4 * j + 4)))
  const out: V[][] = []
  for (let l = 1; l < CAP; l++) {
    const s = 1 - l / CAP
    const w = 1 - s ** 1.5
    out.push(
      plain.map((p, j) => {
        const [wy, wz, slope, dx] = [0, 1, 2, 3].map((k) => mix(k < 3 ? p[k] : ring[j][0] - tip[0], soft[j][k], w))
        // Hermite in s: from the tip (flat when soft, straight when sharp) to the section's own slope.
        const start = dx * tipSharp
        const x = tip[0] + (s * s * s - 2 * s * s + s) * start + (3 * s * s - 2 * s * s * s) * dx + (s * s * s - s * s) * slope
        return [x, tip[1] + wy * s, wz * s]
      }),
    )
  }
  return out
}

/** Finds the skin along x or z: triangles binned on the other two axes. */
function projector(b: Builder, tris: number[], axis: 0 | 2, near: (u: number, v: number) => boolean) {
  const [u, v] = axis === 0 ? [1, 2] : [0, 1]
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
    if (Math.abs(f[axis]) < 0.3 * len(f)) continue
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
    let best: { p: V; n: V } | null = null
    for (const t of cells.get(key(Math.floor(p[u] / CELL), Math.floor(p[v] / CELL))) ?? []) {
      const [ia, ib, ic] = [tris[t], tris[t + 1], tris[t + 2]]
      const [A, B, C] = [b.p(ia), b.p(ib), b.p(ic)]
      const d = (B[u] - A[u]) * (C[v] - A[v]) - (C[u] - A[u]) * (B[v] - A[v])
      if (Math.abs(d) < 1e-14) continue
      const s = ((p[u] - A[u]) * (C[v] - A[v]) - (C[u] - A[u]) * (p[v] - A[v])) / d
      const r = ((B[u] - A[u]) * (p[v] - A[v]) - (p[u] - A[u]) * (B[v] - A[v])) / d
      if (s < -1e-9 || r < -1e-9 || s + r > 1 + 1e-9) continue
      const at = A[axis] + s * (B[axis] - A[axis]) + r * (C[axis] - A[axis])
      if (best && (at - best.p[axis]) * dir <= 0) continue
      const q: V = [...p]
      q[axis] = at
      const nn = add(add(scale(b.n(ia), 1 - s - r), scale(b.n(ib), s)), scale(b.n(ic), r))
      best = { p: q, n: scale(nn, 1 / (len(nn) || 1)) }
    }
    return best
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
  const tyre = tires(car)
  const mid = (data.arches.front.x + data.arches.rear.x) / 2
  const toWorldX = (x: number) => mid - x
  const wheels: Wheel[] = (['front', 'rear'] as const).flatMap((k, i) => {
    const t = tyre[i]
    const a = data.arches[k]
    return [1, -1].map((side) => ({ x: toWorldX(a.x), y: a.y, z: (side * (t.inner + t.outer)) / 2, radius: a.y, width: t.outer - t.inner }))
  })
  // The well's inner wall sits as far inside the tire as the arch clears it outside.
  const arches: Arch[] = (['front', 'rear'] as const).map((k, i) => ({ ...data.arches[k], inner: tyre[i].inner - (data.arches[k].radius - data.arches[k].y) }))

  // 1 · Half skin in lab meters, flared around the arches.
  const half = halfSkin(data)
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

  // 2 · Vertices in world meters: right half, then the left half without the center line.
  const b = new Builder()
  const world = ([x, y, z]: V): V => [toWorldX(x), y, z]
  const N = 2 * (J - 1)
  const ringIdx: number[][] = half.map((row) => {
    const right = row.map((p) => b.add(world(p)))
    const left = row.slice(1, J - 1).map((p) => b.add(world([p[0], p[1], -p[2]])))
    return [...right, ...left.reverse()]
  })
  const halfJ = (j: number) => (j < J ? j : N - j)

  // 3 · Faces, by material. Glass is read from the line names: windshield between the
  // roof center and the roof edge from the windshield base to the roof start, the
  // rear window from the rear roof to the rear arch end, side glass between the roof
  // edge and the window base from the windshield base to the rear roof.
  const cutOf = (name: string) => data.cuts.indexOf(name)
  const [ws, rs, rr, ra] = [cutOf('windshieldBase'), cutOf('roofStart'), cutOf('rearRoof'), cutOf('rearArchEnd')]
  // One sample of clay is left around each pane: pillars, roof rail, header and belt.
  const isGlass = (k: number, j: number) => {
    const c = Math.floor(k / ALONG)
    const jj = Math.min(halfJ(j), halfJ((j + 1) % N))
    const [row, q] = [Math.floor(jj / ACROSS), jj % ACROSS]
    const [first, last] = [k === c * ALONG, k === (c + 1) * ALONG - 1]
    if (row === 0 && q < ACROSS - 1) return (c >= ws && c < rs && !(c === ws && first) && !(c === rs - 1 && last)) || (c >= rr && c < ra && !(c === rr && first) && !(c === ra - 1 && last))
    if (row === 1 && q > 0 && q < ACROSS - 1) return c >= ws && c < rr && k > ws * ALONG + 1 && k < rr * ALONG - 2
    return false
  }
  const tris: number[] = []
  const glass: boolean[] = [] // per face
  for (let k = 0; k < K - 1; k++)
    for (let j = 0; j < N; j++) {
      const j1 = (j + 1) % N
      const [a, c, d, e] = [ringIdx[k][j], ringIdx[k + 1][j], ringIdx[k + 1][j1], ringIdx[k][j1]]
      const g = isGlass(k, j)
      glass.push(g, g)
      tris.push(a, c, d, a, d, e)
    }
  // Caps.
  const ends = [
    { k: 0, next: 1, tip: data.tips.nose, cut: 0 },
    { k: K - 1, next: K - 2, tip: data.tips.tail, cut: data.cuts.length - 1 },
  ]
  for (const end of ends) {
    const ring = ringIdx[end.k].map((_, j) => {
      const p = half[end.k][halfJ(j)]
      return j < J ? p : ([p[0], p[1], -p[2]] as V)
    })
    const next = ringIdx[end.next].map((_, j) => {
      const p = half[end.next][halfJ(j)]
      return j < J ? p : ([p[0], p[1], -p[2]] as V)
    })
    const sharp = ring.map((_, j) => {
      const r = Math.min(ROWS.length - 1, halfJ(j) / ACROSS)
      const r0 = Math.floor(r)
      const r1 = Math.min(ROWS.length - 1, r0 + 1)
      return mix(data.rows[ROWS[r0]].sharpAlong[end.cut], data.rows[ROWS[r1]].sharpAlong[end.cut], r - r0)
    })
    const rings = [ringIdx[end.k], ...cap(ring, next, end.tip, sharp).map((r) => r.map((p) => b.add(world(p))))]
    const tip = b.add(world(end.tip))
    const flip = end.k !== 0
    for (let l = 0; l < rings.length; l++)
      for (let j = 0; j < N; j++) {
        const j1 = (j + 1) % N
        const quad = l + 1 < rings.length ? [rings[l][j], rings[l][j1], rings[l + 1][j1], rings[l + 1][j]] : null
        if (quad) {
          const [a, c, d, e] = quad
          tris.push(...(flip ? [a, d, c, a, e, d] : [a, c, d, a, d, e]))
        } else tris.push(...(flip ? [rings[l][j], tip, rings[l][j1]] : [rings[l][j], rings[l][j1], tip]))
      }
  }
  // Outward faces.
  if (volume(b, tris) < 0) for (let t = 0; t < tris.length; t += 3) [tris[t + 1], tris[t + 2]] = [tris[t + 2], tris[t + 1]]
  smoothNormals(b, tris)
  const skin = { positions: new Float32Array(b.pos), index: new Uint32Array(tris) }

  // 4 · Cut the arches open. Inside = within the arch circle (side view) and outside
  // the well's inner wall. Cut points on the circle are kept for the well.
  const out: Record<Material, number[]> = { clay: [], glass: [], dark: [], trim: [] }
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
    const list = glass[t / 3] ? out.glass : out.clay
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

  // 6 · Details as thin areas laid on this skin (the 2D points sit on the 2D Lab's
  // own skin, a little off this one), seen along the axis they face, both halves.
  const center: V = [0, 0.5, 0]
  // Boxes around every detail, both halves, so the search only sorts the faces near them.
  const boxes = Object.values(data.details).flatMap((d) =>
    [1, -1].map((side) => {
      const w = d.points.map(([x, y, z]) => world([x, y, side * z]))
      const lo = [0, 1, 2].map((k) => Math.min(...w.map((p) => p[k])) - 0.15)
      const hi = [0, 1, 2].map((k) => Math.max(...w.map((p) => p[k])) + 0.15)
      if (d.open) [lo[2], hi[2]] = [-hi[2], hi[2]]
      return { lo, hi }
    }),
  )
  const near = (u: number, v: number) => {
    const [lu, hu, lv, hv] = [Math.min(...boxes.map((x) => x.lo[u])), Math.max(...boxes.map((x) => x.hi[u])), Math.min(...boxes.map((x) => x.lo[v])), Math.max(...boxes.map((x) => x.hi[v]))]
    return (a: number, c: number) => a >= lu && a <= hu && c >= lv && c <= hv && boxes.some((x) => a >= x.lo[u] && a <= x.hi[u] && c >= x.lo[v] && c <= x.hi[v])
  }
  const along = { 0: projector(b, tris, 0, near(1, 2)), 2: projector(b, tris, 2, near(0, 1)) }
  const SPLIT = 6
  for (const d of Object.values(data.details)) {
    for (const side of [1, -1]) {
      if (d.open && side === -1) continue
      const pts = d.open ? [...d.points, ...d.points.slice().reverse().map(([x, y, z]) => [x, y, -z] as V)] : d.points.map(([x, y, z]) => [x, y, side * z] as V)
      const w = pts.map(world)
      let n: V = [0, 0, 0]
      for (let i = 0; i < w.length; i++) n = add(n, cross(w[i], w[(i + 1) % w.length]))
      const mean = scale(w.reduce(add, [0, 0, 0] as V), 1 / w.length)
      if (dot(n, sub(mean, center)) < 0) n = scale(n, -1)
      const axis = Math.abs(n[0]) > Math.abs(n[2]) ? 0 : 2
      const dir = Math.sign(n[axis])
      const lay = (p: V) => {
        const hit = along[axis](p, dir)
        if (!hit) return b.add(p, scale(n, 1 / (len(n) || 1)))
        return b.add(add(hit.p, scale(hit.n, 0.003)), hit.n)
      }
      // Fan from the middle, each slice split into small triangles that follow the skin.
      for (let i = 0; i < w.length; i++) {
        const [A, B] = [w[i], w[(i + 1) % w.length]]
        const grid: number[][] = []
        for (let r = 0; r <= SPLIT; r++) {
          grid.push([])
          for (let c = 0; c <= SPLIT - r; c++) grid[r].push(lay(add(add(scale(mean, 1 - (r + c) / SPLIT), scale(A, r / SPLIT)), scale(B, c / SPLIT))))
        }
        for (let r = 0; r < SPLIT; r++)
          for (let c = 0; c < SPLIT - r; c++) {
            const lay3 = (q: number[]) => face(b, out.trim, q, q.map((i) => b.n(i)).reduce(add))
            lay3([grid[r][c], grid[r + 1][c], grid[r][c + 1]])
            if (c + 1 < SPLIT - r) lay3([grid[r + 1][c], grid[r + 1][c + 1], grid[r][c + 1]])
          }
      }
    }
  }

  // 7 · One buffer, one group per material.
  const groups: Group[] = []
  const index = new Uint32Array(Object.values(out).reduce((n, l) => n + l.length, 0))
  let at = 0
  for (const material of ['clay', 'glass', 'dark', 'trim'] as const) {
    groups.push({ material, start: at, count: out[material].length })
    index.set(out[material], at)
    at += out[material].length
  }
  const mesh: Mesh = { positions: new Float32Array(b.pos), normals: new Float32Array(b.nor), index, groups }
  return { mesh, skin, wheels, toWorldX, data, top: g.top, ms: performance.now() - t0 }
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
