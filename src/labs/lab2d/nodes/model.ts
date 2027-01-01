// A test: the car as nodes, like a drawing program. A node is a corner, sharp or round. A line is straight or curved.
// In the side view every line is straight, and only the corners get round, so no line can make a wave.
export type XY = readonly [number, number]
export type Shape = Readonly<Record<string, number>>
export type ViewId = 'side' | 'front' | 'rear' | 'top'

/** The box every car fits in. x goes from its front to its back, y starts on the ground. The unit is the wheel: 100 px. */
export const BOX = { long: 800, high: 400 } as const
export const WHEEL = { r: 50, arch: 60 } as const
export const FLOOR = 35
/** Half of a wheel opening, on the floor. */
export const ARCH_FOOT = Math.sqrt(WHEEL.arch ** 2 - (WHEEL.r - FLOOR) ** 2)
/** The two car sizes. The size locks the wheels, and with them the motor, the trunk and every box. `from` and `to` are the ends of the longest car, `top` its tallest roof. `low` is how low each part of the line can go, over the areas, and `high` how high the hood and the trunk can go. `chin` is the top of the front chin, `trunk` the length of the trunk. `roof` is where the box of the middle roof node starts and ends. The cabin, from the windshield line to the rear wheel, is 2.5 wheels in the small car and 3.5 in the large one. The small car is 5.5 wheels long, and the large one 8. */
export const SIZES = { small: { front: 180, rear: 500, from: 84, to: 634, top: 220, chin: 65, roof: [330, 420], trunk: 109, high: { hood: 172, trunk: 182 }, low: { cowl: 147, roofStart: 197, roof: 197, roofEnd: 176, glassEnd: 152, trunk: 152, tailTop: 158 } }, large: { front: 120, rear: 600, from: 0, to: 800, top: 260, chin: 75, roof: [350, 425], trunk: 109, high: { hood: 177, trunk: 194 }, low: { cowl: 157, roofStart: 204, roof: 214, roofEnd: 194, glassEnd: 174, trunk: 169, tailTop: 166 } } } as const
export type Size = keyof typeof SIZES
export const sizeOf = (s: Shape): Size => (s['wheel.rear'] === SIZES.small.rear ? 'small' : 'large')
type Reach = readonly [number, number, number, number]
type Span = readonly [number, number]
/** Half widths, from the center line: how narrow and how wide each part can be. The small car is 2.5 to 3 wheels wide, and the large one 3 to 3.5. */
const WIDTHS: Record<Size, Record<'wide' | 'corner' | 'base' | 'roof' | 'end' | 'shoulder', Span>> = {
  small: { wide: [125, 150], corner: [105, 150], base: [90, 126], roof: [60, 126], end: [55, 132], shoulder: [140, 172] },
  large: { wide: [150, 175], corner: [120, 175], base: [100, 146], roof: [68, 146], end: [65, 154], shoulder: [150, 177] },
}
const PART: Record<string, 'wide' | 'corner' | 'base' | 'roof' | 'end'> = { frontWheel: 'wide', rearWheel: 'wide', frontCorner: 'corner', rearCorner: 'corner', cowl: 'base', glassEnd: 'base', roofStart: 'roof', roofEnd: 'roof', hoodFront: 'end', tailTop: 'end' }
const spanOf = (s: Shape, id: string): Span => WIDTHS[sizeOf(s)][PART[id]]
/** The narrowest and the widest car of this size, from the center line. */
export const widthsOf = (s: Shape): Span => WIDTHS[sizeOf(s)].wide
/** How far the other controls go in both sizes: curves, the shoulder, the bottom edge, and the height of the body edge. */
const LIMIT = { back: 35, cornerBack: 45, drop: 15, shoulderIn: 25, sillIn: 20, edge: [85, 125], side: [-15, 10], cabin: [-5, 15] } as const
function boxesOf({ front, rear, from, to, top, low, high, chin, roof, trunk }: (typeof SIZES)[Size]): Record<string, Reach> {
  const [a, b] = [front - 72, rear + trunk + 2]
  return {
    frontChin: [from, a, FLOOR, chin], frontBumper: [from, a, chin, 107], nose: [from, a, 107, 127], hoodFront: [from, a, 127, high.hood], hood: [a, 250, 147, high.hood], cowl: [200, 250, low.cowl, high.hood],
    roofStart: [250, roof[0], low.roofStart, top], roof: [roof[0], roof[1], low.roof, top], roofEnd: [roof[1], rear + 1, low.roofEnd, top], glassEnd: [rear, rear + 80, low.glassEnd, high.trunk], trunk: [rear + 80, b, low.trunk, high.trunk],
    tailTop: [b, to, low.tailTop, high.trunk], tailCut: [b, to, 130, low.tailTop], rearBumper: [b, to, 61, 130], rearChin: [b, to, FLOOR, 61],
  }
}
const BOXES = { small: boxesOf(SIZES.small), large: boxesOf(SIZES.large) }
/** The box of a node: x from, x to, y from, y to. It starts at the shortest car of that size and ends at the longest one. */
export const boxOf = (s: Shape, id: string): Reach => BOXES[sizeOf(s)][id]
/** How far each node can go in any size. */
export const REACH: Record<string, Reach> = Object.fromEntries(Object.entries(BOXES.small).map(([id, [a, b, c, d]]) => { const [e, f, g, h] = BOXES.large[id]; return [id, [Math.min(a, e), Math.max(b, f), Math.min(c, g), Math.max(d, h)]] }))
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

export const OUTLINE = ['frontChin', 'frontBumper', 'nose', 'hoodFront', 'hood', 'cowl', 'roofStart', 'roof', 'roofEnd', 'glassEnd', 'trunk', 'tailTop', 'tailCut', 'rearBumper', 'rearChin'] as const
const OUTLINE_LINES = ['chinLine', 'noseLow', 'noseHigh', 'hoodLow', 'hoodHigh', 'windshield', 'roofFront', 'roofRear', 'rearGlass', 'trunkFront', 'trunkRear', 'tail', 'rearHigh', 'rearLow'] as const
/** Lines across the car. Each one starts on the outline; its corner has a half width, and can sit back and lower. */
export const ACROSS = ['hoodFront', 'cowl', 'roofStart', 'roofEnd', 'glassEnd', 'tailTop'] as const
const back = (k: string) => (k === 'roofEnd' || k === 'glassEnd' || k === 'tailTop' ? -1 : 1)

/** The large car from the user's drawing. */
export const BOXY: Shape = {
  'wheel.front': SIZES.large.front, 'wheel.rear': SIZES.large.rear,
  'frontChin.x': 19, 'frontChin.y': 35, 'frontBumper.x': 19, 'frontBumper.y': 95.2, 'nose.x': 19, 'nose.y': 117, 'hoodFront.x': 35, 'hoodFront.y': 147, 'hood.x': 150, 'hood.y': 176, 'cowl.x': 250, 'cowl.y': 176, 'roofStart.x': 346, 'roofStart.y': 256,
  'roof.x': 422, 'roof.y': 260, 'roofEnd.x': 552, 'roofEnd.y': 238, 'glassEnd.x': 600, 'glassEnd.y': 179.5, 'trunk.x': 680, 'trunk.y': 176, 'tailTop.x': 719, 'tailTop.y': 176, 'tailCut.x': 719, 'tailCut.y': 135, 'rearBumper.x': 719, 'rearBumper.y': 95.2, 'rearChin.x': 719, 'rearChin.y': 35,
  'hoodFront.z': 131.8, 'cowl.z': 125, 'roofStart.z': 125, 'roofEnd.z': 125, 'glassEnd.z': 125, 'tailTop.z': 131.8,
  'frontCorner.z': 150, 'frontWheel.z': 150, 'rearWheel.z': 150, 'rearCorner.z': 150,
  'shoulder.y': 176, 'shoulder.in': 0, 'edge.y': 100.7, 'sill.in': 0, 'frontPillar.size': 8.8, 'rearPillar.size': 8.8,
}
/** The small car from the user's drawing. */
export const SMALL: Shape = {
  ...BOXY, 'wheel.front': SIZES.small.front, 'wheel.rear': SIZES.small.rear,
  'frontChin.x': 93.5, 'frontBumper.x': 93.5, 'nose.x': 93.5, 'hoodFront.x': 93.5, 'hoodFront.y': 132, 'hood.x': 179.7, 'hood.y': 152, 'cowl.y': 154, 'roofStart.x': 313.5, 'roofStart.y': 200, 'roof.x': 375, 'roof.y': 200, 'roofEnd.x': 452.6, 'roofEnd.y': 190,
  'glassEnd.x': 505.5, 'glassEnd.y': 156.5, 'trunk.x': 587, 'trunk.y': 154, 'tailTop.x': 626.3, 'tailTop.y': 176, 'tailCut.x': 626.3, 'rearBumper.x': 626.3, 'rearChin.x': 626.3, 'shoulder.y': 154,
  'hoodFront.z': 114.2, 'cowl.z': 108.3, 'roofStart.z': 108.3, 'roofEnd.z': 108.3, 'glassEnd.z': 108.3, 'tailTop.z': 114.2, 'frontCorner.z': 130, 'frontWheel.z': 130, 'rearWheel.z': 130, 'rearCorner.z': 130,
}
export const COUPE: Shape = {
  ...BOXY,
  'frontBumper.x': 19, 'frontBumper.y': 92, 'frontBumper.round': 9.5, 'nose.x': 32, 'nose.y': 113, 'nose.round': 3.5, 'hoodFront.x': 48, 'hoodFront.y': 127, 'hoodFront.round': 3.5, 'hood.x': 138, 'hood.y': 154, 'hood.round': 10, 'roofStart.x': 313.5, 'roofStart.y': 208, 'roofStart.round': 5.5, 'roof.x': 407.5, 'roof.y': 222, 'roof.round': 6, 'roofEnd.x': 506.5, 'roofEnd.y': 219, 'roofEnd.round': 10, 'glassEnd.x': 626, 'glassEnd.y': 177.2, 'glassEnd.round': 6,
  'trunk.x': 686, 'trunk.y': 171, 'trunk.round': 5,
  'frontChin.x': 29.9, 'frontChin.y': 35, 'cowl.x': 250, 'cowl.y': 163,
  'tailTop.x': 713, 'tailTop.y': 168.5, 'tailCut.x': 711, 'tailCut.y': 153.2, 'rearBumper.y': 122.5, 'rearBumper.round': 4, 'rearChin.x': 711, 'rearChin.y': 35,
  'hoodFront.z': 68.3, 'hoodFront.back': 10.9, 'hoodFront.drop': 10.9, 'cowl.z': 114.7, 'cowl.back': 17.5, 'cowl.drop': 2.2, 'roofStart.z': 79.4, 'roofStart.back': 9.8, 'roofStart.drop': 5.5, 'roofEnd.z': 77.2, 'roofEnd.back': 0, 'roofEnd.drop': 5.5,
  'glassEnd.z': 104.7, 'glassEnd.back': 30.6, 'glassEnd.drop': 6.6, 'tailTop.z': 86, 'tailTop.back': 9.8, 'tailTop.drop': 3.3,
  'frontCorner.z': 134.5, 'frontCorner.back': 37.2, 'frontCorner.round': 4, 'fender.bow': 1.1, 'frontWheel.z': 150, 'frontWheel.round': 2, 'doors.bow': -12, 'rearWheel.z': 150, 'rearWheel.round': 2, 'rearCorner.z': 138.9, 'rearCorner.back': 27.3, 'rearCorner.round': 4,
  'shoulder.y': 153.2, 'shoulder.in': 12, 'shoulder.round': 5, 'edge.y': 100.7, 'edge.round': 3, 'sill.in': 6.6, 'frontPillar.size': 7.7, 'rearPillar.size': 17.5,
}

const g = (s: Shape, k: string) => s[k] ?? 0

/** The hood never goes down to the windshield: the front pushes these up, and they stay up when it comes down again. No other node moves its neighbors. */
export const PUSHED = ['hood.y', 'cowl.y'] as const
/** Keeps every node in its box. `held` is the node in the hand: it stops before its neighbor. */
export function tidy(to: Shape, held?: string): Shape {
  const s: Record<string, number> = { ...to }, fix = (k: string, a: number, b: number) => { s[k] = Math.round(clamp(s[k] ?? 0, a, Math.max(a, b)) * 10) / 10 }
  const x = (id: string, a = 0, b: number = BOX.long) => { const r = boxOf(s, id); fix(`${id}.x`, Math.max(r[0], a), Math.min(r[1], b)) }, y = (id: string, a = 0, b: number = BOX.high) => { const r = boxOf(s, id); fix(`${id}.y`, Math.max(r[2], a), Math.min(r[3], b)) }
  for (const id of OUTLINE) { x(id); y(id) }
  x('hood', 0, s['cowl.x'] - 10); y('hood', s['hoodFront.y']); y('cowl', s['hood.y'])
  // The rear window: it ends behind and under the roof end, and before the trunk.
  if (held === 'glassEnd') { x('glassEnd', s['roofEnd.x'], s['trunk.x'] - 5); y('glassEnd', 0, s['roofEnd.y'] - 16) }
  x('roofEnd', 0, s['glassEnd.x']); y('roofEnd', s['glassEnd.y'] + 16); x('trunk', s['glassEnd.x'] + 5)
  // The widths. The body edge is the widest point, the cabin stands inside the shoulders, and the roof is never wider than the base of the windows. The node in the hand stops before the others.
  const z = (id: string, a = 0, b: number = BOX.long) => { const r = spanOf(s, id); fix(`${id}.z`, Math.max(r[0], a), Math.min(r[1], b)) }
  fix('shoulder.in', 0, LIMIT.shoulderIn); fix('sill.in', 0, LIMIT.sillIn)
  const inner = Math.max(s['cowl.z'], s['glassEnd.z']), least = Math.max(s['frontCorner.z'], s['rearCorner.z'], inner + s['shoulder.in'])
  z('frontWheel'); z('rearWheel')
  if (held === 'frontWheel' && s['rearWheel.z'] < least) z('frontWheel', least)
  if (held === 'rearWheel' && s['frontWheel.z'] < least) z('rearWheel', least)
  const wide = Math.max(s['frontWheel.z'], s['rearWheel.z'])
  z('frontCorner', 0, wide); z('rearCorner', 0, wide)
  if (held === 'shoulder') fix('shoulder.in', 0, Math.min(LIMIT.shoulderIn, wide - inner))
  for (const [base, roof] of [['cowl', 'roofStart'], ['glassEnd', 'roofEnd']]) { z(base, held === base ? s[`${roof}.z`] : 0, wide - s['shoulder.in']); z(roof, 0, s[`${base}.z`]) }
  z('hoodFront', 0, wide); z('tailTop', 0, wide)
  for (const k of ACROSS) { fix(`${k}.back`, 0, LIMIT.back); fix(`${k}.drop`, 0, LIMIT.drop) }
  for (const k of ['frontCorner', 'rearCorner']) fix(`${k}.back`, 0, LIMIT.cornerBack)
  const [low, high] = WIDTHS[sizeOf(s)].shoulder, under = Math.min(high, s['cowl.y'] - s['cowl.drop'], s['glassEnd.y'] - s['glassEnd.drop'])
  fix('shoulder.y', Math.min(low, under), under); fix('edge.y', LIMIT.edge[0], LIMIT.edge[1])
  for (const k of Object.keys(s)) { if (k.endsWith('.round')) fix(k, 0, 10); if (k.endsWith('.size')) fix(k, 3, 50); if (k.endsWith('.bow')) { const [a, b] = k === 'cabinSide.bow' ? LIMIT.cabin : LIMIT.side; fix(k, a, b) } }
  return s
}

/** Where the car starts and where it ends. */
export const endsOf = (s: Shape): XY => { const x = OUTLINE.map((id) => s[`${id}.x`]); return [Math.min(...x), Math.max(...x)] }
/** How tall this car can be. */
export const topOf = (s: Shape) => Math.min(SIZES[sizeOf(s)].top, TALLEST * (endsOf(s)[1] - endsOf(s)[0]))
/** The bottom of the car, from the rear chin to the front one. It bends where the motor and the trunk end, so each chin moves alone and they stay still. */
export const floorOf = (s: Shape): XY[] => [p(s, 'rearChin'), [g(s, 'wheel.rear') + SIZES[sizeOf(s)].trunk - 8, FLOOR], [g(s, 'wheel.front') - 72, FLOOR], p(s, 'frontChin')]

/** The same car in the other size: each node keeps its place inside its box. */
export function resize(s: Shape, size: Size): Shape {
  if (sizeOf(s) === size) return s
  const { front, rear } = SIZES[size], to: Record<string, number> = { ...s, 'wheel.front': front, 'wheel.rear': rear }
  for (const id of OUTLINE) { const [a, b] = boxOf(s, id), [c, d] = boxOf(to, id); to[`${id}.x`] = lerp(c, d, (s[`${id}.x`] - a) / (b - a)) }
  const k = WIDTHS[size].wide[0] / widthsOf(s)[0]
  // The widths and the curves grow with the car.
  for (const q of Object.keys(s)) if (/\.(z|back|drop|in|bow)$/.test(q)) to[q] = s[q] * k
  for (const id of ['roofStart', 'roof', 'roofEnd']) to[`${id}.y`] = Math.min(to[`${id}.y`], Math.floor(topOf(to) * 10) / 10)
  return tidy(to)
}
/** The limits of a slider in this car. */
export const limitsOf = (s: Shape, f: Field): Field => {
  const [id, way] = f.key.split('.'), r = BOXES.large[id] && boxOf(s, id), to = (v: Span): Field => ({ ...f, min: Math.round(v[0]), max: Math.round(v[1]) })
  if (way === 'z') return to(spanOf(s, id))
  if (f.key === 'shoulder.y') return to(WIDTHS[sizeOf(s)].shoulder)
  return r && way === 'x' ? to([r[0], r[1]]) : r && way === 'y' ? to([r[2], r[3]]) : f
}

export interface Drawn { outline: Path; lines: { d: XY[]; id?: string; thin?: boolean }[]; glass: XY[][]; extra: Path[] }

const p = (s: Shape, k: string): XY => [g(s, `${k}.x`), g(s, `${k}.y`)]
/** The corner of a line across the car, in 3D. */
export const cornerOf = (s: Shape, k: string) => ({ x: g(s, `${k}.x`) + back(k) * g(s, `${k}.back`), y: g(s, `${k}.y`) - g(s, `${k}.drop`), z: g(s, `${k}.z`) })
export const maxWide = (s: Shape) => Math.max(g(s, 'frontWheel.z'), g(s, 'rearWheel.z'))

export const outlineOf = (s: Shape) => join(OUTLINE.map((id) => ({ id, at: p(s, id), round: g(s, `${id}.round`) })), OUTLINE_LINES.map((id) => ({ id })))
function sideView(s: Shape): Drawn {
  const outline = outlineOf(s)
  // The cabin side: the four corners of the greenhouse. The window sits inside it, one pillar away from each edge.
  const c = ['cowl', 'roofStart', 'roof', 'roofEnd', 'glassEnd'].map((k) => { const q = cornerOf(s, k); return [q.x, q.y] as XY })
  c[2] = [clamp(c[2][0], c[1][0] + 5, c[3][0] - 5), c[2][1] - (g(s, 'roofStart.drop') + g(s, 'roofEnd.drop')) / 2]
  const round = ['', 'roofStart', 'roof', 'roofEnd', ''].map((k) => (k ? g(s, `${k}.round`) : 0))
  const cabin = join(c.map((at, i) => ({ at, round: round[i] })), [])
  const inset = [g(s, 'frontPillar.size'), 7, 7, g(s, 'rearPillar.size'), 3]
  const moved = c.map((a, i) => { const b = c[(i + 1) % 5], [nx, ny] = normal(a, b), o = -inset[i]; return [[a[0] + nx * o, a[1] + ny * o], [b[0] + nx * o, b[1] + ny * o]] as [XY, XY] })
  const meet = ([a, b]: [XY, XY], [d, e]: [XY, XY]): XY => {
    const r = [b[0] - a[0], b[1] - a[1]], q = [e[0] - d[0], e[1] - d[1]], k = r[0] * q[1] - r[1] * q[0]
    if (Math.abs(k) < 1e-6) return b
    const t = ((d[0] - a[0]) * q[1] - (d[1] - a[1]) * q[0]) / k; return [a[0] + r[0] * t, a[1] + r[1] * t]
  }
  const w = c.map((_, i) => meet(moved[(i + 4) % 5], moved[i]))
  const fits = w[4][0] - w[0][0] > 30 && w[2][0] > w[1][0] && w[3][0] > w[2][0] && w[1][1] - w[0][1] > 6 && w[3][1] - w[4][1] > 6
  const window = join(w.map((at, i) => ({ at, round: round[i] })), [], true)
  const belt = (x: number) => lerp(c[0][1], c[4][1], clamp((x - c[0][0]) / (c[4][0] - c[0][0]), 0, 1))
  const door = [Math.max(g(s, 'wheel.front') + 72, c[0][0] + 12), Math.min(g(s, 'wheel.rear') - 72, c[4][0] - 22)]
  const top = (x: number) => { let y = 0; for (let i = 1; i < window.line.length; i++) { const [a, b] = [window.line[i - 1], window.line[i]]; if ((a[0] - x) * (b[0] - x) <= 0 && a[0] !== b[0]) y = Math.max(y, lerp(a[1], b[1], (x - a[0]) / (b[0] - a[0]))) } return y }
  const pillar = clamp(door[1] - 14, w[1][0], w[3][0])
  return {
    outline, extra: [], glass: fits ? [window.line] : [],
    lines: [
      { d: cabin.line, thin: true }, { d: [c[0], c[4]], thin: true },
      ...(door[1] - door[0] > 60 ? [{ d: [[door[0], belt(door[0])], [door[0], FLOOR + 13], [door[1], FLOOR + 13], [door[1], belt(door[1])]] as XY[] }] : []),
      ...(fits && pillar > w[0][0] ? [{ d: [[pillar, top(pillar)], [door[1], belt(door[1]) + 3]] as XY[] }] : []),
    ],
  }
}

/** A line across the car, seen from above or from the front: one arc, from side to side. */
const acrossTop = (s: Shape, k: string, half = g(s, `${k}.z`)): XY[] => { const c = cornerOf(s, k), b = g(s, `${k}.back`); return arc([c.x, -half], [c.x, half], back(k) * b) }
const acrossFront = (s: Shape, k: string, half = g(s, `${k}.z`)): XY[] => { const c = cornerOf(s, k); return arc([-half, c.y], [half, c.y], g(s, `${k}.drop`)) }

export const topOutline = (s: Shape) => {
  const [f, r] = endsOf(s), bf = g(s, 'frontCorner.back'), br = g(s, 'rearCorner.back')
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
  const roofTop = Math.max(...outlineOf(s).line.map((q) => q[1]), t.y), shoulder = W - g(s, 'shoulder.in')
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
/** The car from the front, without the details. */
export const frontOutline = (s: Shape) => endView(s, false).outline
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
const Y = (k: string): Field => ({ key: `${k}.y`, label: 'Down / up', min: REACH[k]?.[2] ?? LIMIT.edge[0], max: REACH[k]?.[3] ?? LIMIT.edge[1] })
const Z = (k: string): Field => ({ key: `${k}.z`, label: 'Narrow / wide', min: WIDTHS.small[PART[k]][0], max: WIDTHS.large[PART[k]][1] })
const ROUND = (k: string): Field => ({ key: `${k}.round`, label: 'Sharp / round', min: 0, max: 10, step: 0.5, unit: '' })
const BOW = (k: string): Field => ({ key: `${k}.bow`, label: 'Inward / straight / outward', min: (k === 'cabinSide' ? LIMIT.cabin : LIMIT.side)[0], max: (k === 'cabinSide' ? LIMIT.cabin : LIMIT.side)[1] })

const outlineNode = (id: (typeof OUTLINE)[number], name: string, round: boolean): Handle => {
  const i = OUTLINE.indexOf(id)
  return { id, name, kind: round ? 'corner' : 'sharp', at: { side: (s) => p(s, id) }, move: (_, __, [x, y]) => ({ [`${id}.x`]: x, [`${id}.y`]: y }), fields: [X(id), Y(id), ...(round ? [ROUND(id)] : [])], lights: [OUTLINE_LINES[i - 1], OUTLINE_LINES[i], id].filter(Boolean) as string[] }
}
const acrossCorner = (k: (typeof ACROSS)[number], name: string, end: 'front' | 'rear', round?: string): Handle => ({
  id: `${k}.corner`, name, kind: round ? 'corner' : 'sharp', lights: [`${k}.across`, `${k}.corner`],
  at: { top: (s) => { const c = cornerOf(s, k); return [c.x, c.z] }, [end]: (s: Shape) => { const c = cornerOf(s, k); return [c.z, c.y] } },
  move: (s, v, [a, b]) => (v === 'top' ? { [`${k}.back`]: back(k) * (a - g(s, `${k}.x`)), [`${k}.z`]: b } : { [`${k}.z`]: a, [`${k}.drop`]: g(s, `${k}.y`) - b }),
  fields: [Z(k), { key: `${k}.back`, label: 'Curve from above', min: 0, max: LIMIT.back }, { key: `${k}.drop`, label: 'Curve from the front', min: 0, max: LIMIT.drop }, ...(round ? [ROUND(round)] : [])],
})
const planNode = (k: string, name: string, x: (s: Shape) => number, way: 0 | 1 | -1): Handle => ({
  id: k, name, kind: 'corner', lights: [k, ...(k === 'frontCorner' ? ['fender', 'frontCorner.across'] : k === 'frontWheel' ? ['fender', 'doors'] : k === 'rearWheel' ? ['doors', 'quarter'] : ['quarter', 'rearCorner.across'])],
  at: { top: (s) => [x(s) + way * g(s, `${k}.back`), g(s, `${k}.z`)] },
  move: (s, _, [a, z]) => ({ [`${k}.z`]: z, ...(way ? { [`${k}.back`]: way * (a - x(s)) } : {}) }),
  fields: [Z(k), ...(way ? [{ key: `${k}.back`, label: 'Curve from above', min: 0, max: LIMIT.cornerBack }] : []), ROUND(k)],
})
const planLine = (id: string, name: string, from: string, to: string): Handle => {
  const ends = (s: Shape): [XY, XY] => [HANDLES.find((h) => h.id === from)!.at.top!(s), HANDLES.find((h) => h.id === to)!.at.top!(s)]
  return {
    id: `${id}.line`, name, kind: 'line', lights: [id, `${id}'`], fields: [BOW(id)],
    at: { top: (s) => { const [a, b] = ends(s), m = mid(a, b), n = normal(a, b), w = g(s, `${id}.bow`); return [m[0] + n[0] * w, m[1] + n[1] * w] } },
    move: (s, _, to2) => { const [a, b] = ends(s), m = mid(a, b), n = normal(a, b); return { [`${id}.bow`]: (to2[0] - m[0]) * n[0] + (to2[1] - m[1]) * n[1] } },
  }
}
/** A wider car: every width grows in proportion. Past the limit only the wheels ask for more, so the page can say why it stops. */
const widen = (s: Shape, z: number): Record<string, number> => {
  const [a, b] = widthsOf(s), k = clamp(z, a, b) / maxWide(s), over = z - clamp(z, a, b)
  return Object.fromEntries(Object.entries(PART).map(([id, part]) => [`${id}.z`, g(s, `${id}.z`) * k + (part === 'wide' ? over : 0)]))
}
const ends = (at: (s: Shape) => XY) => ({ front: at, rear: at })
const cabinEnds = (s: Shape, v: ViewId): [XY, XY] => { const [b, t] = v === 'rear' ? ['glassEnd', 'roofEnd'] : ['cowl', 'roofStart'], [c, d] = [cornerOf(s, b), cornerOf(s, t)]; return [[d.z, d.y], [c.z, c.y]] }
const onCabin = (v: ViewId) => (s: Shape): XY => { const [a, b] = cabinEnds(s, v), m = mid(a, b), n = normal(a, b), w = g(s, 'cabinSide.bow'); return [m[0] + n[0] * w, m[1] + n[1] * w] }

export const HANDLES: Handle[] = [
  outlineNode('frontChin', 'Front chin', false), outlineNode('frontBumper', 'Front bumper', true), outlineNode('nose', 'Nose', true), outlineNode('hoodFront', 'Hood front', true), outlineNode('hood', 'Hood', true), outlineNode('cowl', 'Windshield base', false),
  outlineNode('roofStart', 'Roof start', true), outlineNode('roof', 'Roof', true), outlineNode('roofEnd', 'Roof end', true), outlineNode('glassEnd', 'Rear window end', true), outlineNode('trunk', 'Trunk', true), outlineNode('tailTop', 'Tail top', true), outlineNode('tailCut', 'Tail cut', false), outlineNode('rearBumper', 'Rear bumper', true), outlineNode('rearChin', 'Rear chin', false),
  planNode('frontCorner', 'Body, front corner', (s) => endsOf(s)[0], 1), planNode('frontWheel', 'Body, front wheel', (s) => g(s, 'wheel.front'), 0), planNode('rearWheel', 'Body, rear wheel', (s) => g(s, 'wheel.rear'), 0), planNode('rearCorner', 'Body, rear corner', (s) => endsOf(s)[1], -1),
  planLine('fender', 'Front fender', 'frontCorner', 'frontWheel'), planLine('doors', 'Doors', 'frontWheel', 'rearWheel'), planLine('quarter', 'Rear fender', 'rearWheel', 'rearCorner'),
  acrossCorner('hoodFront', 'Hood, front corner', 'front'), acrossCorner('cowl', 'Windshield, bottom corner', 'front'), acrossCorner('roofStart', 'Windshield, top corner', 'front', 'roofSide'),
  acrossCorner('roofEnd', 'Rear window, top corner', 'rear', 'roofSide'), acrossCorner('glassEnd', 'Rear window, bottom corner', 'rear'), acrossCorner('tailTop', 'Trunk, rear corner', 'rear'),
  { id: 'cabinSide.line', name: 'Cabin side', kind: 'line', lights: ['cabinSide', "cabinSide'"], fields: [BOW('cabinSide')], at: { front: onCabin('front'), rear: onCabin('rear') }, move: (s, v, to) => { const [a, b] = cabinEnds(s, v), m = mid(a, b), n = normal(a, b); return { 'cabinSide.bow': (to[0] - m[0]) * n[0] + (to[1] - m[1]) * n[1] } } },
  { id: 'shoulder', name: 'Shoulder', kind: 'corner', lights: ['shoulder', "shoulder'"], at: ends((s) => [maxWide(s) - g(s, 'shoulder.in'), g(s, 'shoulder.y')]), move: (s, _, [z, y]) => ({ 'shoulder.in': maxWide(s) - z, 'shoulder.y': y }), fields: [{ key: 'shoulder.in', label: 'Outward / inward', min: 0, max: LIMIT.shoulderIn }, { ...Y('shoulder'), min: WIDTHS.small.shoulder[0], max: WIDTHS.large.shoulder[1] }, ROUND('shoulder')] },
  { id: 'edge', name: 'Body edge', kind: 'corner', lights: ['edge', "edge'"], at: ends((s) => [maxWide(s), g(s, 'edge.y')]), move: (s, _, [z, y]) => ({ 'edge.y': y, ...widen(s, z) }), fields: [Y('edge'), ROUND('edge')] },
  { id: 'sill', name: 'Bottom edge', kind: 'sharp', lights: ['sill', "sill'"], at: ends((s) => [maxWide(s) - g(s, 'sill.in'), FLOOR]), move: (s, _, [z]) => ({ 'sill.in': maxWide(s) - z }), fields: [{ key: 'sill.in', label: 'Outward / inward', min: 0, max: LIMIT.sillIn }] },
]
export const WINDOW_FIELDS: Field[] = [{ key: 'frontPillar.size', label: 'Front pillar', min: 3, max: 50 }, { key: 'rearPillar.size', label: 'Rear pillar', min: 3, max: 50 }]

const rect = (x0: number, y0: number, x1: number, y1: number): XY[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]
/** Where a node can go in the top, front and rear views. The side view has its own boxes. */
export function roomOf(s: Shape, h: Handle, v: ViewId): XY[] | null {
  if (v === 'side' || !h.at[v]) return null
  const id = h.id.split('.')[0], wide = maxWide(s), [end, start] = [endsOf(s)[1], endsOf(s)[0]]
  if (h.kind === 'line') {
    // Across the line, from its most inward curve to its most outward one.
    const at = h.at[v]!({ ...s, [`${id}.bow`]: 0 }), out = h.at[v]!({ ...s, [`${id}.bow`]: 1 }), n = [out[0] - at[0], out[1] - at[1]], [a, b] = id === 'cabinSide' ? LIMIT.cabin : LIMIT.side
    return ([[a, -7], [b, -7], [b, 7], [a, 7]] as const).map(([d, t]) => [at[0] + n[0] * d - n[1] * t, at[1] + n[1] * d + n[0] * t] as const)
  }
  if (id === 'shoulder') { const [a, b] = WIDTHS[sizeOf(s)].shoulder; return rect(wide - LIMIT.shoulderIn, a, wide, b) }
  if (id === 'edge') { const [a, b] = widthsOf(s); return rect(a, LIMIT.edge[0], b, LIMIT.edge[1]) }
  if (id === 'sill') return rect(wide - LIMIT.sillIn, FLOOR - 4, wide, FLOOR + 4)
  const [a, b] = spanOf(s, id)
  if (v !== 'top') return rect(a, g(s, `${id}.y`) - LIMIT.drop, b, g(s, `${id}.y`))
  if (PART[id] === 'wide') { const x = g(s, `wheel.${id === 'frontWheel' ? 'front' : 'rear'}`); return rect(x - 7, a, x + 7, b) }
  if (PART[id] === 'corner') return id === 'frontCorner' ? rect(start, a, start + LIMIT.cornerBack, b) : rect(end - LIMIT.cornerBack, a, end, b)
  const x = g(s, `${id}.x`); return rect(x, a, x + back(id) * LIMIT.back, b)
}
