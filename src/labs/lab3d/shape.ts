// Step 1 of the rebuild: the bare shape. A coarse cage straight from the 2D Lab's named
// lines and cuts, each edge sharp or soft, smoothed by subdivision that keeps the sharp
// edges as creases. The cabin is its own block of the cage, ringed by hard creases: the
// beltline under it, the roof rail on top, the cowl in front.
//
// car → bodyForLab3D (8 lines × 14 cuts, plus the roof crown and the belt ledge read off
// its skin) → cage: a ring of 18 points per cut, both halves, and a 4 × 5 cap on the
// nose and the tail →
// moved so the smooth surface passes through the drawn points → Catmull–Clark with
// creases, SUBDIV times → the sculpt pipeline (arches, wells, wheels).
//
// Pure: same car, same mesh. World as in sculpt.ts.

import type { Car } from '../../core'
import type { BodyFor3D, Row, XYZ } from '../lab2d'
import { buildSculpt, type Sculpt, type Surface } from './sculpt'

/** Subdivision levels: 292 cage quads → 74 752. */
const SUBDIV = 4
/** Passes that move the cage so the smooth surface goes through the drawn points (at FIT_LEVELS). */
const FIT = 6
const FIT_LEVELS = 3
/**
 * A 2D sharpness of 1 becomes a crease this many levels deep (SUBDIV or more: fully
 * sharp). The data's own sharpness is taken softer than the lines below: it often
 * fades along a cut, and a crease that dies out halfway dents the panel.
 */
const DATA_DEPTH = 3
const LINE_DEPTH = 5

// Not in the 2D data (yet): how hard the lines a real coupe has are, as a floor under
// the data's own sharpness, 0 soft … 1 a corner. Listed in the PR as missing data.
/** Beltline, where the cabin sits on the body (windowBase, cowl to tail). */
const BELTLINE = 1
/** Roof rail and A-pillar edge (roofEdge, over the cabin). */
const ROOF_RAIL = 0.8
/** The hood's and the deck's side edge (shoulder), between the nose and the tail corners. */
const SHOULDER = 0.6
/** Windshield base (cowl) and header, where the glass meets hood and roof. */
const COWL = 1
const HEADER = 0.7
/** The nose's and the tail's edge, all round. */
const ENDS = 0.5
/** The caps' inner points are only half pulled onto their patch: the nose and tail stay blunt without folding. */
const CAP_FIT = 0.5

/**
 * The cage rows: the named lines, plus two read off the 2D skin halfway between lines:
 * the roof's crown (center → roof rail) and the ledge the cabin sits on (beltline → shoulder).
 */
const CAGE_ROWS = ['center', 'crown', 'roofEdge', 'windowBase', 'ledge', 'shoulder', 'widest', 'tuck', 'sill', 'bottom'] as const
const BETWEEN: Partial<Record<CageRow, [Row, Row]>> = { crown: ['center', 'roofEdge'], ledge: ['windowBase', 'shoulder'] }
type CageRow = (typeof CAGE_ROWS)[number]
/** Cuts where the lines wrap round the nose or the tail: only the data's own sharpness there. */
const ENDS_CUTS = ['noseFace', 'noseCorner', 'tailCorner', 'tailFace']
const CABIN = ['windshieldBase', 'roofStart', 'roofEnd', 'rearRoof', 'rearAxle', 'rearArchEnd']

type V = XYZ

// ── Catmull–Clark with creases, on any closed quad mesh ─────────────────

export interface QuadMesh {
  /** x, y, z per point. */
  pos: Float64Array
  /** Four point indices per face, all wound the same way. */
  quads: Int32Array
  /** Crease depth per edge, keyed by `edgeKey`; missing is smooth. */
  creases: Map<number, number>
  /** The cage's own edges, followed down every level: each piece keeps its cage edge's crease depth. */
  lines?: Map<number, number>
}
const KEY = 1 << 22
export const edgeKey = (a: number, b: number) => (a < b ? a * KEY + b : b * KEY + a)

/**
 * One step. Old points keep their index (as their new positions), then one point per
 * edge, then one per face. Each face becomes four, wound like it; a crease of depth s
 * becomes two of depth s − 1 (semi-sharp creases).
 */
export function subdivide(m: QuadMesh): QuadMesh {
  const { pos, quads, creases } = m
  const n = pos.length / 3
  const F = quads.length / 4
  const edgeId = new Map<number, number>()
  const ea: number[] = []
  const eb: number[] = []
  const ef: number[][] = []
  const faceEdges = new Int32Array(quads.length)
  for (let f = 0; f < F; f++)
    for (let k = 0; k < 4; k++) {
      const [a, b] = [quads[4 * f + k], quads[4 * f + ((k + 1) % 4)]]
      const key = edgeKey(a, b)
      let e = edgeId.get(key)
      if (e === undefined) {
        e = ea.length
        edgeId.set(key, e)
        ea.push(a)
        eb.push(b)
        ef.push([])
      }
      ef[e].push(f)
      faceEdges[4 * f + k] = e
    }
  const E = ea.length
  const out = new Float64Array((n + E + F) * 3)
  const fp = (f: number, c: number) => out[3 * (n + E + f) + c]
  for (let f = 0; f < F; f++)
    for (let c = 0; c < 3; c++) {
      let s = 0
      for (let k = 0; k < 4; k++) s += pos[3 * quads[4 * f + k] + c]
      out[3 * (n + E + f) + c] = s / 4
    }
  const sharp = new Float64Array(E)
  for (let e = 0; e < E; e++) {
    const s = creases.get(edgeKey(ea[e], eb[e])) ?? 0
    sharp[e] = ef[e].length === 2 ? s : Infinity
    for (let c = 0; c < 3; c++) {
      const mid = (pos[3 * ea[e] + c] + pos[3 * eb[e] + c]) / 2
      const sm = ef[e].length === 2 ? (pos[3 * ea[e] + c] + pos[3 * eb[e] + c] + fp(ef[e][0], c) + fp(ef[e][1], c)) / 4 : mid
      out[3 * (n + e) + c] = sharp[e] >= 1 ? mid : sharp[e] <= 0 ? sm : sm + (mid - sm) * sharp[e]
    }
  }
  // Vertex points.
  const fSum = new Float64Array(3 * n)
  const fCnt = new Int32Array(n)
  const eSum = new Float64Array(3 * n)
  const eCnt = new Int32Array(n)
  const sOther = new Float64Array(3 * n)
  const sCnt = new Int32Array(n)
  const sDepth = new Float64Array(n)
  for (let f = 0; f < F; f++)
    for (let k = 0; k < 4; k++) {
      const v = quads[4 * f + k]
      fCnt[v]++
      for (let c = 0; c < 3; c++) fSum[3 * v + c] += fp(f, c)
    }
  for (let e = 0; e < E; e++)
    for (const [v, w] of [
      [ea[e], eb[e]],
      [eb[e], ea[e]],
    ]) {
      eCnt[v]++
      for (let c = 0; c < 3; c++) eSum[3 * v + c] += (pos[3 * v + c] + pos[3 * w + c]) / 2
      if (sharp[e] > 0) {
        sCnt[v]++
        sDepth[v] += Math.min(sharp[e], 8)
        for (let c = 0; c < 3; c++) sOther[3 * v + c] += pos[3 * w + c]
      }
    }
  for (let v = 0; v < n; v++) {
    const k = eCnt[v]
    for (let c = 0; c < 3; c++) {
      const p = pos[3 * v + c]
      const smooth = (fSum[3 * v + c] / fCnt[v] + (2 * eSum[3 * v + c]) / k + (k - 3) * p) / k
      let q = smooth
      if (sCnt[v] === 2) {
        const crease = (sOther[3 * v + c] + 6 * p) / 8
        const s = sDepth[v] / 2
        q = s >= 1 ? crease : smooth + (crease - smooth) * s
      } else if (sCnt[v] > 2) {
        const s = sDepth[v] / sCnt[v]
        q = s >= 1 ? p : smooth + (p - smooth) * s
      }
      out[3 * v + c] = q
    }
  }
  const nq = new Int32Array(F * 16)
  for (let f = 0; f < F; f++)
    for (let k = 0; k < 4; k++) {
      const v = quads[4 * f + k]
      const eNext = faceEdges[4 * f + k]
      const ePrev = faceEdges[4 * f + ((k + 3) % 4)]
      nq.set([v, n + eNext, n + E + f, n + ePrev], 16 * f + 4 * k)
    }
  const nc = new Map<number, number>()
  for (let e = 0; e < E; e++) {
    const s = sharp[e] - 1
    if (s > 0 && Number.isFinite(s)) {
      nc.set(edgeKey(ea[e], n + e), s)
      nc.set(edgeKey(n + e, eb[e]), s)
    }
  }
  let nl: Map<number, number> | undefined
  if (m.lines) {
    nl = new Map()
    for (let e = 0; e < E; e++) {
      const s = m.lines.get(edgeKey(ea[e], eb[e]))
      if (s === undefined) continue
      nl.set(edgeKey(ea[e], n + e), s)
      nl.set(edgeKey(n + e, eb[e]), s)
    }
  }
  return { pos: out, quads: nq, creases: nc, lines: nl }
}

function smoothed(m: QuadMesh, levels: number) {
  let c = m
  for (let l = 0; l < levels; l++) c = subdivide(c)
  return c
}

// ── The cage ────────────────────────────────────────────────────────────

/** Ring position k → cage row and side: 0 the roof's center, R − 1 the floor's, then the left half going up. */
const RING = 2 * (CAGE_ROWS.length - 1)
const ringRow = (k: number) => (k < CAGE_ROWS.length ? k : RING - k)
const ringSide = (k: number) => (k < CAGE_ROWS.length ? 1 : -1)
/** The end caps: CAP_W quads across, CAP_H up; their corners on the roof rail and the tuck. */
const CAP_W = 4
const CAP_H = RING / 2 - CAP_W
/** Where ring point k sits on the cap's edge, (across, up): clockwise from the top center. */
const MID = CAP_W / 2
const CAP_EDGE: [number, number][] = [
  ...Array.from({ length: MID + 1 }, (_, u): [number, number] => [MID + u, CAP_H]),
  ...Array.from({ length: CAP_H }, (_, v): [number, number] => [CAP_W, CAP_H - 1 - v]),
  ...Array.from({ length: CAP_W }, (_, u): [number, number] => [CAP_W - 1 - u, 0]),
  ...Array.from({ length: CAP_H }, (_, v): [number, number] => [0, v + 1]),
  ...Array.from({ length: MID - 1 }, (_, u): [number, number] => [u + 1, CAP_H]),
]

/**
 * The drawn end surface: for a point (y, z) on an end, x of the 2D skin there — its
 * frontmost (nose) or rearmost (tail) point within a few centimetres in the end view.
 */
function endSurface(data: BodyFor3D, end: 'nose' | 'tail'): (y: number, z: number) => number {
  const { points, cuts } = data.skin
  const k = end === 'nose' ? cuts[0] : cuts[cuts.length - 1]
  const cols = end === 'nose' ? points.slice(0, k + 1) : points.slice(k)
  const pts = cols.flat()
  const out = end === 'nose' ? -1 : 1
  return (y, z) => {
    for (const r of [0.03, 0.06, 0.12]) {
      let best = -Infinity
      for (const p of pts) if (Math.hypot(p[1] - y, Math.abs(p[2]) - Math.abs(z)) < r) best = Math.max(best, out * p[0])
      if (best > -Infinity) return out * best
    }
    return end === 'nose' ? data.tips.nose[0] : data.tips.tail[0]
  }
}

export interface Cage {
  mesh: QuadMesh
  /** Where each cage point's smooth surface should pass: drawn, or on the cap's patch. */
  target: V[]
  /** How hard each is pulled there per pass: 1 for drawn points, CAP_FIT on the caps. */
  weight: number[]
}

/** The cage from the 2D data: 14 rings of 18 points (the cuts), two 4 × 5 caps, crease depth per edge. */
export function cageFromData(data: BodyFor3D): Cage {
  const { skin } = data
  const I = data.cuts.length
  const R = CAGE_ROWS.length
  // A row between two lines: the 2D skin's point halfway round from one to the other.
  const between = (i: number, [from, to]: [Row, Row]): V => {
    const col = skin.points[skin.cuts[i]].slice(skin.rows[from], skin.rows[to] + 1)
    const seg = col.slice(1).map((p, k) => Math.hypot(p[0] - col[k][0], p[1] - col[k][1], p[2] - col[k][2]))
    let half = seg.reduce((a, b) => a + b, 0) / 2
    for (let k = 0; k < seg.length; k++) {
      if (half <= seg[k]) return col[k].map((v, c) => v + (col[k + 1][c] - v) * (half / (seg[k] || 1))) as V
      half -= seg[k]
    }
    return [...col[col.length - 1]] as V
  }
  const drawn = (i: number, r: CageRow): V => {
    const pair = BETWEEN[r]
    return pair ? between(i, pair) : ([...data.rows[r as Row].points[i]] as V)
  }
  const pts: V[] = []
  const target: V[] = []
  const weight: number[] = []
  const ring = (i: number, k: number) => i * RING + k
  for (let i = 0; i < I; i++)
    for (let k = 0; k < RING; k++) {
      const p = drawn(i, CAGE_ROWS[ringRow(k)])
      if (ringRow(k) === 0 || ringRow(k) === R - 1) p[2] = 0
      const q: V = [p[0], p[1], ringSide(k) * p[2]]
      pts.push(q)
      target.push([...q] as V)
      weight.push(1)
    }
  const quads: number[] = []
  for (let i = 0; i + 1 < I; i++) for (let k = 0; k < RING; k++) quads.push(ring(i, k), ring(i + 1, k), ring(i + 1, (k + 1) % RING), ring(i, (k + 1) % RING))
  const hasEdge = (list: number[], a: number, b: number) => {
    for (let q = 0; q < list.length; q += 4) for (let k = 0; k < 4; k++) if (list[q + k] === a && list[q + ((k + 1) % 4)] === b) return true
    return false
  }
  // The caps: a Coons patch over the end ring, pushed out to the drawn nose or tail.
  for (const end of ['nose', 'tail'] as const) {
    const i = end === 'nose' ? 0 : I - 1
    const grid: number[][] = Array.from({ length: CAP_W + 1 }, () => Array<number>(CAP_H + 1).fill(-1))
    CAP_EDGE.forEach(([u, v], k) => (grid[u][v] = ring(i, k)))
    const P = (u: number, v: number) => pts[grid[u][v]]
    const drawnEnd = endSurface(data, end)
    const [W, H] = [CAP_W, CAP_H]
    for (let u = 1; u < W; u++)
      for (let v = 1; v < H; v++) {
        const [s, t] = [u / W, v / H]
        const c = [0, 1, 2].map(
          (k) =>
            (1 - t) * P(u, 0)[k] + t * P(u, H)[k] + (1 - s) * P(0, v)[k] + s * P(W, v)[k] -
            ((1 - s) * (1 - t) * P(0, 0)[k] + s * (1 - t) * P(W, 0)[k] + (1 - s) * t * P(0, H)[k] + s * t * P(W, H)[k]),
        ) as V
        if (u === MID) c[2] = 0
        c[0] = drawnEnd(c[1], c[2])
        grid[u][v] = pts.length
        pts.push(c)
        target.push([...c] as V)
        weight.push(CAP_FIT)
      }
    // Wound to match the ring faces next to it: a shared edge runs the other way.
    const cap: number[] = []
    for (let u = 0; u < W; u++) for (let v = 0; v < H; v++) cap.push(grid[u][v], grid[u + 1][v], grid[u + 1][v + 1], grid[u][v + 1])
    const [a, b] = [ring(i, 0), ring(i, 1)]
    if (hasEdge(quads, a, b) === hasEdge(cap, a, b)) for (let q = 0; q < cap.length; q += 4) [cap[q + 1], cap[q + 3]] = [cap[q + 3], cap[q + 1]]
    quads.push(...cap)
  }

  // Creases: the data's sharpness, with the floors above for the lines a coupe has.
  const cut = (i: number) => data.cuts[i]
  const named = (r: number): Row => BETWEEN[CAGE_ROWS[r]]?.[0] ?? (CAGE_ROWS[r] as Row)
  const cowlX = data.rows.windowBase.points[data.cuts.indexOf('windshieldBase')][0]
  const across = (i: number, r: number) => {
    const name = CAGE_ROWS[r]
    if (BETWEEN[name] || r === 0 || r === R - 1) return 0
    const s = DATA_DEPTH * data.rows[named(r)].sharpAcross[i]
    const floor =
      name === 'windowBase' && data.rows.windowBase.points[i][0] >= cowlX ? BELTLINE
      : name === 'roofEdge' && CABIN.includes(cut(i)) ? ROOF_RAIL
      : name === 'shoulder' && !ENDS_CUTS.includes(cut(i)) ? SHOULDER
      : 0
    return Math.max(s, LINE_DEPTH * floor)
  }
  const along = (i: number, r: number) => {
    const s = DATA_DEPTH * data.rows[named(r)].sharpAlong[i]
    const name = cut(i)
    const upTo = (row: CageRow) => r <= CAGE_ROWS.indexOf(row)
    const floor = name === 'noseFace' || name === 'tailFace' ? ENDS : name === 'windshieldBase' && upTo('windowBase') ? COWL : name === 'roofStart' && upTo('roofEdge') ? HEADER : 0
    return Math.max(s, LINE_DEPTH * floor)
  }
  const creases = new Map<number, number>()
  const set = (a: number, b: number, s: number) => s > 0 && creases.set(edgeKey(a, b), s)
  for (let i = 0; i < I; i++)
    for (let k = 0; k < RING; k++) {
      const r = ringRow(k)
      if (i + 1 < I) set(ring(i, k), ring(i + 1, k), (across(i, r) + across(i + 1, r)) / 2)
      set(ring(i, k), ring(i, (k + 1) % RING), (along(i, r) + along(i, ringRow((k + 1) % RING))) / 2)
    }
  const pos = new Float64Array(pts.length * 3)
  pts.forEach((p, i) => pos.set(p, 3 * i))
  const lines = new Map<number, number>()
  for (let q = 0; q < quads.length; q += 4) for (let k = 0; k < 4; k++) lines.set(edgeKey(quads[q + k], quads[q + ((k + 1) % 4)]), creases.get(edgeKey(quads[q + k], quads[q + ((k + 1) % 4)])) ?? 0)
  return { mesh: { pos, quads: new Int32Array(quads), creases, lines }, target, weight }
}

/** The smooth body, both halves, from the data. */
/** The cage's edges on the smooth surface: point pairs and the crease depth they were given. */
export type PanelLines = [number, number, number][]

export function shapeSurface(data: BodyFor3D): Surface & { lines: PanelLines } {
  const { mesh, target, weight } = cageFromData(data)
  // Move the cage so the smooth surface comes back out to the drawn points. Each pass's
  // corrections are averaged once with their neighbours': subdivision shrinks a body
  // evenly, so an even pull puts it back, while fitting point by point dents panels and
  // folds odd cars.
  const nb: number[][] = target.map(() => [])
  for (let q = 0; q < mesh.quads.length; q += 4)
    for (let k = 0; k < 4; k++) {
      const [a, b] = [mesh.quads[q + k], mesh.quads[q + ((k + 1) % 4)]]
      if (!nb[a].includes(b)) nb[a].push(b)
      if (!nb[b].includes(a)) nb[b].push(a)
    }
  for (let pass = 0; pass < FIT; pass++) {
    const s = smoothed({ ...mesh, lines: undefined }, FIT_LEVELS).pos
    const d = target.map((t, i) => [0, 1, 2].map((c) => (t[c] - s[3 * i + c]) * weight[i]))
    d.forEach((di, i) => di.forEach((v, c) => (mesh.pos[3 * i + c] += (v + nb[i].reduce((a, j) => a + d[j][c], 0) / nb[i].length) / 2)))
  }
  const fine = smoothed(mesh, SUBDIV)
  const points: V[] = []
  for (let i = 0; i < fine.pos.length; i += 3) points.push([fine.pos[i], fine.pos[i + 1], fine.pos[i + 2]])
  const lines: PanelLines = []
  for (const [key, s] of fine.lines ?? []) lines.push([Math.floor(key / KEY), key % KEY, s])
  return { points, quads: Array.from(fine.quads), lines }
}

/** A crease at least this deep is drawn as a hard line in the panel view. */
const HARD_LINE = 2
/** Panel lines sit this far off the surface, so the clay never hides them. */
const LINE_LIFT = 0.004

/** The bare shape: smooth body with creases, wheel openings and placeholder wheels. No glass or details. */
export function buildShape(car: Car): Sculpt {
  // No flare yet: pushed point by point it ripples the creased panels; it belongs in the cage.
  let lines: PanelLines = []
  const s = buildSculpt(car, {
    surface: (data) => {
      const out = shapeSurface(data)
      lines = out.lines
      return out
    },
    areas: false,
    flare: false,
  })
  // The surface's points come first in the mesh, in order, with their normals.
  const { positions: p, normals: n } = s.mesh
  const arches = [s.data.arches.front, s.data.arches.rear]
  const at = (i: number) => [0, 1, 2].map((c) => p[3 * i + c] + n[3 * i + c] * LINE_LIFT)
  const open = (q: number[]) => arches.some((a) => Math.abs(q[2]) > a.inner && Math.hypot(s.toWorldX(a.x) - q[0], q[1] - a.y) < a.radius)
  const [soft, hard]: number[][] = [[], []]
  for (const [a, b, depth] of lines) {
    const [qa, qb] = [at(a), at(b)]
    if (open(qa) || open(qb)) continue
    ;(depth >= HARD_LINE ? hard : soft).push(...qa, ...qb)
  }
  return { ...s, panels: { soft: new Float32Array(soft), hard: new Float32Array(hard) } }
}
