// The three areas inside the car: motor, cockpit and trunk. They never change their shape. The wheels hold them, and the car can't be smaller than them.
import { BOX, BOXY, FLOOR, OUTLINE, REACH, SIZES, SMALL, WHEEL, boxOf, clamp, floorOf, outlineOf, resize, sizeOf, tidy, topOf, type Shape, type Size, type XY } from './model'

/** The windshield line. The motor ends here, and the cockpit starts 10 px behind it. */
export const WALL = 250
/** The space the car line keeps from a smallest area, and from a wheel arch. */
export const GAP = { area: 2, arch: 10 } as const

export type AreaId = 'motor' | 'cockpit' | 'trunk'
export type Stop = AreaId | 'wheel' | 'box' | 'tall' | 'end' | 'hood' | 'window'
export const STOP_NAMES: Record<Stop, string> = { motor: 'motor', cockpit: 'cockpit', trunk: 'trunk', wheel: 'wheel arch', box: 'box', tall: 'height, 40% of the length', end: 'limit of this node', hood: 'hood', window: 'smallest height of the side window' }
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
export const areaPath = (a: Area): XY[] => [a.foot[0], ...a.top, a.foot[1], a.foot[0]]

const away = (l: readonly XY[], [x, y]: XY) => {
  let best = Infinity
  for (let i = 1; i < l.length; i++) {
    const [a, b] = [l[i - 1], l[i]], [dx, dy] = [b[0] - a[0], b[1] - a[1]], t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1)
    best = Math.min(best, Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t))
  }
  return best
}
const inside = (l: readonly XY[], [x, y]: XY) => {
  let is = false
  for (let i = 0, j = l.length - 1; i < l.length; j = i++) if (l[i][1] > y !== l[j][1] > y && x < ((l[j][0] - l[i][0]) * (y - l[i][1])) / (l[j][1] - l[i][1]) + l[i][0]) is = !is
  return is
}
/** The space between the car line and a point. Below zero: the point is out of the car. */
export const space = (line: readonly XY[], q: XY) => (inside(line, q) ? 1 : -1) * away(line, q)
const near = (line: readonly XY[], body: readonly XY[], q: XY, gap: number) => !inside(body, q) || away(line, q) < gap
const bodyOf = (s: Shape, line: readonly XY[]) => [...line, ...floorOf(s)]
const along = (l: readonly XY[], step = 12) => l.slice(1).flatMap((b, i) => { const a = l[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); return Array.from({ length: n + 1 }, (_, k) => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n] as const) })
/** The top and both sides of an area. */
const rim = (a: Area) => along([[a.foot[0][0], FLOOR + 3], ...a.top, [a.foot[1][0], FLOOR + 3]])

/** What this car line runs into: the smallest areas, the wheel arches, the 800 x 400 box and the tallest roof. */
export function stopsOf(s: Shape): Stop[] {
  const { line } = outlineOf(s), body = bodyOf(s, line), out: Stop[] = smallest(s).filter((a) => rim(a).some((q) => near(line, body, q, GAP.area))).map((a) => a.id)
  if ([s['wheel.front'], s['wheel.rear']].some((x) => away(line, [x, WHEEL.r]) < WHEEL.arch + GAP.arch)) out.push('wheel')
  if (line.some(([x, y]) => x < -0.05 || x > BOX.long + 0.05 || y > BOX.high + 0.05)) out.push('box')
  if (Math.max(s['roofStart.y'], s['roof.y'], s['roofEnd.y']) > topOf(s) + 0.05) out.push('tall')
  // The bottom of the window goes from the windshield base to the rear window end.
  const belt = (x: number) => s['cowl.y'] + (s['glassEnd.y'] - s['cowl.y']) * clamp((x - s['cowl.x']) / (s['glassEnd.x'] - s['cowl.x']), 0, 1)
  if (['roofStart', 'roof', 'roofEnd'].some((k) => s[`${k}.y`] - belt(s[`${k}.x`]) < WINDOW[sizeOf(s)] - 0.05)) out.push('window')
  return out
}
const free = (s: Shape) => !stopsOf(s).length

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
const heldIn = (from: Shape, to: Shape) => Object.keys(to).find((k) => REACH[k.split('.')[0]] && /\.[xy]$/.test(k) && to[k] !== from[k])?.split('.')[0]
/** The closest car to the one you ask for. `held` is a node in the hand: it keeps following the hand along the limit. */
export function reach(from: Shape, ask: Shape, held?: string): Shape {
  const to = { ...from, ...ask }
  const lead = held ?? heldIn(from, to)
  let s = until(from, to, lead)
  if (!held || free(tidy(to, lead))) return s
  const [x, y] = [`${held}.x`, `${held}.y`], off = (q: Shape) => Math.hypot(q[x] - to[x], q[y] - to[y])
  for (const k of [x, y, x, y]) s = until(s, { ...s, [k]: to[k] }, lead)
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
  if (free(all)) return lead && Math.hypot(all[`${lead}.x`] - to[`${lead}.x`], all[`${lead}.y`] - to[`${lead}.y`]) > 3 ? ['end'] : []
  for (const t of [0.01, 0.03, 0.1, 0.3, 1]) {
    const hit = stopsOf(tidy(Object.fromEntries(Object.keys(to).map((k) => [k, (s[k] ?? 0) + (to[k] - (s[k] ?? 0)) * t])), lead))
    if (hit.length) return hit
  }
  return []
}

/** The same car in the other size. Where it doesn't fit over the areas, it goes up and gets sharper, only as much as it needs. */
export function changeSize(from: Shape, size: Size): Shape {
  const s = resize(from, size), safe = size === 'small' ? SMALL : BOXY
  const line = ['hoodFront', 'hood', 'cowl', 'glassEnd', 'trunk', 'tailTop'], roof = ['roofStart', 'roof', 'roofEnd'], up = (v: number, to: number, t: number) => v + (to - v) * t
  for (let t = 0; t < 1; t += 0.05) {
    // The roof and the round corners stay as they are, when the line of the hood and the trunk is enough.
    const q: Record<string, number> = { ...s }
    for (const id of line) q[`${id}.y`] = up(s[`${id}.y`], safe[`${id}.y`], t)
    const first = tidy(q)
    if (free(first)) return first
    for (const id of roof) q[`${id}.y`] = up(s[`${id}.y`], Math.min(topOf(s), safe[`${id}.y`]), t)
    for (const id of OUTLINE) if (q[`${id}.round`]) q[`${id}.round`] = up(q[`${id}.round`], 0, t)
    const all = tidy(q)
    if (free(all)) return all
  }
  return safe
}
