// The three areas inside the car: motor, cockpit and trunk. They never change their shape. The wheels hold them, and the car can't be smaller than them.
import { BOX, BOXY, FLOOR, REACH, SIZES, SMALL, WHEEL, bodyLine, boxOf, clamp, frontOutline, isRound, outOfBody, outlineOf, resize, sizeOf, tidy, topOf, topOutline, windowOf, type Shape, type Size, type XY } from './model'

/** The windshield line. The motor ends here, and the cockpit starts 10 px behind it. */
export const WALL = 250
/** The space the car line keeps from a smallest area, and from a wheel arch. */
export const GAP = { area: 2, arch: 10 } as const

export type AreaId = 'motor' | 'cockpit' | 'trunk'
export type Stop = AreaId | 'wheel' | 'box' | 'tall' | 'end' | 'hood' | 'roof' | 'window' | 'body' | 'tail'
export const STOP_NAMES: Record<Stop, string> = { motor: 'motor', cockpit: 'cockpit', trunk: 'trunk', wheel: 'wheel arch', box: 'box', tall: 'height, 40% of the length', end: 'limit of this node', hood: 'hood', roof: 'the line from the roof start to the roof end', window: 'smallest size of the side window', tail: 'the line of the trunk', body: 'the windows need a wider body here' }
export const AREA_NAMES: Record<AreaId, string> = { motor: 'Motor', cockpit: 'Cockpit', trunk: 'Trunk' }
export interface Area { id: AreaId; top: XY[]; foot: [XY, XY] }

const area = (id: AreaId, top: [number, number][], a: number, b: number): Area => ({ id, top: top.map(([x, h]) => [x, FLOOR + h] as const), foot: [[a, FLOOR], [b, FLOOR]] })
/** The window is never lower than this. */
export const WINDOW = { small: 30, large: 40 } as const
/** The areas of each size, over the floor. The wheels hold two of them: the motor goes around the front wheel, and the trunk starts on the rear one. */
export const smallest = (s: Shape): Area[] => {
  const [f, r, t] = [s['wheel.front'], s['wheel.rear'], SIZES[sizeOf(s)].trunk]
  return sizeOf(s) === 'small' ? [
    area('motor', [[f - 70, 78], [f, 107], [f + 70, 110]], f - 70, f + 70),
    area('cockpit', [[WALL + 10, 103], [WALL + 75, 153], [WALL + 130, 160], [WALL + 150, 65]], WALL + 10, WALL + 150),
    area('trunk', [[r, 115], [r + t, 111]], r, r + t - 10),
  ] : [
    area('motor', [[f - 70, 82], [f, 108], [WALL, 120]], f - 70, WALL),
    area('cockpit', [[WALL + 10, 115], [WALL + 80, 167], [WALL + 150, 177], [WALL + 240, 171], [WALL + 270, 75]], WALL + 10, WALL + 270),
    area('trunk', [[r, 137], [r + t, 129]], r, r + t - 10),
  ]
}
/** Half widths of the areas. All three are equally wide next to the cockpit. The motor and the trunk get narrower to the bumpers, with cut corners. The cockpit is narrower at the top, like the people in it. */
const HALF = { small: { wide: 100, corner: 90, end: 60, roof: 40 }, large: { wide: 125, corner: 110, end: 70, roof: 45 } } as const
/** The length of a cut corner: a quarter of a wheel. */
const CUT = 25
const mirror = (l: XY[], across: 0 | 1): XY[] => [...l, ...[...l].reverse().map(([a, b]): XY => (across ? [a, -b] : [-a, b]))]
/** One side of an area from above, from front to rear. */
const sideTop = (s: Shape, a: Area): XY[] => {
  const h = HALF[sizeOf(s)], x = a.top.map((q) => q[0]), [f, r] = [Math.min(...x), Math.max(...x)]
  if (a.id === 'cockpit') return [[f, h.wide], [r, h.wide]]
  return a.id === 'motor' ? [[f, h.end], [f + CUT, h.corner], [r, h.wide]] : [[f, h.wide], [r - CUT, h.corner], [r, h.end]]
}
/** An area from above. */
export const areaTop = (s: Shape, a: Area): XY[] => mirror(sideTop(s, a), 1)
/** An area from the front or from the rear. */
export const areaEnd = (s: Shape, a: Area): XY[] => {
  const h = HALF[sizeOf(s)], top = Math.max(...a.top.map((q) => q[1])), people = a.id === 'cockpit'
  return mirror([[h.wide, FLOOR], [h.wide, people ? a.top[0][1] : top - CUT], [people ? h.roof : h.end, top]], 0)
}
export const areaPath = (a: Area): XY[] => [a.foot[0], ...a.top, a.foot[1], a.foot[0]]

// This runs thousands of times in one drag, so it makes no arrays and takes one root only, at the end.
const away = (l: readonly XY[], [x, y]: XY) => {
  let best = Infinity
  for (let i = 1; i < l.length; i++) {
    const a = l[i - 1], b = l[i], dx = b[0] - a[0], dy = b[1] - a[1], px = x - a[0], py = y - a[1]
    const t = Math.min(1, Math.max(0, (px * dx + py * dy) / (dx * dx + dy * dy || 1))), ex = px - dx * t, ey = py - dy * t, far = ex * ex + ey * ey
    if (far < best) best = far
  }
  return Math.sqrt(best)
}
const inside = (l: readonly XY[], [x, y]: XY) => {
  let is = false
  for (let i = 0, j = l.length - 1; i < l.length; j = i++) if (l[i][1] > y !== l[j][1] > y && x < ((l[j][0] - l[i][0]) * (y - l[i][1])) / (l[j][1] - l[i][1]) + l[i][0]) is = !is
  return is
}
/** The space between the car line and a point. Below zero: the point is out of the car. */
export const space = (line: readonly XY[], q: XY) => (inside(line, q) ? 1 : -1) * away(line, q)
const near = (line: readonly XY[], body: readonly XY[], q: XY, gap: number) => !inside(body, q) || away(line, q) < gap
const along = (l: readonly XY[], step = 12) => l.slice(1).flatMap((b, i) => { const a = l[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); return Array.from({ length: n + 1 }, (_, k) => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n] as const) })
/** The top and both sides of an area. */
const rim = (a: Area) => along([[a.foot[0][0], FLOOR + 3], ...a.top, [a.foot[1][0], FLOOR + 3]])

/** What this car line runs into: the smallest areas, the wheel arches, the 800 x 400 box and the tallest roof. */
export function stopsOf(s: Shape): Stop[] {
  const { line } = outlineOf(s), body = bodyLine(s, line), out: Stop[] = smallest(s).filter((a) => rim(a).some((q) => near(line, body, q, GAP.area))).map((a) => a.id)
  // From above, every area stands inside the body. From the front, the cockpit stands inside the cabin.
  const above = topOutline(s).line, front = frontOutline(s).line
  for (const a of smallest(s)) {
    // Both sides are equal, so one side is enough.
    const half = sideTop(s, a), end = areaEnd(s, a)
    const out2 = along([[half[0][0], 0], ...half, [half[half.length - 1][0], 0]], 30).some((p) => near(above, above, p, GAP.area)) || (a.id === 'cockpit' && along([end[1], end[2], [0, end[2][1]]], 15).some((p) => near(front, front, p, GAP.area)))
    if (out2 && !out.includes(a.id)) out.push(a.id)
  }
  if (outOfBody(s) > 0.11) out.push('body')
  if ([s['wheel.front'], s['wheel.rear']].some((x) => away(line, [x, WHEEL.r]) < WHEEL.arch + GAP.arch)) out.push('wheel')
  if (line.some(([x, y]) => x < -0.05 || x > BOX.long + 0.05 || y > BOX.high + 0.05)) out.push('box')
  if (Math.max(s['roofStart.y'], s['roof.y'], s['roofEnd.y']) > topOf(s) + 0.05) out.push('tall')
  // The bottom of the window goes from the windshield base to the rear window end.
  const belt = (x: number) => s['cowl.y'] + (s['glassEnd.y'] - s['cowl.y']) * clamp((x - s['cowl.x']) / (s['glassEnd.x'] - s['cowl.x']), 0, 1)
  if (['roofStart', 'roof', 'roofEnd'].some((k) => s[`${k}.y`] - belt(s[`${k}.x`]) < WINDOW[sizeOf(s)] - 0.05)) out.push('window')
  else if (!windowOf(s)) out.push('window')
  // The tail cut stays under the line of the trunk, so the lines of the tail never cross.
  const t = clamp((s['tailCut.x'] - s['trunk.x']) / (s['tailTop.x'] - s['trunk.x'] || 1), 0, 1)
  if (s['trunk.y'] + (s['tailTop.y'] - s['trunk.y']) * t < s['tailCut.y'] - 0.001) out.push('tail')
  return out
}
const free = (s: Shape) => !stopsOf(s).length
/** The same car, as round as it can be over the areas. Nothing, when not even the sharp one fits. */
const calm = (s: Shape): Shape | undefined => [1, 0.8, 0.6, 0.4, 0.2, 0].map((k) => (k === 1 ? s : tidy(Object.fromEntries(Object.entries(s).map(([q, v]) => [q, isRound(q) ? v * k : v]))))).find(free)

/** Goes from one car toward another, and stops at the first thing it touches. */
function until(from: Shape, to: Shape, held?: string): Shape {
  const all = tidy(to, held)
  if (free(all)) return all
  const keys = Object.keys(to).filter((k) => to[k] !== (from[k] ?? 0))
  let [a, b, best] = [0, 1, from]
  for (let i = 0; i < 10; i++) {
    const t = (a + b) / 2, s = tidy({ ...from, ...Object.fromEntries(keys.map((k) => [k, (from[k] ?? 0) + (to[k] - (from[k] ?? 0)) * t])) }, held)
    if (free(s)) { a = t; best = s } else b = t
  }
  return best
}
const heldIn = (from: Shape, to: Shape) => { const k = Object.keys(to).filter((q) => to[q] !== (from[q] ?? 0)); return (k.find((q) => REACH[q.split('.')[0]] && /\.[xy]$/.test(q)) ?? k[0])?.split('.')[0] }
/** The closest car to the one you ask for. `held` is a node in the hand: it keeps following the hand along the limit. `lifts` lets it go up over an area, for a view that shows the height. */
export function reach(from: Shape, ask: Shape, held?: string, lifts = true): Shape {
  const to = { ...from, ...ask }
  const lead = held ?? heldIn(from, to)
  let s = until(from, to, lead)
  if (!held || free(tidy(to, lead))) return s
  const y = `${held}.y`, ways = ['x', 'y', 'z'].map((k) => `${held}.${k}`).filter((k) => k in to), off = (q: Shape) => Math.hypot(...ways.map((k) => q[k] - to[k]))
  for (const k of [...ways, ...ways]) s = until(s, { ...s, [k]: to[k] }, lead)
  if (!lifts) return s
  // Or straight above the hand, on top of the area.
  const lift = (d: number) => tidy({ ...to, [y]: to[y] + d }, lead), best = off(s)
  for (let d = 8; d < best + 8; d += 8) if (free(lift(d))) {
    for (let e = d - 7; e <= d; e++) { const q = lift(e); if (free(q)) return off(q) < best ? q : s }
  }
  return s
}
/** What the car runs into first, on the way from here to the one you ask for. */
export function stoppedBy(s: Shape, to: Shape, held?: string): Stop[] {
  const lead = held ?? heldIn(s, to), all = tidy(to, lead)
  if (free(all) && (lead === 'cowl' || lead === 'hood') && all[`${lead}.y`] > Math.max(to[`${lead}.y`], boxOf(all, lead)[2]) + 0.05) return ['hood']
  if (free(all) && lead === 'roof' && all['roof.y'] > Math.max(to['roof.y'], boxOf(all, 'roof')[2]) + 0.05) return ['roof']
  if (free(all)) {
    const past = (k: string) => Math.abs((all[k] ?? 0) - (to[k] ?? 0)) > 3, side = REACH[lead ?? ''] && Math.hypot(all[`${lead}.x`] - to[`${lead}.x`], all[`${lead}.y`] - to[`${lead}.y`]) > 3
    return side || past(`${lead}.z`) || past(`${lead}.in`) || (lead === 'shoulder' && past('shoulder.y')) || (lead === 'edge' && (past('edge.y') || past('edge.x'))) ? ['end'] : []
  }
  for (const t of [0.01, 0.03, 0.1, 0.3, 1]) {
    const hit = stopsOf(tidy(Object.fromEntries(Object.keys(to).map((k) => [k, (s[k] ?? 0) + (to[k] - (s[k] ?? 0)) * t])), lead))
    if (hit.length) return hit
  }
  return []
}

/** The same car in the other size. Where it doesn't fit over the areas, it goes up, only as much as it needs. */
export function changeSize(from: Shape, size: Size): Shape {
  const s = resize(from, size), safe = size === 'small' ? SMALL : BOXY
  const line = ['hoodFront', 'hood', 'cowl', 'glassEnd', 'trunk', 'tailTop'], roof = ['roofStart', 'roof', 'roofEnd'], up = (v: number, to: number, t: number) => v + (to - v) * t
  for (let t = 0; t < 1; t += 0.05) {
    // The roof stays as it is, when the line of the hood and the trunk is enough.
    const q: Record<string, number> = { ...s }
    for (const id of line) q[`${id}.y`] = up(s[`${id}.y`], safe[`${id}.y`], t)
    const first = calm(tidy(q))
    if (first) return first
    for (const id of roof) q[`${id}.y`] = up(s[`${id}.y`], Math.min(topOf(s), safe[`${id}.y`]), t)
    for (const k of Object.keys(q)) if (/\.(z|in|size)$/.test(k)) q[k] = up(q[k], safe[k] ?? 0, t)
    const all = calm(tidy(q))
    if (all) return all
  }
  return safe
}
