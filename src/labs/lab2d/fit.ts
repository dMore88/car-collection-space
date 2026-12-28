// The skin the 3D Lab builds: the body's lines, fitted to the drawing. When a line and
// the drawing differ, the drawing wins: the side outline sets the center line, the top
// view the edge of the body, and the front and rear views how wide it is at each height.
// The nose and the tail are closed with the shape both outlines give them.
//
// Real meters: x from the front bumper, y up, z = half width from the center line.

import type { Point } from '../../core'
import { ROWS, skinOf, type XYZ } from './body'
import type { CoupeGeometry } from './coupe'
import { tips } from './details'
import { drawingOf } from './drawings'
import type { TopPoint } from './plan'
import { curvesOf, endPath, flatten, pt, sidePath } from './views'

/** Steps from the first and the last cut to the tip of the nose and the tail. */
export const END_STEPS = 12
/** Steps from one line to the next, and from one cut to the next. */
export const STEPS = 10
const WIDEST = ROWS.indexOf('widest') * STEPS
const SHOULDER = ROWS.indexOf('shoulder') * STEPS
const SILL = ROWS.indexOf('sill') * STEPS
const FLOOR = ROWS.indexOf('bottom') * STEPS

const mix = (a: number, b: number, t: number) => a + (b - a) * t
const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
type Pair = readonly [number, number]

// ── Reading a line ───────────────────────────────────────────────────────

/** Where a line crosses `at` on one axis: the largest value of the other axis there. */
function crossing(line: readonly Pair[], axis: 0 | 1, at: number, best: (a: number, b: number) => number = Math.max): number | undefined {
  let out: number | undefined
  const other = axis === 0 ? 1 : 0
  for (let i = 1; i < line.length; i++) {
    const [p, q] = [line[i - 1], line[i]]
    if ((p[axis] - at) * (q[axis] - at) > 0) continue
    const v = p[axis] === q[axis] ? best(p[other], q[other]) : mix(p[other], q[other], (at - p[axis]) / (q[axis] - p[axis]))
    out = out === undefined ? v : best(out, v)
  }
  return out
}

/** The same, read once at even steps: quick to ask many times. */
function table(from: number, to: number, count: number, read: (v: number) => number): (v: number) => number {
  const values = Array.from({ length: count + 1 }, (_, i) => read(mix(from, to, i / count)))
  return (v) => {
    const t = clamp((v - from) / (to - from)) * count
    const i = Math.min(count - 1, Math.floor(t))
    return mix(values[i], values[i + 1], t - i)
  }
}

/** Lays a run of points on a line: every cut goes to the closest place on it, the steps between keep their share of the way. */
function layOn(run: Pair[], line: readonly Pair[]): Pair[] {
  const far = (a: Pair, b: Pair) => Math.hypot(b[0] - a[0], b[1] - a[1])
  const along = [0]
  for (let i = 1; i < line.length; i++) along.push(along[i - 1] + far(line[i - 1], line[i]))
  let last = 0
  const nearest = (p: Pair) => {
    let [best, at] = [Infinity, last]
    for (let i = 1; i < line.length; i++) {
      if (along[i] < last) continue
      const [a, b] = [line[i - 1], line[i]]
      const size = far(a, b) ** 2
      const t = Math.max(size ? clamp(((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / size) : 0, along[i] > along[i - 1] ? clamp((last - along[i - 1]) / (along[i] - along[i - 1])) : 0)
      const d = Math.hypot(mix(a[0], b[0], t) - p[0], mix(a[1], b[1], t) - p[1])
      if (d < best - 1e-9) [best, at] = [d, mix(along[i - 1], along[i], t)]
    }
    return (last = at)
  }
  const stops: number[] = []
  for (let i = 0; i < run.length; i += STEPS) stops.push(nearest(run[i]))
  let k = 1
  return run.map((_, i) => {
    const c = Math.min(stops.length - 2, Math.floor(i / STEPS))
    const first = c * STEPS
    let [before, all] = [0, 0]
    for (let j = first + 1; j <= first + STEPS; j++) {
      const d = far(run[j - 1], run[j])
      all += d
      if (j <= i) before += d
    }
    const at = mix(stops[c], stops[c + 1], all ? before / all : 0)
    while (k < along.length - 1 && along[k] < at) k++
    const t = along[k] > along[k - 1] ? clamp((at - along[k - 1]) / (along[k] - along[k - 1])) : 0
    return [mix(line[k - 1][0], line[k][0], t), mix(line[k - 1][1], line[k][1], t)] as const
  })
}

// ── The drawing ──────────────────────────────────────────────────────────

/** The side outline without its wheel arches: over the car, and along the floor. Both from the nose to the tail. */
function sideLines(g: CoupeGeometry): { over: Pair[]; under: Pair[] } {
  const { first, last, at, dx } = sidePath(g)
  const h = g.hardpoints
  const pair = (p: Point): Pair => [p.x, p.y]
  return {
    over: flatten(`M ${pt(first)} ${curvesOf(g)}`).map(pair),
    under: [first, at(h.frontAxleX - dx), at(h.rearAxleX + dx), last].map(pair),
  }
}

const LEVELS = 200

/** How wide the front and rear drawings are at each height. A solid car has one outline from both ends, so the wider one counts. */
function endWidth(g: CoupeGeometry, low: number, high: number) {
  const { front, rear } = drawingOf(g.car.archetype).ends
  const views = [front, rear].map((art) => flatten(endPath(g, art)).map((p): Pair => [p.x, p.y]))
  return table(low, high, LEVELS, (y) => Math.max(...views.map((v) => crossing(v, 1, y) ?? 0)))
}

/** The widest the skin gets at each height. */
function skinWidth(skin: XYZ[][], low: number, high: number) {
  const wide = Array<number>(LEVELS + 1).fill(0)
  const level = (y: number) => ((y - low) / (high - low)) * LEVELS
  const edge = (a: XYZ, b: XYZ) => {
    const [ya, yb] = [level(a[1]), level(b[1])]
    for (let k = Math.max(0, Math.ceil(Math.min(ya, yb))); k <= Math.min(LEVELS, Math.max(ya, yb)); k++) wide[k] = Math.max(wide[k], ya === yb ? Math.max(a[2], b[2]) : mix(a[2], b[2], (k - ya) / (yb - ya)))
  }
  skin.forEach((cut, i) =>
    cut.forEach((p, j) => {
      if (j) edge(cut[j - 1], p)
      if (i) edge(skin[i - 1][j], p)
    }),
  )
  return table(low, high, LEVELS, (y) => wide[Math.round(level(y))])
}

// ── Fitting ──────────────────────────────────────────────────────────────

/** Moves the skin so its center line, its edge from above and its floor run on the drawing; the rest follows its nearest two. */
function fitLines(skin: XYZ[][], over: Pair[], under: Pair[], edge: Pair[]): XYZ[][] {
  const column = (j: number, axis: 1 | 2) => skin.map((cut): Pair => [cut[j][0], cut[j][axis]])
  const [top, side, floor] = [layOn(column(0, 1), over), layOn(column(WIDEST, 2), edge), layOn(column(FLOOR, 1), under)]
  return skin.map((cut, i) => {
    const [c, w, f] = [cut[0], cut[WIDEST], cut[FLOOR]]
    const [cx, cy] = [top[i][0] - c[0], top[i][1] - c[1]]
    const [wx, wide] = [side[i][0] - w[0], side[i][1] / w[2]]
    const [fx, fy] = [floor[i][0] - f[0], floor[i][1] - f[1]]
    return cut.map(([x, y, z], j): XYZ => {
      const t = j <= WIDEST ? j / WIDEST : (FLOOR - j) / (FLOOR - WIDEST) // 0 at the center, 1 at the edge
      const [dx, dy] = j <= WIDEST ? [cx, cy] : [fx, fy]
      return [x + mix(dx, wx, t), y + dy * (1 - t), z * mix(1, wide, t)]
    })
  })
}

/** Widens or narrows the skin at each height until it is as wide as the front and rear drawings. */
function fitWidth(skin: XYZ[][], target: (y: number) => number, low: number, high: number, edge: (x: number) => number, roof: (x: number) => number, floor: (x: number) => number): XYZ[][] {
  const now = skinWidth(skin, low, high)
  // Close to the roof and to the floor both close to nothing, so the last good height counts.
  const [bottom, top] = [low + 0.05, high - 0.012]
  const ratio = table(low, high, LEVELS, (y) => {
    const v = clamp(y, bottom, top)
    return clamp(target(v) / (now(v) || 1), 0.6, 1.6)
  })
  return skin.map((cut) => {
    // Under the car nothing shows from the front: it narrows evenly with the sill, so it stays flat.
    const under = ratio(cut[SILL][1])
    return cut.map(([x, y, z], j): XYZ => {
      if (j === 0 || j === FLOOR) return [x, y, 0]
      if (j === WIDEST) return [x, y, z]
      return [x, Math.max(floor(x), Math.min(y, roof(x))), Math.min(z * (j > SILL ? under : ratio(y)), edge(x))]
    })
  })
}

/**
 * The shape of the nose or the tail: how far along the car its face is at each height and
 * width. Along the center it is the side outline; at the bumper it is the top view; between, both.
 */
function faceOf(ring: XYZ[], middle: number, over: Pair[], under: Pair[], edge: Pair[], front: boolean): (y: number, z: number) => number {
  const out = front ? Math.min : Math.max
  const near = (line: Pair[]) => line.filter(([x]) => (front ? x <= middle : x >= middle))
  // The outline is a loop: over the car, then back along the floor.
  const loop = front ? near([...under].reverse()).concat(near(over)) : near(over).concat(near([...under].reverse()))
  const above = near(edge)
  const wide = ring[WIDEST][2]
  const from = table(ring[FLOOR][1], ring[0][1], 80, (y) => crossing(loop, 1, y, out) ?? ring[0][0])
  const across = table(0, Math.max(...ring.map((p) => p[2])), 60, (z) => crossing(above, 1, z, out) ?? crossing(above, 1, wide, out) ?? ring[WIDEST][0])
  // How far back each view puts it. The two add up, so the drawn creases run straight across;
  // out to the side the widest line keeps to the top view. Never less than either view.
  const tip = across(0)
  const way = front ? 1 : -1
  const extra = Math.abs(from(ring[WIDEST][1]) - tip)
  return (y, z) => {
    const [side, top] = [Math.abs(from(y) - tip), Math.abs(across(z) - tip)]
    return tip + way * Math.max(side, top, side + top - extra * (z / wide) ** 2)
  }
}

/** Cuts it takes the body to come onto the shape of the face. */
const BLEND = 2 * STEPS

/** Brings the end of the body onto the face, so the two meet without a step. */
function meetFace(body: XYZ[][], face: (y: number, z: number) => number, front: boolean) {
  const cut = (i: number) => body[front ? i : body.length - 1 - i]
  const by = cut(0).map(([x, y, z]) => face(y, z) - x)
  for (let i = 0; i < BLEND; i++) {
    const t = 1 - i / BLEND
    cut(i).forEach((p, j) => (p[0] += j === 0 || j === FLOOR ? 0 : by[j] * t * t * (3 - 2 * t)))
  }
}

/** The face itself, from the first (or last) cut in to its middle. */
function closeEnd(ring: XYZ[], tip: number, face: (y: number, z: number) => number): XYZ[][] {
  const [bottom, top] = [ring[FLOOR][1], ring[0][1]]
  const center = clamp(tip, mix(bottom, top, 0.25), mix(bottom, top, 0.75))
  return Array.from({ length: END_STEPS }, (_, l) => {
    const s = 1 - (l + 1) / END_STEPS
    return ring.map(([, y, z]): XYZ => [face(mix(center, y, s), z * s), mix(center, y, s), z * s])
  })
}

/** No line runs backward: toward the ends, each step stays inside the one before. */
function keepOrder(body: XYZ[][], middle: number) {
  for (let j = SHOULDER; j <= FLOOR; j++) {
    for (let i = 1; i < body.length && body[i][j][0] < middle; i++) body[i][j][0] = Math.max(body[i][j][0], body[i - 1][j][0])
    for (let i = body.length - 2; i > 0 && body[i][j][0] > middle; i--) body[i][j][0] = Math.min(body[i][j][0], body[i + 1][j][0])
  }
}

interface Fitted {
  skin: XYZ[][]
  lines: XYZ[][]
}
const known = new WeakMap<CoupeGeometry, Fitted>()

function fit(g: CoupeGeometry): Fitted {
  const old = known.get(g)
  if (old) return old
  const { over, under } = sideLines(g)
  const edge = g.top.body.map((p: TopPoint): Pair => [p.x, p.z])
  const length = g.hardpoints.length
  const [low, high] = [g.params.rideHeight, Math.max(...over.map((p) => p[1]))]
  // Past the hood front and the tail top the outline turns down, and the length limit below takes over.
  const { hoodFront, deckStart, tailTop } = g.car.points
  const ownTrunk = !drawingOf(g.car.archetype).tailCut
  const roof = (x: number) => (x > hoodFront.x && x < tailTop.x - 0.03 ? ceiling(x) : high)
  const ceiling = table(0, length, 400, (x) => crossing(over, 0, x) ?? high)
  const floor = table(0, length, 400, (x) => crossing(under, 0, x) ?? low)
  const reach = table(0, length, 400, (x) => crossing(edge, 0, x) ?? 0)
  const target = endWidth(g, low, high)
  let body = fitLines(skinOf(g.body), over, under, edge)
  for (let i = 0; i < 3; i++) body = fitWidth(body, target, low, high, reach, roof, floor)
  const [nose, tail] = tips(g)
  const middle = length / 2
  // Seen from the side, no point passes the nose or the tail at its height.
  const start = table(low, high, 400, (y) => Math.min(middle, ...[over, under].map((l) => crossing(l, 1, y, Math.min) ?? middle)))
  const stop = table(low, high, 400, (y) => Math.max(middle, ...[over, under].map((l) => crossing(l, 1, y, Math.max) ?? middle)))
  body = body.map((cut) =>
    cut.map(([x, y, z], j): XYZ => {
      if (j === 0 || j === FLOOR) return [x, y, z]
      // A trunk can kick up at its end. Close to that lip and over it, the outline at this height is far
      // ahead, on the roof: the point goes down to the line instead of forward to it.
      if (ownTrunk && x > deckStart.x && y > tailTop.y - 0.04) return [Math.min(x, tailTop.x), Math.min(y, ceiling(x)), z]
      return [clamp(x, start(y), stop(y)), y, z]
    }),
  )
  keepOrder(body, middle)
  const lines = body.map((cut) => cut.map((q): XYZ => [...q]))
  const faces = [true, false].map((front) => faceOf(body[front ? 0 : body.length - 1], middle, over, under, edge, front))
  meetFace(body, faces[0], true)
  meetFace(body, faces[1], false)
  // The tail curves away from its middle, so a raised lip moves forward there: it stays under the side outline.
  if (ownTrunk) for (const cut of body) for (const p of cut.slice(1, WIDEST)) p[1] = Math.min(p[1], roof(p[0]))
  keepOrder(body, middle)
  const front = closeEnd(body[0], nose[1], faces[0]).reverse()
  const back = closeEnd(body[body.length - 1], tail[1], faces[1])
  const out = { skin: [...front, ...body, ...back], lines }
  known.set(g, out)
  return out
}

/**
 * The right half of the body as one closed grid, `skin[step along][step down]`: from the
 * tip of the nose, over the fourteen cuts, to the tip of the tail, and in each step from
 * the center of the roof to the center of the floor. Its first and last step are one point.
 */
export const fittedSkin = (g: CoupeGeometry): XYZ[][] => fit(g).skin
/** The body lines the page draws, cut to cut: the skin before its two ends turn into the faces. */
export const drawnLines = (g: CoupeGeometry): XYZ[][] => fit(g).lines
