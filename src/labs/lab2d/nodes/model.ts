// A test: the car as nodes, like a drawing program. A node is a corner, sharp or round. A line is straight or curved.
// Nothing else bends: a round corner only cuts its corner, a curved line has one single arc, so no line can make a wave.
export type XY = readonly [number, number]
export type Shape = Readonly<Record<string, number>>
export type ViewId = 'side' | 'front' | 'rear' | 'top'

/** The box every car fits in. x goes from its front to its back, y starts on the ground. The unit is the wheel: 100 px. */
export const BOX = { long: 800, high: 400 } as const
export const WHEEL = { r: 50, arch: 60 } as const
export const FLOOR = 35
/** Half of a wheel opening, on the floor. */
export const ARCH_FOOT = Math.sqrt(WHEEL.arch ** 2 - (WHEEL.r - FLOOR) ** 2)
/** How far each node can go, from the smallest car to the biggest one: x from, x to, y from, y to. */
export const REACH: Record<string, readonly [number, number, number, number]> = {
  frontChin: [0, 120, FLOOR, 75], frontBumper: [0, 108, 40, 155], hoodFront: [0, 158, 45, 207], cowl: [200, 250, 105, 207], roofStart: [200, 420, 121, 285], roofEnd: [280, 577, 121, 285],
  glassEnd: [500, 677, 105, 237], tailTop: [576, 800, 48, 207], tailCut: [576, 800, 44, 203], rearBumper: [621, 800, 40, 155], rearChin: [581, 800, FLOOR, 75],
}
/** The roof is never taller than this part of the length of the car. */
export const TALLEST = 0.4

const mid = (a: XY, b: XY): XY => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
const dist = (a: XY, b: XY) => Math.hypot(a[0] - b[0], a[1] - b[1])
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
/** To the left of the way from a to b: outward, because every path goes clockwise. */
export const normal = (a: XY, b: XY): XY => { const d = dist(a, b) || 1; return [-(b[1] - a[1]) / d, (b[0] - a[0]) / d] }

/** One straight line, or one arc whose middle stands `bow` px to the left. */
export function arc(a: XY, b: XY, bow: number, n = 24): XY[] {
  if (Math.abs(bow) < 0.01) return [a, b]
  const [nx, ny] = normal(a, b)
  return Array.from({ length: n + 1 }, (_, i) => { const t = i / n, h = 4 * bow * t * (1 - t); return [lerp(a[0], b[0], t) + nx * h, lerp(a[1], b[1], t) + ny * h] as const })
}
const lengthOf = (l: readonly XY[]) => l.slice(1).reduce((s, p, i) => s + dist(l[i], p), 0)
/** The part of a line between two distances from its start. */
function part(l: readonly XY[], from: number, to: number): XY[] {
  const out: XY[] = []; let at = 0
  for (let i = 1; i < l.length; i++) {
    const [a, b] = [l[i - 1], l[i]], d = dist(a, b), on = (s: number): XY => [lerp(a[0], b[0], s), lerp(a[1], b[1], s)]
    if (d < 1e-9) continue
    if (at + d >= from && at <= to) {
      if (!out.length) out.push(on(clamp((from - at) / d, 0, 1)))
      out.push(on(clamp((to - at) / d, 0, 1)))
    }
    at += d
  }
  return out.length ? out : [l[0], l[0]]
}
const cubic = (a: XY, b: XY, c: XY, d: XY, n = 14): XY[] => Array.from({ length: n + 1 }, (_, i) => {
  const t = i / n, u = 1 - t, w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]
  return [w[0] * a[0] + w[1] * b[0] + w[2] * c[0] + w[3] * d[0], w[0] * a[1] + w[1] * b[1] + w[2] * c[1] + w[3] * d[1]] as const
})

export interface Corner { at: XY; round?: number; id?: string }
export interface Side { bow?: number; id?: string }
export interface Path { line: XY[]; corners: Record<string, XY[]>; sides: Record<string, XY[]> }

/** Joins corners with straight or curved lines, then rounds each corner. `sides[i]` leaves corner i. */
export function join(nodes: readonly Corner[], sides: readonly Side[], closed = false): Path {
  const n = nodes.length, count = closed ? n : n - 1
  const lines = Array.from({ length: count }, (_, i) => arc(nodes[i].at, nodes[(i + 1) % n].at, sides[i]?.bow ?? 0)), len = lines.map(lengthOf)
  const r = nodes.map((c, i) => (!closed && (i === 0 || i === n - 1) ? 0 : clamp(c.round ?? 0, 0, 10) / 10))
  // Two round corners share the line between them, so they never cross.
  const share = (mine: number, other: number) => (mine ? Math.min(mine, mine / (mine + other)) : 0)
  const cut = nodes.map((_, i) => {
    if (!r[i]) return 0
    const before = (i - 1 + n) % n
    return Math.min(share(r[i], r[before]) * len[before], share(r[i], r[(i + 1) % n]) * len[i])
  })
  const parts = lines.map((l, i) => part(l, cut[i], len[i] - cut[(i + 1) % n]))
  const out: Path = { line: [], corners: {}, sides: {} }
  const bend = (i: number): XY[] => {
    const p = nodes[i].at, before = parts[(i - 1 + n) % n], after = parts[i]
    if (!cut[i] || !before || !after) return [p]
    const a = before[before.length - 1], b = after[0]
    // The handles meet where the line that arrives and the line that leaves cross, so the corner turns only one way.
    const [la, lb, L] = [lines[(i - 1 + n) % n], lines[i], len[(i - 1 + n) % n]]
    const [qa, qb] = [part(la, L - cut[i], L - cut[i] * 0.98)[1], part(lb, cut[i] * 0.98, cut[i])[0]], u = [qa[0] - a[0], qa[1] - a[1]], w = [qb[0] - b[0], qb[1] - b[1]]
    const k = u[0] * w[1] - u[1] * w[0], [dx, dy] = [b[0] - a[0], b[1] - a[1]], s = (dx * w[1] - dy * w[0]) / k, t = (dx * u[1] - dy * u[0]) / k
    if (!(s > 0 && t > 0) || Math.max(s, t) > 200) return [a, b]
    return cubic(a, [a[0] + u[0] * s * 0.58, a[1] + u[1] * s * 0.58], [b[0] + w[0] * t * 0.58, b[1] + w[1] * t * 0.58], b)
  }
  for (let i = 0; i < n; i++) {
    const c = bend(i)
    if (nodes[i].id) out.corners[nodes[i].id!] = c
    out.line.push(...c)
    if (i < count) { out.line.push(...parts[i]); if (sides[i]?.id) out.sides[sides[i].id!] = parts[i] }
  }
  if (closed) out.line.push(out.line[0])
  return out
}

// ---- The car ----

const OUTLINE = ['frontChin', 'frontBumper', 'hoodFront', 'cowl', 'roofStart', 'roofEnd', 'glassEnd', 'tailTop', 'tailCut', 'rearBumper', 'rearChin'] as const
const OUTLINE_LINES = ['lowNose', 'nose', 'hood', 'windshield', 'roof', 'rearGlass', 'trunk', 'tail', 'rearHigh', 'rearLow'] as const
/** Lines across the car. Each one starts on the outline; its corner has a half width, and can sit back and lower. */
export const ACROSS = ['hoodFront', 'cowl', 'roofStart', 'roofEnd', 'glassEnd', 'tailTop'] as const
const back = (k: string) => (k === 'roofEnd' || k === 'glassEnd' || k === 'tailTop' ? -1 : 1)

export const BOXY: Shape = {
  'wheel.front': 150, 'wheel.rear': 565,
  'frontChin.x': 19, 'frontChin.y': 35, 'frontBumper.x': 19, 'frontBumper.y': 95.2, 'hoodFront.x': 19, 'hoodFront.y': 155.4, 'cowl.x': 250, 'cowl.y': 155.4, 'roofStart.x': 250, 'roofStart.y': 221,
  'roofEnd.x': 566, 'roofEnd.y': 221, 'glassEnd.x': 566, 'glassEnd.y': 155.4, 'tailTop.x': 719, 'tailTop.y': 155.4, 'tailCut.x': 719, 'tailCut.y': 128, 'rearBumper.x': 719, 'rearBumper.y': 95.2, 'rearChin.x': 719, 'rearChin.y': 35,
  'hoodFront.z': 126.9, 'cowl.z': 120.3, 'roofStart.z': 120.3, 'roofEnd.z': 120.3, 'glassEnd.z': 120.3, 'tailTop.z': 126.9,
  'frontCorner.z': 144.4, 'frontWheel.z': 144.4, 'rearWheel.z': 144.4, 'rearCorner.z': 144.4,
  'shoulder.y': 155.4, 'shoulder.in': 0, 'edge.y': 100.7, 'sill.in': 0, 'frontPillar.size': 8.8, 'rearPillar.size': 8.8,
}
export const COUPE: Shape = {
  ...BOXY, 'frontChin.x': 29.9, 'frontChin.y': 35, 'frontBumper.y': 94.1, 'frontBumper.round': 5, 'hoodFront.x': 48.5, 'hoodFront.y': 126.9, 'hoodFront.round': 6, 'nose.bow': 2.2, 'hood.bow': 6.6, 'cowl.x': 250, 'cowl.y': 163,
  'windshield.bow': 6.6, 'roofStart.x': 352.6, 'roofStart.y': 215.5, 'roofStart.round': 7, 'roof.bow': 4.4, 'roofEnd.x': 491.5, 'roofEnd.y': 216.6, 'roofEnd.round': 9, 'rearGlass.bow': 2.2, 'glassEnd.x': 626, 'glassEnd.y': 177.2, 'glassEnd.round': 6,
  'tailTop.x': 707, 'tailTop.y': 168.5, 'tailCut.x': 704.8, 'tailCut.y': 153.2, 'rearBumper.y': 122.5, 'rearBumper.round': 4, 'rearChin.x': 702.6, 'rearChin.y': 35,
  'hoodFront.z': 67.8, 'hoodFront.back': 10.9, 'hoodFront.drop': 10.9, 'cowl.z': 113.8, 'cowl.back': 17.5, 'cowl.drop': 2.2, 'roofStart.z': 78.8, 'roofStart.back': 9.8, 'roofStart.drop': 5.5, 'roofEnd.z': 76.6, 'roofEnd.back': 0, 'roofEnd.drop': 5.5,
  'glassEnd.z': 103.9, 'glassEnd.back': 30.6, 'glassEnd.drop': 6.6, 'tailTop.z': 85.3, 'tailTop.back': 9.8, 'tailTop.drop': 3.3,
  'frontCorner.z': 133.4, 'frontCorner.back': 37.2, 'frontCorner.round': 4, 'fender.bow': 1.1, 'frontWheel.z': 147.7, 'frontWheel.round': 2, 'doors.bow': -12, 'rearWheel.z': 148.8, 'rearWheel.round': 2, 'rearCorner.z': 137.8, 'rearCorner.back': 27.3, 'rearCorner.round': 4,
  'shoulder.y': 153.2, 'shoulder.in': 12, 'shoulder.round': 5, 'edge.y': 100.7, 'edge.round': 3, 'sill.in': 6.6, 'frontPillar.size': 7.7, 'rearPillar.size': 17.5,
}

const g = (s: Shape, k: string) => s[k] ?? 0

/** The nodes at each end stay near the bumper. The one you hold takes the bumper with it. */
export const NEAR: Record<string, readonly [string, number, number]> = { hoodFront: ['frontBumper', 0, 50], frontChin: ['frontBumper', 0, 35], tailTop: ['rearBumper', -45, 10], tailCut: ['rearBumper', -45, 5], rearChin: ['rearBumper', -40, 0] }

/** Keeps the nodes in their order, between the smallest and the biggest car. `held` is the node that leads. */
export function tidy(to: Shape, held?: string): Shape {
  const s: Record<string, number> = { ...to }, fix = (k: string, a: number, b: number) => { s[k] = Math.round(clamp(s[k] ?? 0, a, Math.max(a, b)) * 10) / 10 }
  const x = (id: string, a = 0, b: number = BOX.long) => fix(`${id}.x`, Math.max(REACH[id][0], a), Math.min(REACH[id][1], b)), y = (id: string, a = 0, b: number = BOX.high) => fix(`${id}.y`, Math.max(REACH[id][2], a), Math.min(REACH[id][3], b))
  const near = held ? NEAR[held] : undefined
  if (near) { x(held!); fix(`${near[0]}.x`, s[`${held}.x`] - near[2], s[`${held}.x`] - near[1]) }
  x('frontBumper'); x('rearBumper')
  const front = s['frontBumper.x'], rear = s['rearBumper.x']
  // The wheels follow the ends of the car: the front one stands 72 to 135 px behind the bumper, the rear one 121 to 225 px before it.
  fix('wheel.front', Math.max(120, front + 72), Math.min(180, front + 135)); fix('wheel.rear', Math.max(500, rear - 225), Math.min(575, rear - 121))
  for (const [id, [end, a, b]] of Object.entries(NEAR)) x(id, s[`${end}.x`] + a, Math.min(s[`${end}.x`] + b, id === 'frontChin' ? s['wheel.front'] - ARCH_FOOT - 2 : BOX.long))
  // The windshield never leans to the front, and the roof is at least 60 px long.
  x('cowl'); x('glassEnd', s['wheel.rear'], s['wheel.rear'] + 102); x('roofStart', s['cowl.x']); x('roofEnd', s['roofStart.x'] + 60, Math.min(s['wheel.rear'] + 2, s['glassEnd.x']))
  y('frontChin'); y('frontBumper', s['frontChin.y'] + 5); y('hoodFront', s['frontBumper.y'] + 5); y('cowl')
  y('rearChin'); y('rearBumper', s['rearChin.y'] + 5); y('tailCut', s['rearBumper.y'] + 4); y('tailTop', s['tailCut.y'] + 4); y('glassEnd')
  y('roofStart', s['cowl.y'] + 16); y('roofEnd', s['glassEnd.y'] + 16)
  for (const k of ['frontCorner', 'frontWheel', 'rearWheel', 'rearCorner']) fix(`${k}.z`, 66, 220)
  const wide = Math.max(s['frontWheel.z'], s['rearWheel.z'])
  for (const k of ACROSS) { fix(`${k}.z`, 33, wide); fix(`${k}.back`, 0, 66); fix(`${k}.drop`, 0, 33) }
  for (const k of ['frontCorner', 'rearCorner']) fix(`${k}.back`, 0, 77)
  fix('shoulder.in', 0, 55); fix('sill.in', 0, 55); fix('shoulder.y', 105, Math.min(s['cowl.y'] - s['cowl.drop'], s['glassEnd.y'] - s['glassEnd.drop'])); fix('edge.y', 44, s['shoulder.y'] - 5)
  for (const k of Object.keys(s)) { if (k.endsWith('.round')) fix(k, 0, 10); if (k.endsWith('.size')) fix(k, 3, 50); if (k.endsWith('.bow')) fix(k, -40, 40) }
  return s
}

/** How tall this car can be. */
export const topOf = (s: Shape) => Math.min(REACH.roofStart[3], TALLEST * (Math.max(s['rearBumper.x'], s['tailTop.x']) - Math.min(s['frontBumper.x'], s['hoodFront.x'], s['frontChin.x'])))
/** The bottom of the car, from the rear chin to the front one. It is split at the wheels, so each chin moves alone. */
export const floorOf = (s: Shape): XY[] => [p(s, 'rearChin'), [g(s, 'wheel.rear') + ARCH_FOOT, FLOOR], [g(s, 'wheel.front') - ARCH_FOOT, FLOOR], p(s, 'frontChin')]

export interface Drawn { outline: Path; lines: { d: XY[]; id?: string; thin?: boolean }[]; glass: XY[][]; extra: Path[] }

const p = (s: Shape, k: string): XY => [g(s, `${k}.x`), g(s, `${k}.y`)]
/** The corner of a line across the car, in 3D. */
export const cornerOf = (s: Shape, k: string) => ({ x: g(s, `${k}.x`) + back(k) * g(s, `${k}.back`), y: g(s, `${k}.y`) - g(s, `${k}.drop`), z: g(s, `${k}.z`) })
export const maxWide = (s: Shape) => Math.max(g(s, 'frontWheel.z'), g(s, 'rearWheel.z'))

export const outlineOf = (s: Shape) => join(OUTLINE.map((id) => ({ id, at: p(s, id), round: g(s, `${id}.round`) })), OUTLINE_LINES.map((id) => ({ id, bow: bowOf(s, id) })))
export const sideAt = (s: Shape, id: string): [XY, XY] => { const i = (OUTLINE_LINES as readonly string[]).indexOf(id); return [p(s, OUTLINE[i]), p(s, OUTLINE[i + 1])] }
/** The curve of a line in the side view. It gets flatter where it would leave the box, so a curve never blocks its nodes. */
export function bowOf(s: Shape, id: string): number {
  const bow = g(s, `${id}.bow`)
  if (!bow || !(OUTLINE_LINES as readonly string[]).includes(id)) return bow
  const [a, b] = sideAt(s, id), high = topOf(s), fits = (t: number) => arc(a, b, bow * t).every(([x, y]) => x > -0.01 && x < BOX.long + 0.01 && y < high + 0.01)
  if (fits(1)) return bow
  let [lo, hi] = [0, 1]
  for (let i = 0; i < 12; i++) { const t = (lo + hi) / 2; if (fits(t)) lo = t; else hi = t }
  return bow * lo
}

function sideView(s: Shape): Drawn {
  const outline = outlineOf(s)
  // The cabin side: the four corners of the greenhouse. The window sits inside it, one pillar away from each edge.
  const c = ['cowl', 'roofStart', 'roofEnd', 'glassEnd'].map((k) => { const q = cornerOf(s, k); return [q.x, q.y] as XY })
  const bows = ['windshield', 'roof', 'rearGlass'].map((k) => bowOf(s, k)), round = ['', 'roofStart', 'roofEnd', ''].map((k) => (k ? g(s, `${k}.round`) : 0))
  const cabin = join(c.map((at, i) => ({ at, round: round[i] })), bows.map((bow) => ({ bow })))
  const inset = [g(s, 'frontPillar.size'), 7, g(s, 'rearPillar.size'), 3]
  const moved = c.map((a, i) => { const b = c[(i + 1) % 4], [nx, ny] = normal(a, b), o = -inset[i]; return [[a[0] + nx * o, a[1] + ny * o], [b[0] + nx * o, b[1] + ny * o]] as [XY, XY] })
  const meet = ([a, b]: [XY, XY], [d, e]: [XY, XY]): XY => {
    const r = [b[0] - a[0], b[1] - a[1]], q = [e[0] - d[0], e[1] - d[1]], k = r[0] * q[1] - r[1] * q[0]
    if (Math.abs(k) < 1e-6) return b
    const t = ((d[0] - a[0]) * q[1] - (d[1] - a[1]) * q[0]) / k; return [a[0] + r[0] * t, a[1] + r[1] * t]
  }
  const w = c.map((_, i) => meet(moved[(i + 3) % 4], moved[i]))
  const fits = w[3][0] - w[0][0] > 30 && w[2][0] - w[1][0] > 5 && w[1][1] - w[0][1] > 6 && w[2][1] - w[3][1] > 6
  const window = join(w.map((at, i) => ({ at, round: round[i] })), [...bows.map((bow) => ({ bow })), {}], true)
  const belt = (x: number) => lerp(c[0][1], c[3][1], clamp((x - c[0][0]) / (c[3][0] - c[0][0]), 0, 1))
  const door = [Math.max(g(s, 'wheel.front') + 72, c[0][0] + 12), Math.min(g(s, 'wheel.rear') - 72, c[3][0] - 22)]
  const top = (x: number) => { let y = 0; for (let i = 1; i < window.line.length; i++) { const [a, b] = [window.line[i - 1], window.line[i]]; if ((a[0] - x) * (b[0] - x) <= 0 && a[0] !== b[0]) y = Math.max(y, lerp(a[1], b[1], (x - a[0]) / (b[0] - a[0]))) } return y }
  const pillar = clamp(door[1] - 14, w[1][0], w[2][0])
  return {
    outline, extra: [], glass: fits ? [window.line] : [],
    lines: [
      { d: cabin.line, thin: true }, { d: [c[0], c[3]], thin: true },
      ...(door[1] - door[0] > 60 ? [{ d: [[door[0], belt(door[0])], [door[0], FLOOR + 13], [door[1], FLOOR + 13], [door[1], belt(door[1])]] as XY[] }] : []),
      ...(fits && pillar > w[0][0] ? [{ d: [[pillar, top(pillar)], [door[1], belt(door[1]) + 3]] as XY[] }] : []),
    ],
  }
}

/** A line across the car, seen from above or from the front: one arc, from side to side. */
const acrossTop = (s: Shape, k: string, half = g(s, `${k}.z`)): XY[] => { const c = cornerOf(s, k), b = g(s, `${k}.back`); return arc([c.x, -half], [c.x, half], back(k) * b) }
const acrossFront = (s: Shape, k: string, half = g(s, `${k}.z`)): XY[] => { const c = cornerOf(s, k); return arc([-half, c.y], [half, c.y], g(s, `${k}.drop`)) }

export const topOutline = (s: Shape) => {
  const f = g(s, 'frontBumper.x'), r = g(s, 'rearBumper.x'), bf = g(s, 'frontCorner.back'), br = g(s, 'rearCorner.back')
  const half: [string, number, number][] = [['frontCorner', f + bf, g(s, 'frontCorner.z')], ['frontWheel', g(s, 'wheel.front'), g(s, 'frontWheel.z')], ['rearWheel', g(s, 'wheel.rear'), g(s, 'rearWheel.z')], ['rearCorner', r - br, g(s, 'rearCorner.z')]]
  const of = (k: string) => g(s, `${k}.round`)
  return join(
    [...half.map(([id, x, z]) => ({ id, at: [x, z] as XY, round: of(id) })), ...[...half].reverse().map(([id, x, z]) => ({ id: `${id}'`, at: [x, -z] as XY, round: of(id) }))],
    [{ id: 'fender', bow: g(s, 'fender.bow') }, { id: 'doors', bow: g(s, 'doors.bow') }, { id: 'quarter', bow: g(s, 'quarter.bow') }, { id: 'rearCorner.across', bow: br }, { id: "quarter'", bow: g(s, 'quarter.bow') }, { id: "doors'", bow: g(s, 'doors.bow') }, { id: "fender'", bow: g(s, 'fender.bow') }, { id: 'frontCorner.across', bow: bf }], true)
}
function topView(s: Shape): Drawn {
  const c = Object.fromEntries(ACROSS.map((k) => [k, cornerOf(s, k)])), both = (a: XY, b: XY, bow = 0, id?: string) => [1, -1].map((m) => ({ id, d: arc([a[0], a[1]], [b[0], b[1]], bow).map(([x, z]) => [x, z * m] as XY) }))
  const at = (k: string): XY => [c[k].x, c[k].z]
  // Glass from above: windshield, rear window and the two side windows, one pillar away from the cabin side.
  const [fp, rp] = [g(s, 'frontPillar.size'), g(s, 'rearPillar.size')]
  const pane = (a: string, b: string, t: number) => { const [p1, p2] = [acrossTop(s, a, g(s, `${a}.z`) - t), acrossTop(s, b, g(s, `${b}.z`) - t)]; return [...p1, ...p2.reverse(), p1[0]] }
  const slide = (a: XY, b: XY, d: number): XY => { const t = clamp(d / (dist(a, b) || 1), 0, 0.45); return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)] }
  const pane2 = [slide(at('cowl'), at('glassEnd'), fp), slide(at('roofStart'), at('roofEnd'), fp), slide(at('roofEnd'), at('roofStart'), rp), slide(at('glassEnd'), at('cowl'), rp)]
  const flat = Math.abs(c.cowl.z - c.roofStart.z) < 3 && Math.abs(c.glassEnd.z - c.roofEnd.z) < 3
  return {
    outline: topOutline(s), extra: [], glass: [pane('cowl', 'roofStart', Math.min(fp, 40)), pane('roofEnd', 'glassEnd', Math.min(fp, 40)), ...(flat ? [] : [1, -1].map((m) => [...pane2, pane2[0]].map(([x, z]) => [x, z * m] as XY)))],
    lines: [
      ...ACROSS.map((k) => ({ d: acrossTop(s, k), id: `${k}.across` })),
      ...both(at('hoodFront'), at('cowl'), 0), ...both(at('cowl'), at('glassEnd')), ...both(at('roofStart'), at('roofEnd')), ...both(at('cowl'), at('roofStart')), ...both(at('roofEnd'), at('glassEnd')), ...both(at('glassEnd'), at('tailTop')),
    ],
  }
}
function endView(s: Shape, rear: boolean): Drawn {
  const W = maxWide(s), [base, roof] = rear ? ['glassEnd', 'roofEnd'] : ['cowl', 'roofStart'], b = cornerOf(s, base), t = cornerOf(s, roof), bow = g(s, 'cabinSide.bow')
  const roofTop = Math.max(...outlineOf(s).sides.roof.map((q) => q[1]), t.y), shoulder = W - g(s, 'shoulder.in')
  const half: Corner[] = [
    { id: 'sill', at: [W - g(s, 'sill.in'), FLOOR] }, { id: 'edge', at: [W, g(s, 'edge.y')], round: g(s, 'edge.round') }, { id: 'shoulder', at: [shoulder, g(s, 'shoulder.y')], round: g(s, 'shoulder.round') },
    { id: `${base}.corner`, at: [Math.min(b.z, W), b.y] }, { id: `${roof}.corner`, at: [t.z, t.y], round: g(s, 'roofSide.round') }]
  const left = half.map((c) => ({ ...c, id: `${c.id}'`, at: [-c.at[0], c.at[1]] as XY }))
  const outline = join([...left, ...[...half].reverse()], [{}, {}, {}, { id: "cabinSide'", bow }, { bow: roofTop - t.y }, { id: 'cabinSide', bow }, {}, {}, {}])
  const fp = g(s, 'frontPillar.size'), [zl, zh] = [Math.max(b.z - fp, 12), Math.max(t.z - fp, 10)]
  const low = arc([-zl, b.y], [zl, b.y], g(s, `${base}.drop`)), high = arc([-zh, t.y], [zh, t.y], g(s, `${roof}.drop`)), up = arc([zl, b.y], [zh, t.y], -bow)
  const glass = [...low, ...up, ...[...high].reverse(), ...[...up].reverse().map(([x, y]) => [-x, y] as XY)]
  const end = rear ? 'tailTop' : 'hoodFront', e = cornerOf(s, end), body = rear ? 'rearCorner' : 'frontCorner'
  const lineTo = (a: XY, d: XY) => [1, -1].map((m) => ({ d: [[a[0] * m, a[1]], [d[0] * m, d[1]]] as XY[] }))
  const bz = g(s, `${body}.z`), by = rear ? g(s, 'rearBumper.y') : g(s, 'frontBumper.y'), cy = rear ? g(s, 'rearChin.y') : g(s, 'frontChin.y')
  return {
    outline, extra: [], glass: [glass],
    lines: [
      { d: acrossFront(s, base), id: `${base}.across` }, { d: acrossFront(s, end), id: `${end}.across` }, ...lineTo([e.z, e.y], [b.z, b.y]),
      ...(rear ? [{ d: arc([-e.z, g(s, 'tailCut.y') - g(s, 'tailTop.drop')], [e.z, g(s, 'tailCut.y') - g(s, 'tailTop.drop')], g(s, 'tailTop.drop')) }] : []),
      { d: [[-bz, by], [bz, by]], thin: true }, { d: [[-bz, cy], [bz, cy]], thin: true }, ...lineTo([bz, by], [bz, cy]).map((l) => ({ ...l, thin: true })), ...lineTo([e.z, rear ? g(s, 'tailCut.y') - g(s, 'tailTop.drop') : e.y], [bz, by]).map((l) => ({ ...l, thin: true })),
    ],
  }
}
export const draw = (s: Shape, v: ViewId): Drawn => (v === 'side' ? sideView(s) : v === 'top' ? topView(s) : endView(s, v === 'rear'))

// ---- What you can hold ----

export interface Field { key: string; label: string; min: number; max: number; step?: number; unit?: string }
export interface Handle {
  id: string; name: string; kind: 'corner' | 'sharp' | 'line'
  /** Where it stands in each view that shows it. */
  at: Partial<Record<ViewId, (s: Shape) => XY>>
  move: (s: Shape, v: ViewId, to: XY) => Record<string, number>
  fields: Field[]
  lights: string[]
}
const X = (k: string): Field => ({ key: `${k}.x`, label: 'Forward / back', min: REACH[k][0], max: REACH[k][1] })
const Y = (k: string): Field => ({ key: `${k}.y`, label: 'Down / up', min: REACH[k]?.[2] ?? 40, max: REACH[k]?.[3] ?? 207 })
const Z = (k: string): Field => ({ key: `${k}.z`, label: 'Narrow / wide', min: 33, max: 220 })
const ROUND = (k: string): Field => ({ key: `${k}.round`, label: 'Sharp / round', min: 0, max: 10, step: 0.5, unit: '' })
const BOW = (k: string): Field => ({ key: `${k}.bow`, label: 'Inward / straight / outward', min: -40, max: 40 })

const outlineNode = (id: (typeof OUTLINE)[number], name: string, round: boolean): Handle => {
  const i = OUTLINE.indexOf(id)
  return { id, name, kind: round ? 'corner' : 'sharp', at: { side: (s) => p(s, id) }, move: (_, __, [x, y]) => ({ [`${id}.x`]: x, [`${id}.y`]: y }), fields: [X(id), Y(id), ...(round ? [ROUND(id)] : [])], lights: [OUTLINE_LINES[i - 1], OUTLINE_LINES[i], id].filter(Boolean) as string[] }
}
const outlineLine = (id: (typeof OUTLINE_LINES)[number], name: string): Handle => ({
  id: `${id}.line`, name, kind: 'line', lights: [id], fields: [BOW(id)],
  at: { side: (s) => { const [a, b] = sideAt(s, id), m = mid(a, b), n = normal(a, b), w = bowOf(s, id); return [m[0] + n[0] * w, m[1] + n[1] * w] } },
  move: (s, _, to) => { const [a, b] = sideAt(s, id), m = mid(a, b), n = normal(a, b); return { [`${id}.bow`]: (to[0] - m[0]) * n[0] + (to[1] - m[1]) * n[1] } },
})
const acrossCorner = (k: (typeof ACROSS)[number], name: string, end: 'front' | 'rear', round?: string): Handle => ({
  id: `${k}.corner`, name, kind: round ? 'corner' : 'sharp', lights: [`${k}.across`, `${k}.corner`],
  at: { top: (s) => { const c = cornerOf(s, k); return [c.x, c.z] }, [end]: (s: Shape) => { const c = cornerOf(s, k); return [c.z, c.y] } },
  move: (s, v, [a, b]) => (v === 'top' ? { [`${k}.back`]: back(k) * (a - g(s, `${k}.x`)), [`${k}.z`]: b } : { [`${k}.z`]: a, [`${k}.drop`]: g(s, `${k}.y`) - b }),
  fields: [Z(k), { key: `${k}.back`, label: 'Curve from above', min: 0, max: 66 }, { key: `${k}.drop`, label: 'Curve from the front', min: 0, max: 33 }, ...(round ? [ROUND(round)] : [])],
})
const planNode = (k: string, name: string, x: (s: Shape) => number, way: 0 | 1 | -1): Handle => ({
  id: k, name, kind: 'corner', lights: [k, ...(k === 'frontCorner' ? ['fender', 'frontCorner.across'] : k === 'frontWheel' ? ['fender', 'doors'] : k === 'rearWheel' ? ['doors', 'quarter'] : ['quarter', 'rearCorner.across'])],
  at: { top: (s) => [x(s) + way * g(s, `${k}.back`), g(s, `${k}.z`)] },
  move: (s, _, [a, z]) => ({ [`${k}.z`]: z, ...(way ? { [`${k}.back`]: way * (a - x(s)) } : {}) }),
  fields: [Z(k), ...(way ? [{ key: `${k}.back`, label: 'Curve from above', min: 0, max: 77 }] : []), ROUND(k)],
})
const planLine = (id: string, name: string, from: string, to: string): Handle => {
  const ends = (s: Shape): [XY, XY] => [HANDLES.find((h) => h.id === from)!.at.top!(s), HANDLES.find((h) => h.id === to)!.at.top!(s)]
  return {
    id: `${id}.line`, name, kind: 'line', lights: [id, `${id}'`], fields: [BOW(id)],
    at: { top: (s) => { const [a, b] = ends(s), m = mid(a, b), n = normal(a, b), w = g(s, `${id}.bow`); return [m[0] + n[0] * w, m[1] + n[1] * w] } },
    move: (s, _, to2) => { const [a, b] = ends(s), m = mid(a, b), n = normal(a, b); return { [`${id}.bow`]: (to2[0] - m[0]) * n[0] + (to2[1] - m[1]) * n[1] } },
  }
}
const ends = (at: (s: Shape) => XY) => ({ front: at, rear: at })
const cabinEnds = (s: Shape, v: ViewId): [XY, XY] => { const [b, t] = v === 'rear' ? ['glassEnd', 'roofEnd'] : ['cowl', 'roofStart'], [c, d] = [cornerOf(s, b), cornerOf(s, t)]; return [[d.z, d.y], [c.z, c.y]] }
const onCabin = (v: ViewId) => (s: Shape): XY => { const [a, b] = cabinEnds(s, v), m = mid(a, b), n = normal(a, b), w = g(s, 'cabinSide.bow'); return [m[0] + n[0] * w, m[1] + n[1] * w] }

export const HANDLES: Handle[] = [
  outlineNode('frontChin', 'Front chin', false), outlineNode('frontBumper', 'Front bumper', true), outlineNode('hoodFront', 'Hood front', true), outlineNode('cowl', 'Windshield base', false),
  outlineNode('roofStart', 'Roof start', true), outlineNode('roofEnd', 'Rear window start', true), outlineNode('glassEnd', 'Rear window end', true), outlineNode('tailTop', 'Tail top', true), outlineNode('tailCut', 'Tail cut', false), outlineNode('rearBumper', 'Rear bumper', true), outlineNode('rearChin', 'Rear chin', false),
  outlineLine('nose', 'Nose'), outlineLine('hood', 'Hood'), outlineLine('windshield', 'Windshield'), outlineLine('roof', 'Roof'), outlineLine('rearGlass', 'Rear window'), outlineLine('trunk', 'Trunk'),
  planNode('frontCorner', 'Body, front corner', (s) => g(s, 'frontBumper.x'), 1), planNode('frontWheel', 'Body, front wheel', (s) => g(s, 'wheel.front'), 0), planNode('rearWheel', 'Body, rear wheel', (s) => g(s, 'wheel.rear'), 0), planNode('rearCorner', 'Body, rear corner', (s) => g(s, 'rearBumper.x'), -1),
  planLine('fender', 'Front fender', 'frontCorner', 'frontWheel'), planLine('doors', 'Doors', 'frontWheel', 'rearWheel'), planLine('quarter', 'Rear fender', 'rearWheel', 'rearCorner'),
  acrossCorner('hoodFront', 'Hood, front corner', 'front'), acrossCorner('cowl', 'Windshield, bottom corner', 'front'), acrossCorner('roofStart', 'Windshield, top corner', 'front', 'roofSide'),
  acrossCorner('roofEnd', 'Rear window, top corner', 'rear', 'roofSide'), acrossCorner('glassEnd', 'Rear window, bottom corner', 'rear'), acrossCorner('tailTop', 'Trunk, rear corner', 'rear'),
  { id: 'cabinSide.line', name: 'Cabin side', kind: 'line', lights: ['cabinSide', "cabinSide'"], fields: [BOW('cabinSide')], at: { front: onCabin('front'), rear: onCabin('rear') }, move: (s, v, to) => { const [a, b] = cabinEnds(s, v), m = mid(a, b), n = normal(a, b); return { 'cabinSide.bow': (to[0] - m[0]) * n[0] + (to[1] - m[1]) * n[1] } } },
  { id: 'shoulder', name: 'Shoulder', kind: 'corner', lights: ['shoulder', "shoulder'"], at: ends((s) => [maxWide(s) - g(s, 'shoulder.in'), g(s, 'shoulder.y')]), move: (s, _, [z, y]) => ({ 'shoulder.in': maxWide(s) - z, 'shoulder.y': y }), fields: [{ key: 'shoulder.in', label: 'Outward / inward', min: 0, max: 55 }, Y('shoulder'), ROUND('shoulder')] },
  { id: 'edge', name: 'Body edge', kind: 'corner', lights: ['edge', "edge'"], at: ends((s) => [maxWide(s), g(s, 'edge.y')]), move: (s, _, [z, y]) => { const d = z - maxWide(s); return { 'edge.y': y, 'frontWheel.z': g(s, 'frontWheel.z') + d, 'rearWheel.z': g(s, 'rearWheel.z') + d, 'frontCorner.z': g(s, 'frontCorner.z') + d, 'rearCorner.z': g(s, 'rearCorner.z') + d } }, fields: [Y('edge'), ROUND('edge')] },
  { id: 'sill', name: 'Bottom edge', kind: 'sharp', lights: ['sill', "sill'"], at: ends((s) => [maxWide(s) - g(s, 'sill.in'), FLOOR]), move: (s, _, [z]) => ({ 'sill.in': maxWide(s) - z }), fields: [{ key: 'sill.in', label: 'Outward / inward', min: 0, max: 55 }] },
]
export const WINDOW_FIELDS: Field[] = [{ key: 'frontPillar.size', label: 'Front pillar', min: 3, max: 50 }, { key: 'rearPillar.size', label: 'Rear pillar', min: 3, max: 50 }]
