// The three areas inside the car: motor, cockpit and trunk. The wheels hold them, and they set how far a node can go.
import { BOX, FLOOR, NEAR, REACH, WHEEL, bowOf, clamp, floorOf, normal, outlineOf, tidy, topOf, type Shape, type XY } from './model'

/** The windshield line. The motor ends here, and the cockpit starts 10 px behind it. */
export const WALL = 250
/** The space the car line keeps from a smallest area, and from a wheel arch. */
export const GAP = { area: 2, arch: 10 } as const

export type AreaId = 'motor' | 'cockpit' | 'trunk'
export type Stop = AreaId | 'wheel' | 'box' | 'tall' | 'end'
export const STOP_NAMES: Record<Stop, string> = { motor: 'motor', cockpit: 'cockpit', trunk: 'trunk', wheel: 'wheel arch', box: 'box', tall: 'height, 40% of the length', end: 'limit of this node' }
export const AREA_NAMES: Record<AreaId, string> = { motor: 'Motor', cockpit: 'Cockpit', trunk: 'Trunk' }
/** The biggest areas: length and height. They stop the drawing of an area. */
export const BIGGEST: Record<AreaId, { long: number; high: number }> = { motor: { long: 220, high: 150 }, cockpit: { long: 315, high: 248 }, trunk: { long: 180, high: 150 } }
export interface Area { id: AreaId; top: XY[]; foot: [XY, XY] }

/** The bottom of the car at x. */
const bottom = (s: Shape, x: number) => { const l = floorOf(s); for (let i = 1; i < l.length; i++) { const [a, b] = [l[i], l[i - 1]]; if (x >= a[0] && x <= b[0] && b[0] > a[0]) return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]) } return FLOOR }
const area = (s: Shape, id: AreaId, top: [number, number][], a: number, b: number): Area => ({ id, top: top.map(([x, h]) => [x, FLOOR + h] as const), foot: [[a, bottom(s, a)], [b, bottom(s, b)]] })
/** The smallest areas. The wheels hold two of them: the motor has its middle on the front wheel, and the trunk starts on the rear one. */
export const smallest = (s: Shape): Area[] => {
  const [f, r] = [s['wheel.front'], s['wheel.rear']]
  return [
    area(s, 'motor', [[f - 70, 78], [f, 107], [f + 70, 110]], f - 70, f + 70),
    area(s, 'cockpit', [[WALL + 10, 103], [WALL + 75, 153], [WALL + 130, 160], [WALL + 150, 65]], WALL + 10, WALL + 150),
    area(s, 'trunk', [[r, 115], [r + 119, 111]], r, r + 109),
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
/** The top and both sides of an area. Its lowest part doesn't count, so a chin can go up. */
const rim = (a: Area) => along([[a.foot[0][0], FLOOR + 25], ...a.top, [a.foot[1][0], FLOOR + 25]])

/** What this car line runs into: the smallest areas, the wheel arches, the 800 x 400 box and the tallest roof. */
export function stopsOf(s: Shape): Stop[] {
  const { line } = outlineOf(s), body = bodyOf(s, line), out: Stop[] = smallest(s).filter((a) => rim(a).some((q) => near(line, body, q, GAP.area))).map((a) => a.id)
  if ([s['wheel.front'], s['wheel.rear']].some((x) => away(line, [x, WHEEL.r]) < WHEEL.arch + GAP.arch)) out.push('wheel')
  if (line.some(([x, y]) => x < -0.05 || x > BOX.long + 0.05 || y > BOX.high + 0.05)) out.push('box')
  if (Math.max(s['roofStart.y'], s['roofEnd.y']) > topOf(s) + 0.05) out.push('tall')
  return out
}
const free = (s: Shape) => !stopsOf(s).length

/** The room of a node: it can move inside it and the area stays still. When you pull more, the room and the area go with the node. */
export interface Room { x: number; y: number; w: number; h: number }
const ROOMS: Record<string, readonly [number, number]> = { frontChin: [30, 20], frontBumper: [20, 20], hoodFront: [20, 20], cowl: [50, 20], roofStart: [100, 30], roofEnd: [100, 30], glassEnd: [102, 50], tailTop: [20, 20], tailCut: [20, 14], rearBumper: [20, 20], rearChin: [30, 20] }
export function roomsOf(s: Shape): Record<string, Room> {
  const least = smallest(s), floor = (x: number) => { let y = FLOOR; for (const a of least) for (let i = 1; i < a.top.length; i++) { const [p, q] = [a.top[i - 1], a.top[i]]; if (x >= p[0] && x <= q[0]) y = Math.max(y, p[1] + ((q[1] - p[1]) * (x - p[0])) / (q[0] - p[0]) + GAP.area) } return y }
  return Object.fromEntries(Object.entries(ROOMS).map(([id, [w, h]]) => {
    const [x, y] = [s[`${id}.x`], s[`${id}.y`]], r = REACH[id], near = NEAR[id]
    const from = near ? s[`${near[0]}.x`] + near[1] : id === 'roofStart' ? s['cowl.x'] : r[0], to = near ? s[`${near[0]}.x`] + near[2] : id === 'roofEnd' ? s['wheel.rear'] + 2 : r[1]
    // It stays where it was, and moves only when its node touches a side.
    const put = (was: number | undefined, at: number, size: number, from: number, to: number) => clamp(clamp(was ?? at - size / 2, from, Math.max(from, to - size)), at - size, at)
    const left = id === 'cowl' ? r[0] : id === 'glassEnd' ? s['wheel.rear'] : put(s[`${id}.roomX`], x, w, Math.max(r[0], from), Math.min(r[1], to))
    return [id, { x: left, y: put(s[`${id}.roomY`], y, h, Math.max(r[2], id === 'frontBumper' || id === 'rearBumper' ? 0 : floor(x)), r[3]), w, h }]
  }))
}
/** Writes the rooms in the car, so the next move starts from them. */
export const withRooms = (s: Shape): Shape => ({ ...s, ...Object.fromEntries(Object.entries(roomsOf(s)).flatMap(([id, r]) => [[`${id}.roomX`, r.x], [`${id}.roomY`, r.y]])) })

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
export function reach(start: Shape, ask: Shape, held?: string): Shape {
  const from = withRooms(start), to = { ...from, ...ask }, s = { ...nearest(from, to, held) }
  // A curve you set yourself is never more than the box lets you see.
  for (const k of Object.keys(to)) if (k.endsWith('.bow') && to[k] !== (from[k] ?? 0)) s[k] = Math.round(bowOf(s, k.slice(0, -4)) * 10) / 10
  for (const k of Object.keys(to)) if (k.includes('.room')) s[k] = to[k]
  return withRooms(s)
}
function nearest(from: Shape, to: Shape, held?: string): Shape {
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
  if (free(all)) return lead && Math.hypot(all[`${lead}.x`] - to[`${lead}.x`], all[`${lead}.y`] - to[`${lead}.y`]) > 3 ? ['end'] : []
  for (const t of [0.01, 0.03, 0.1, 0.3, 1]) {
    const hit = stopsOf(tidy(Object.fromEntries(Object.keys(to).map((k) => [k, (s[k] ?? 0) + (to[k] - (s[k] ?? 0)) * t])), lead))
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

/** The areas as they are now, with straight sides. They end where the rooms of the nodes start, or at their biggest size. */
export function areasNow(s: Shape): Area[] {
  const { line } = outlineOf(s), body = bodyOf(s, line), least = smallest(s), room = roomsOf(s), [f, r] = [s['wheel.front'], s['wheel.rear']], lid = (id: string) => room[id].y - GAP.area
  const high = (x: number) => { let y = 0; for (let i = 1; i < line.length; i++) { const [a, b] = [line[i - 1], line[i]]; if ((a[0] - x) * (b[0] - x) <= 0) y = Math.max(y, a[0] === b[0] ? Math.max(a[1], b[1]) : a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0])) } return y }
  const nose = Math.min(f - 70, Math.max(WALL - BIGGEST.motor.long, room.frontBumper.x + room.frontBumper.w + 2, s['frontChin.x'] + 10, room.hoodFront.x + 36))
  const end = clamp(Math.min(room.tailTop.x, room.rearBumper.x, s['tailCut.x']) - 2, r + 119, r + BIGGEST.trunk.long), last = r - 2
  const at = (x: number): XY => [x, high(x)], cabin = (k: string) => at(clamp(s[`${k}.x`], WALL + 10, last)), hood = [lid('hoodFront'), lid('cowl')]
  // `lids`: how high each corner can go, under the rooms.
  const want: Record<AreaId, { top: XY[]; lids: number[]; foot: [number, number] }> = {
    motor: { top: [at(nose), at(f), at(f + 70), at(WALL)], lids: [hood[0], hood[0] + ((hood[1] - hood[0]) * (f - nose)) / (WALL - nose), hood[1], hood[1]], foot: [nose, WALL] },
    cockpit: { top: [at(WALL + 10), cabin('roofStart'), cabin('roofEnd'), at(last)], lids: [lid('roofStart'), lid('roofStart'), lid('roofEnd'), lid('roofEnd')], foot: [WALL + 10, last] },
    trunk: { top: [at(r), at(end)], lids: [lid('glassEnd'), lid('tailTop')], foot: [r, Math.max(r + 109, Math.min(end - 12, s['rearChin.x'] - 8))] },
  }
  return least.map(({ id, top: small }) => {
    // The motor also reaches back to the windshield base, at the height of its smallest size.
    const low: XY[] = id === 'motor' ? [...small, [WALL, small[2][1]]] : small
    const { foot, lids } = want[id], top = inset(want[id].top).map(([x, y], i): XY => [id === 'cockpit' ? clamp(x, foot[0], foot[1]) : x, Math.max(Math.min(y, lids[i], FLOOR + BIGGEST[id].high), Math.min(y, low[i][1]))]), t = top.map(() => 0), corner = (i: number): XY => [top[i][0] + (low[i][0] - top[i][0]) * t[i], top[i][1] + (low[i][1] - top[i][1]) * t[i]]
    const tight = (l: XY[]) => l.some((q) => near(line, body, q, GAP.area))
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
