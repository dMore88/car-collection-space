// The three areas inside the car: motor, cockpit and trunk. The wheels hold them, and they set how far a node can go.
import { BOX, WHEEL, bowOf, clamp, normal, outlineOf, tidy, type Shape, type XY } from './model'

/** The lines where the areas start. The cockpit goes from the windshield base to the middle of the rear wheel, and the trunk starts there. */
export const WALL = { front: 281, rear: WHEEL.rear } as const
/** The space the car line keeps from a smallest area, and from a wheel arch. */
export const GAP = { area: 2, arch: 10 } as const

export type AreaId = 'motor' | 'cockpit' | 'trunk'
export type Stop = AreaId | 'wheel' | 'box'
export const AREA_NAMES: Record<Stop, string> = { motor: 'Motor', cockpit: 'Cockpit', trunk: 'Trunk', wheel: 'Wheel arch', box: 'Box' }
/** The smallest areas, as [x, height from the bottom of the car]: the top corners, from front to back. `foot` is where the two sides stand. */
const SMALLEST: Record<AreaId, { top: XY[]; foot: XY }> = {
  // The middle of the motor sits on the middle of the front wheel. It is a little higher than the wheel arch, so it stops the hood first.
  motor: { top: [[WHEEL.front - 70, 85], [WHEEL.front, 110], [WHEEL.front + 70, 113]], foot: [WHEEL.front - 70, WHEEL.front + 70] },
  cockpit: { top: [[281, 103], [352, 153], [405, 160], [425, 65]], foot: [281, 425] },
  trunk: { top: [[WHEEL.rear, 115], [WHEEL.rear + 119, 111]], foot: [WHEEL.rear, WHEEL.rear + 109] },
}
/** The biggest areas. They only stop the drawing of an area: the nodes can go on. `long` is the first or the last x. */
export const BIGGEST: Record<AreaId, { long: number; high: number }> = { motor: { long: WALL.front - 220, high: 150 }, cockpit: { long: WALL.rear, high: 250 }, trunk: { long: WHEEL.rear + 180, high: 150 } }
const IDS = Object.keys(SMALLEST) as AreaId[]
export interface Area { id: AreaId; top: XY[]; foot: [XY, XY] }

const bottom = (s: Shape, x: number) => { const [a, b] = [s['frontChin.x'], s['rearChin.x']]; return s['frontChin.y'] + (s['rearChin.y'] - s['frontChin.y']) * clamp((x - a) / (b - a), 0, 1) }
/** The areas stand on the bottom of the car, so they go up and down with it. */
export const smallest = (s: Shape): Area[] => IDS.map((id) => {
  const { top, foot } = SMALLEST[id]
  return { id, top: top.map(([x, h]) => [x, bottom(s, x) + h] as const), foot: [[foot[0], bottom(s, foot[0])], [foot[1], bottom(s, foot[1])]] }
})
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
const near = (line: readonly XY[], q: XY, gap: number) => !inside(line, q) || away(line, q) < gap
const along = (l: readonly XY[], step = 12) => l.slice(1).flatMap((b, i) => { const a = l[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); return Array.from({ length: n + 1 }, (_, k) => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n] as const) })
/** The top and both sides of an area. The bottom always lies on the bottom of the car. */
const rim = (a: Area) => along([[a.foot[0][0], a.foot[0][1] + 4], ...a.top, [a.foot[1][0], a.foot[1][1] + 4]])

/** What this car line runs into: the smallest areas, the wheel arches and the 800 x 400 box. */
export function stopsOf(s: Shape): Stop[] {
  const { line } = outlineOf(s), out: Stop[] = smallest(s).filter((a) => rim(a).some((q) => near(line, q, GAP.area))).map((a) => a.id)
  if ([WHEEL.front, WHEEL.rear].some((x) => away(line, [x, WHEEL.r]) < WHEEL.arch + GAP.arch)) out.push('wheel')
  if (line.some(([x, y]) => x < -0.05 || x > BOX.long + 0.05 || y > BOX.high + 0.05)) out.push('box')
  return out
}
const free = (s: Shape) => !stopsOf(s).length

/** Goes from one car toward another, and stops at the first area it touches. */
function until(from: Shape, to: Shape): Shape {
  const all = tidy(to)
  if (free(all)) return all
  const keys = Object.keys(to).filter((k) => to[k] !== (from[k] ?? 0))
  let [a, b, best] = [0, 1, from]
  for (let i = 0; i < 10; i++) {
    const t = (a + b) / 2, s = tidy({ ...from, ...Object.fromEntries(keys.map((k) => [k, (from[k] ?? 0) + (to[k] - (from[k] ?? 0)) * t])) })
    if (free(s)) { a = t; best = s } else b = t
  }
  return best
}
/** The closest car to the one you ask for. `slide`: a node that is held keeps following the hand along the limit. */
export function reach(from: Shape, to: Shape, slide?: { x: string; y: string }): Shape {
  const s = { ...nearest(from, to, slide) }
  // A curve you set yourself is never more than the box lets you see.
  for (const k of Object.keys(to)) if (k.endsWith('.bow') && to[k] !== (from[k] ?? 0)) s[k] = Math.round(bowOf(s, k.slice(0, -4)) * 10) / 10
  return s
}
function nearest(from: Shape, to: Shape, slide?: { x: string; y: string }): Shape {
  let s = until(from, to)
  if (!slide || free(tidy(to))) return s
  const { x, y } = slide, off = (q: Shape) => Math.hypot(q[x] - to[x], q[y] - to[y])
  for (const k of [x, y, x, y]) s = until(s, { ...s, [k]: to[k] })
  // Or straight above the hand, on top of the area.
  const lift = (d: number) => tidy({ ...to, [y]: to[y] + d }), best = off(s)
  for (let d = 8; d < best + 8; d += 8) if (free(lift(d))) {
    for (let e = d - 7; e <= d; e++) { const q = lift(e); if (free(q)) return off(q) < best ? q : s }
  }
  return s
}

/** What the car runs into first, on the way from here to the one you ask for. */
export function stoppedBy(s: Shape, to: Shape): Stop[] {
  if (free(tidy(to))) return []
  for (const t of [0.01, 0.03, 0.1, 0.3, 1]) {
    const hit = stopsOf(tidy(Object.fromEntries(Object.keys(to).map((k) => [k, (s[k] ?? 0) + (to[k] - (s[k] ?? 0)) * t]))))
    if (hit.length) return hit
  }
  return []
}

/** Moves the top lines of an area in by the gap, so they stay parallel to the car. */
function inset(top: readonly XY[]): XY[] {
  const d = GAP.area + 0.2
  const edges = top.slice(1).map((b, i): [XY, XY] => { const [nx, ny] = normal(top[i], b); return [[top[i][0] - nx * d, top[i][1] - ny * d], [b[0] - nx * d, b[1] - ny * d]] })
  return top.map((q, i) => {
    const [e, f] = [edges[i - 1], edges[i]]
    if (!e || !f) { const own = e ? e[1] : f[0]; return [own[0], Math.min(own[1], q[1] - d)] }
    const [u, w] = [[e[1][0] - e[0][0], e[1][1] - e[0][1]], [f[1][0] - f[0][0], f[1][1] - f[0][1]]], k = u[0] * w[1] - u[1] * w[0]
    if (Math.abs(k) < 1e-6) return e[1]
    const t = ((f[0][0] - e[0][0]) * w[1] - (f[0][1] - e[0][1]) * w[0]) / k
    return [e[0][0] + u[0] * t, e[0][1] + u[1] * t]
  })
}

/** The areas as they are now: as big as this car line lets them be, until their biggest size, with straight sides. */
export function areasNow(s: Shape): Area[] {
  const { line } = outlineOf(s), g = (k: string) => s[k]
  const high = (x: number) => { let y = 0; for (let i = 1; i < line.length; i++) { const [a, b] = [line[i - 1], line[i]]; if ((a[0] - x) * (b[0] - x) <= 0) y = Math.max(y, a[0] === b[0] ? Math.max(a[1], b[1]) : a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0])) } return y }
  const least = smallest(s), nose = Math.min(WHEEL.front - 70, Math.max(BIGGEST.motor.long, g('hoodFront.x') + 36, g('frontBumper.x') + 10, g('frontChin.x') + 10)), end = Math.max(WHEEL.rear + 119, Math.min(g('tailTop.x') - 8, g('tailCut.x') - 2, BIGGEST.trunk.long)), last = WALL.rear - 2
  const at = (x: number): XY => [x, high(x)], cabin = (k: string) => at(clamp(g(`${k}.x`), WALL.front, last)), cowl: XY = [WALL.front, g('cowl.y')]
  const glass = clamp(g('glassEnd.x'), WALL.front, last), want: Record<AreaId, { top: XY[]; foot: [number, number] }> = {
    motor: { top: [at(nose), at(WHEEL.front), at(WHEEL.front + 70), cowl], foot: [nose, WALL.front] },
    cockpit: { top: [cowl, cabin('roofStart'), cabin('roofEnd'), glass < last ? [glass, g('glassEnd.y')] : at(last)], foot: [WALL.front, glass] },
    trunk: { top: [at(WALL.rear), at(end)], foot: [WALL.rear, Math.max(WHEEL.rear + 109, Math.min(end - 12, g('rearChin.x') - 8))] },
  }
  return least.map(({ id, top: small }) => {
    // The motor also reaches back to the windshield base, where the smallest cockpit starts.
    const low = id === 'motor' ? [...small, least[1].top[0]] : small
    const { foot } = want[id], top = inset(want[id].top).map(([x, y]): XY => [x, Math.min(y, bottom(s, x) + BIGGEST[id].high)]), t = top.map(() => 0), corner = (i: number): XY => [top[i][0] + (low[i][0] - top[i][0]) * t[i], top[i][1] + (low[i][1] - top[i][1]) * t[i]]
    const tight = (l: XY[]) => l.some((q) => near(line, q, GAP.area))
    // Each corner starts on the car line and comes in, toward the smallest area, until its sides are clear.
    for (let n = 0, again = true; again && n < 60; n++) {
      again = false
      const more = new Set<number>()
      top.forEach((_, i) => { if (tight([corner(i)])) more.add(i); else if (i && tight(along([corner(i - 1), corner(i)], 14))) { more.add(i); more.add(i - 1) } })
      for (const i of more) if (t[i] < 1) { t[i] = Math.min(1, t[i] + 0.025); again = true }
    }
    const back = id === 'cockpit' ? Math.max(corner(top.length - 1)[0], low[low.length - 1][0]) : foot[1]
    return { id, top: top.map((_, i) => corner(i)), foot: [[foot[0], bottom(s, foot[0])], [back, bottom(s, back)]] }
  })
}
