// A test: the car as nodes, like a drawing program. A node is one point of the car, the same one in every view.
// Every line between the nodes is straight, and every corner is sharp for now.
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
const PART: Record<string, 'wide' | 'corner' | 'base' | 'roof' | 'end'> = { frontWheel: 'wide', rearWheel: 'wide', frontBumper: 'corner', rearBumper: 'corner', cowl: 'base', glassEnd: 'base', roofStart: 'roof', roofEnd: 'roof', hoodFront: 'end', tailTop: 'end' }
const spanOf = (s: Shape, id: string): Span => WIDTHS[sizeOf(s)][PART[id]]
/** The narrowest and the widest car of this size, from the center line. */
export const widthsOf = (s: Shape): Span => WIDTHS[sizeOf(s)].wide
/** How far the other controls go in both sizes: the shoulder, the bottom edge, and the height of the body edge. */
const LIMIT = { shoulderIn: 25, sillIn: 20, edge: [85, 125] } as const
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

const dist = (a: XY, b: XY) => Math.hypot(a[0] - b[0], a[1] - b[1])
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
/** To the left of the way from a to b: outward, because every path goes clockwise. */
export const normal = (a: XY, b: XY): XY => { const d = dist(a, b) || 1; return [-(b[1] - a[1]) / d, (b[0] - a[0]) / d] }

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
export interface Side { id?: string }
export interface Path { line: XY[]; corners: Record<string, XY[]>; sides: Record<string, XY[]> }

/** Joins corners with straight lines, then rounds each corner that asks for it. `sides[i]` leaves corner i. */
export function join(nodes: readonly Corner[], sides: readonly Side[], closed = false): Path {
  const n = nodes.length, count = closed ? n : n - 1
  const lines = Array.from({ length: count }, (_, i) => [nodes[i].at, nodes[(i + 1) % n].at]), len = lines.map(lengthOf)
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
/** Lines across the car. Each one starts on the outline; its corner has a half width. */
export const ACROSS = ['hoodFront', 'cowl', 'roofStart', 'roofEnd', 'glassEnd', 'tailTop'] as const

/** The large car from the user's drawing. */
export const BOXY: Shape = {
  'wheel.front': SIZES.large.front, 'wheel.rear': SIZES.large.rear,
  'frontChin.x': 19, 'frontChin.y': 35, 'frontBumper.x': 19, 'frontBumper.y': 95.2, 'nose.x': 19, 'nose.y': 117, 'hoodFront.x': 35, 'hoodFront.y': 147, 'hood.x': 150, 'hood.y': 176, 'cowl.x': 250, 'cowl.y': 176, 'roofStart.x': 346, 'roofStart.y': 256,
  'roof.x': 422, 'roof.y': 260, 'roofEnd.x': 552, 'roofEnd.y': 238, 'glassEnd.x': 600, 'glassEnd.y': 179.5, 'trunk.x': 680, 'trunk.y': 176, 'tailTop.x': 719, 'tailTop.y': 176, 'tailCut.x': 719, 'tailCut.y': 135, 'rearBumper.x': 719, 'rearBumper.y': 95.2, 'rearChin.x': 719, 'rearChin.y': 35,
  'hoodFront.z': 131.8, 'cowl.z': 125, 'roofStart.z': 125, 'roofEnd.z': 125, 'glassEnd.z': 125, 'tailTop.z': 131.8,
  'frontBumper.z': 150, 'frontWheel.z': 150, 'rearWheel.z': 150, 'rearBumper.z': 150,
  'shoulder.y': 176, 'shoulder.in': 0, 'edge.y': 100.7, 'sill.in': 0, 'frontPillar.size': 8.8, 'rearPillar.size': 8.8,
}
/** The small car from the user's drawing. */
export const SMALL: Shape = {
  ...BOXY, 'wheel.front': SIZES.small.front, 'wheel.rear': SIZES.small.rear,
  'frontChin.x': 93.5, 'frontBumper.x': 93.5, 'nose.x': 93.5, 'hoodFront.x': 93.5, 'hoodFront.y': 132, 'hood.x': 179.7, 'hood.y': 152, 'cowl.y': 154, 'roofStart.x': 313.5, 'roofStart.y': 200, 'roof.x': 375, 'roof.y': 200, 'roofEnd.x': 452.6, 'roofEnd.y': 190,
  'glassEnd.x': 505.5, 'glassEnd.y': 156.5, 'trunk.x': 587, 'trunk.y': 154, 'tailTop.x': 626.3, 'tailTop.y': 176, 'tailCut.x': 626.3, 'rearBumper.x': 626.3, 'rearChin.x': 626.3, 'shoulder.y': 154,
  'hoodFront.z': 114.2, 'cowl.z': 108.3, 'roofStart.z': 108.3, 'roofEnd.z': 108.3, 'glassEnd.z': 108.3, 'tailTop.z': 114.2, 'frontBumper.z': 130, 'frontWheel.z': 130, 'rearWheel.z': 130, 'rearBumper.z': 130,
}
export const COUPE: Shape = {
  ...BOXY,
  'frontBumper.x': 19, 'frontBumper.y': 92, 'nose.x': 32, 'nose.y': 113, 'hoodFront.x': 48, 'hoodFront.y': 127, 'hood.x': 138, 'hood.y': 154, 'roofStart.x': 313.5, 'roofStart.y': 208, 'roof.x': 407.5, 'roof.y': 222, 'roofEnd.x': 506.5, 'roofEnd.y': 219, 'glassEnd.x': 626, 'glassEnd.y': 177.2,
  'trunk.x': 686, 'trunk.y': 171,
  'frontChin.x': 29.9, 'frontChin.y': 35, 'cowl.x': 250, 'cowl.y': 163,
  'tailTop.x': 713, 'tailTop.y': 168.5, 'tailCut.x': 711, 'tailCut.y': 153.2, 'rearBumper.y': 122.5, 'rearChin.x': 711, 'rearChin.y': 35,
  'hoodFront.z': 68.3, 'cowl.z': 114.7, 'roofStart.z': 79.4, 'roofEnd.z': 77.2,
  'glassEnd.z': 104.7, 'tailTop.z': 86,
  'frontBumper.z': 134.5, 'frontWheel.z': 150, 'rearWheel.z': 150, 'rearBumper.z': 138.9,
  'shoulder.y': 153.2, 'shoulder.in': 12, 'edge.y': 100.7, 'sill.in': 6.6, 'frontPillar.size': 7.7, 'rearPillar.size': 17.5,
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
  const inner = Math.max(s['cowl.z'], s['glassEnd.z']), least = Math.max(s['frontBumper.z'], s['rearBumper.z'], inner + s['shoulder.in'])
  z('frontWheel'); z('rearWheel')
  if (held === 'frontWheel' && s['rearWheel.z'] < least) z('frontWheel', least)
  if (held === 'rearWheel' && s['frontWheel.z'] < least) z('rearWheel', least)
  const wide = Math.max(s['frontWheel.z'], s['rearWheel.z'])
  z('frontBumper', 0, wide); z('rearBumper', 0, wide)
  if (held === 'shoulder') fix('shoulder.in', 0, Math.min(LIMIT.shoulderIn, wide - inner))
  for (const [base, roof] of [['cowl', 'roofStart'], ['glassEnd', 'roofEnd']]) { z(base, held === base ? s[`${roof}.z`] : 0, wide - s['shoulder.in']); z(roof, 0, s[`${base}.z`]) }
  z('hoodFront', 0, wide); z('tailTop', 0, wide)
  const [low, high] = WIDTHS[sizeOf(s)].shoulder, under = Math.min(high, s['cowl.y'], s['glassEnd.y'])
  fix('shoulder.y', Math.min(low, under), under); fix('edge.y', LIMIT.edge[0], LIMIT.edge[1])
  for (const k of Object.keys(s)) if (k.endsWith('.size')) fix(k, 3, 50)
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
  // The widths grow with the car.
  for (const q of Object.keys(s)) if (/\.(z|in)$/.test(q)) to[q] = s[q] * k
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
export const maxWide = (s: Shape) => Math.max(g(s, 'frontWheel.z'), g(s, 'rearWheel.z'))

export const outlineOf = (s: Shape) => join(OUTLINE.map((id) => ({ id, at: p(s, id) })), OUTLINE_LINES.map((id) => ({ id })))
function sideView(s: Shape): Drawn {
  const outline = outlineOf(s)
  // The cabin side: the four corners of the greenhouse. The window sits inside it, one pillar away from each edge.
  const c = ['cowl', 'roofStart', 'roof', 'roofEnd', 'glassEnd'].map((k) => p(s, k))
  const inset = [g(s, 'frontPillar.size'), 7, 7, g(s, 'rearPillar.size'), 3]
  const moved = c.map((a, i) => { const b = c[(i + 1) % 5], [nx, ny] = normal(a, b), o = -inset[i]; return [[a[0] + nx * o, a[1] + ny * o], [b[0] + nx * o, b[1] + ny * o]] as [XY, XY] })
  const meet = ([a, b]: [XY, XY], [d, e]: [XY, XY]): XY => {
    const r = [b[0] - a[0], b[1] - a[1]], q = [e[0] - d[0], e[1] - d[1]], k = r[0] * q[1] - r[1] * q[0]
    if (Math.abs(k) < 1e-6) return b
    const t = ((d[0] - a[0]) * q[1] - (d[1] - a[1]) * q[0]) / k; return [a[0] + r[0] * t, a[1] + r[1] * t]
  }
  const w = c.map((_, i) => meet(moved[(i + 4) % 5], moved[i]))
  const fits = w[4][0] - w[0][0] > 30 && w[2][0] > w[1][0] && w[3][0] > w[2][0] && w[1][1] - w[0][1] > 6 && w[3][1] - w[4][1] > 6
  const window = join(w.map((at) => ({ at })), [], true)
  const belt = (x: number) => lerp(c[0][1], c[4][1], clamp((x - c[0][0]) / (c[4][0] - c[0][0]), 0, 1))
  const door = [Math.max(g(s, 'wheel.front') + 72, c[0][0] + 12), Math.min(g(s, 'wheel.rear') - 72, c[4][0] - 22)]
  const top = (x: number) => { let y = 0; for (let i = 1; i < window.line.length; i++) { const [a, b] = [window.line[i - 1], window.line[i]]; if ((a[0] - x) * (b[0] - x) <= 0 && a[0] !== b[0]) y = Math.max(y, lerp(a[1], b[1], (x - a[0]) / (b[0] - a[0]))) } return y }
  const pillar = clamp(door[1] - 14, w[1][0], w[3][0])
  return {
    outline, extra: [], glass: fits ? [window.line] : [],
    lines: [
      { d: [c[0], c[4]], thin: true },
      ...(door[1] - door[0] > 60 ? [{ d: [[door[0], belt(door[0])], [door[0], FLOOR + 13], [door[1], FLOOR + 13], [door[1], belt(door[1])]] as XY[] }] : []),
      ...(fits && pillar > w[0][0] ? [{ d: [[pillar, top(pillar)], [door[1], belt(door[1]) + 3]] as XY[] }] : []),
    ],
  }
}

const plan = (s: Shape, k: string): XY => [g(s, `${k}.x`), g(s, `${k}.z`)]
/** A line across the car, from side to side, seen from above. */
const acrossTop = (s: Shape, k: string, half = g(s, `${k}.z`)): XY[] => [[g(s, `${k}.x`), -half], [g(s, `${k}.x`), half]]
const both = (a: XY, b: XY) => [1, -1].map((m) => ({ d: [[a[0], a[1] * m], [b[0], b[1] * m]] as XY[] }))

/** The body from above. A chin or a nose in front of its bumper is as wide as the bumper, so the bumper node is always on the line. */
export const topOutline = (s: Shape) => {
  const [f, r] = endsOf(s), [a, b] = [plan(s, 'frontBumper'), plan(s, 'rearBumper')]
  const half: { id: string; at: XY; side: string }[] = [
    ...(a[0] - f > 0.05 ? [{ id: 'front', at: [f, a[1]] as XY, side: 'front.side' }] : []), { id: 'frontBumper', at: a, side: 'fender' },
    { id: 'frontWheel', at: [g(s, 'wheel.front'), g(s, 'frontWheel.z')], side: 'doors' }, { id: 'rearWheel', at: [g(s, 'wheel.rear'), g(s, 'rearWheel.z')], side: 'quarter' },
    { id: 'rearBumper', at: b, side: 'rear.side' }, ...(r - b[0] > 0.05 ? [{ id: 'rear', at: [r, b[1]] as XY, side: '' }] : [])]
  const sides = half.slice(0, -1).map((q) => q.side)
  return join([...half, ...[...half].reverse().map(({ id, at }) => ({ id: `${id}'`, at: [at[0], -at[1]] as XY }))], [...sides, 'rearBumper.across', ...[...sides].reverse().map((q) => `${q}'`), 'frontBumper.across'].map((id) => ({ id })), true)
}
function topView(s: Shape): Drawn {
  const z = (k: string) => g(s, `${k}.z`)
  // Glass from above: windshield, rear window and the two side windows, one pillar away from the cabin side.
  const [fp, rp] = [g(s, 'frontPillar.size'), g(s, 'rearPillar.size')]
  const pane = (a: string, b: string, t: number) => { const [p1, p2] = [acrossTop(s, a, z(a) - t), acrossTop(s, b, z(b) - t)]; return [...p1, ...p2.reverse(), p1[0]] }
  const slide = (k: string, l: string, d: number): XY => { const [a, b] = [plan(s, k), plan(s, l)], t = clamp(d / (dist(a, b) || 1), 0, 0.45); return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)] }
  const pane2 = [slide('cowl', 'glassEnd', fp), slide('roofStart', 'roofEnd', fp), slide('roofEnd', 'roofStart', rp), slide('glassEnd', 'cowl', rp)]
  const flat = Math.abs(z('cowl') - z('roofStart')) < 3 && Math.abs(z('glassEnd') - z('roofEnd')) < 3
  return {
    outline: topOutline(s), extra: [], glass: [pane('cowl', 'roofStart', Math.min(fp, 40)), pane('roofEnd', 'glassEnd', Math.min(fp, 40)), ...(flat ? [] : [1, -1].map((m) => [...pane2, pane2[0]].map(([x, y]) => [x, y * m] as XY)))],
    lines: [
      ...ACROSS.map((k) => ({ d: acrossTop(s, k), id: `${k}.across` })),
      ...[['hoodFront', 'cowl'], ['cowl', 'glassEnd'], ['roofStart', 'roofEnd'], ['cowl', 'roofStart'], ['roofEnd', 'glassEnd'], ['glassEnd', 'tailTop']].flatMap(([a, b]) => both(plan(s, a), plan(s, b))),
    ],
  }
}
/** A point of the car from the front or from the rear: its half width and its height. */
const endPoint = (s: Shape, k: string): XY => [g(s, `${k}.z`), g(s, `${k}.y`)]
/** The highest point of the roof. The middle roof node has no width of its own: it stands on the line from the roof start to the roof end. */
const crown = (s: Shape): XY => {
  const [a, b] = [endPoint(s, 'roofStart'), endPoint(s, 'roofEnd')], t = clamp((g(s, 'roof.x') - g(s, 'roofStart.x')) / (g(s, 'roofEnd.x') - g(s, 'roofStart.x') || 1), 0, 1)
  return [a, [lerp(a[0], b[0], t), g(s, 'roof.y')] as XY, b].reduce((m, q) => (q[1] > m[1] ? q : m))
}
function endView(s: Shape, rear: boolean): Drawn {
  const W = maxWide(s), [base, roof, end, body, chin] = rear ? ['glassEnd', 'roofEnd', 'tailTop', 'rearBumper', 'rearChin'] : ['cowl', 'roofStart', 'hoodFront', 'frontBumper', 'frontChin']
  const [b, t, e, n, top] = [endPoint(s, base), endPoint(s, roof), endPoint(s, end), endPoint(s, body), crown(s)], over = top[1] > t[1] + 0.05
  const half: Corner[] = [
    { id: 'sill', at: [W - g(s, 'sill.in'), FLOOR] }, { id: 'edge', at: [W, g(s, 'edge.y')] }, { id: 'shoulder', at: [W - g(s, 'shoulder.in'), g(s, 'shoulder.y')] },
    { id: base, at: [Math.min(b[0], W), b[1]] }, { id: roof, at: t }, ...(over ? [{ at: top }] : [])]
  const left = half.map((c) => ({ ...c, id: c.id && `${c.id}'`, at: [-c.at[0], c.at[1]] as XY })), up = [{}, {}, {}, { id: 'cabinSide' }, ...(over ? [{}] : [])]
  const outline = join([...left, ...[...half].reverse()], [...up.map((q) => (q.id ? { id: `${q.id}'` } : q)), {}, ...[...up].reverse()])
  const fp = g(s, 'frontPillar.size'), [zl, zh] = [Math.max(b[0] - fp, 12), Math.max(t[0] - fp, 10)], low = g(s, `${chin}.y`), cut = rear ? g(s, 'tailCut.y') : e[1]
  const across = ([z, y]: XY): XY[] => [[-z, y], [z, y]], lineTo = (a: XY, d: XY) => [1, -1].map((m) => ({ d: [[a[0] * m, a[1]], [d[0] * m, d[1]]] as XY[] }))
  return {
    outline, extra: [], glass: [[[-zl, b[1]], [zl, b[1]], [zh, t[1]], [-zh, t[1]]]],
    lines: [
      { d: across(b), id: `${base}.across` }, { d: across(e), id: `${end}.across` }, ...lineTo(e, b), ...(rear ? [{ d: across([e[0], cut]) }] : []),
      { d: across(n), id: `${body}.across`, thin: true }, { d: across([n[0], low]), thin: true }, ...[...lineTo(n, [n[0], low]), ...lineTo([e[0], cut], n)].map((l) => ({ ...l, thin: true })),
    ],
  }
}
/** The car from the front, without the details. */
export const frontOutline = (s: Shape) => endView(s, false).outline
export const draw = (s: Shape, v: ViewId): Drawn => (v === 'side' ? sideView(s) : v === 'top' ? topView(s) : endView(s, v === 'rear'))

// ---- What you can hold ----

export interface Field { key: string; label: string; min: number; max: number; step?: number; unit?: string }
export interface Handle {
  id: string; name: string
  /** Where it stands in each view that shows it. */
  at: Partial<Record<ViewId, (s: Shape) => XY>>
  move: (s: Shape, v: ViewId, to: XY) => Record<string, number>
  fields: Field[]
  lights: string[]
}
const X = (k: string): Field => ({ key: `${k}.x`, label: 'Forward / back', min: REACH[k][0], max: REACH[k][1] })
const Y = (k: string): Field => ({ key: `${k}.y`, label: 'Down / up', min: REACH[k]?.[2] ?? LIMIT.edge[0], max: REACH[k]?.[3] ?? LIMIT.edge[1] })
const Z = (k: string): Field => ({ key: `${k}.z`, label: 'Narrow / wide', min: WIDTHS.small[PART[k]][0], max: WIDTHS.large[PART[k]][1] })

/** One point of the car. In the side view you move it along and up, from above along and wide, and from the front or the rear wide and up. Without `end`, it stands in the middle of the car, and only the side view shows it. */
const point = (id: (typeof OUTLINE)[number], name: string, end?: 'front' | 'rear'): Handle => {
  const i = OUTLINE.indexOf(id), x = `${id}.x`, y = `${id}.y`, z = `${id}.z`
  return {
    id, name, fields: [X(id), Y(id), ...(end ? [Z(id)] : [])], lights: [OUTLINE_LINES[i - 1], OUTLINE_LINES[i], id, `${id}.across`].filter(Boolean) as string[],
    at: { side: (s) => p(s, id), ...(end ? { top: (s: Shape) => plan(s, id), [end]: (s: Shape) => endPoint(s, id) } : {}) },
    move: (_, v, [a, b]) => (v === 'side' ? { [x]: a, [y]: b } : v === 'top' ? { [x]: a, [z]: b } : { [z]: a, [y]: b }),
  }
}
const wheelNode = (id: 'frontWheel' | 'rearWheel', name: string, wheel: string, line: string): Handle => ({ id, name, lights: [id, line, 'doors'], at: { top: (s) => [g(s, wheel), g(s, `${id}.z`)] }, move: (_, __, [, z]) => ({ [`${id}.z`]: z }), fields: [Z(id)] })
/** A wider car: every width grows in proportion. Past the limit only the wheels ask for more, so the page can say why it stops. */
const widen = (s: Shape, z: number): Record<string, number> => {
  const [a, b] = widthsOf(s), k = clamp(z, a, b) / maxWide(s), over = z - clamp(z, a, b)
  return Object.fromEntries(Object.entries(PART).map(([id, part]) => [`${id}.z`, g(s, `${id}.z`) * k + (part === 'wide' ? over : 0)]))
}
const ends = (at: (s: Shape) => XY) => ({ front: at, rear: at })
export const HANDLES: Handle[] = [
  point('frontChin', 'Front chin'), point('frontBumper', 'Front bumper', 'front'), point('nose', 'Nose'), point('hoodFront', 'Hood front', 'front'), point('hood', 'Hood'), point('cowl', 'Windshield base', 'front'), point('roofStart', 'Roof start', 'front'), point('roof', 'Roof'),
  point('roofEnd', 'Roof end', 'rear'), point('glassEnd', 'Rear window end', 'rear'), point('trunk', 'Trunk'), point('tailTop', 'Tail top', 'rear'), point('tailCut', 'Tail cut'), point('rearBumper', 'Rear bumper', 'rear'), point('rearChin', 'Rear chin'),
  wheelNode('frontWheel', 'Body, front wheel', 'wheel.front', 'fender'), wheelNode('rearWheel', 'Body, rear wheel', 'wheel.rear', 'quarter'),
  { id: 'shoulder', name: 'Shoulder', lights: ['shoulder', "shoulder'"], at: ends((s) => [maxWide(s) - g(s, 'shoulder.in'), g(s, 'shoulder.y')]), move: (s, _, [z, y]) => ({ 'shoulder.in': maxWide(s) - z, 'shoulder.y': y }), fields: [{ key: 'shoulder.in', label: 'Outward / inward', min: 0, max: LIMIT.shoulderIn }, { ...Y('shoulder'), min: WIDTHS.small.shoulder[0], max: WIDTHS.large.shoulder[1] }] },
  { id: 'edge', name: 'Body edge', lights: ['edge', "edge'"], at: ends((s) => [maxWide(s), g(s, 'edge.y')]), move: (s, _, [z, y]) => ({ 'edge.y': y, ...widen(s, z) }), fields: [Y('edge')] },
  { id: 'sill', name: 'Bottom edge', lights: ['sill', "sill'"], at: ends((s) => [maxWide(s) - g(s, 'sill.in'), FLOOR]), move: (s, _, [z]) => ({ 'sill.in': maxWide(s) - z }), fields: [{ key: 'sill.in', label: 'Outward / inward', min: 0, max: LIMIT.sillIn }] },
]
export const WINDOW_FIELDS: Field[] = [{ key: 'frontPillar.size', label: 'Front pillar', min: 3, max: 50 }, { key: 'rearPillar.size', label: 'Rear pillar', min: 3, max: 50 }]

const rect = (x0: number, y0: number, x1: number, y1: number): XY[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]
/** Where a node can go in this view. It is one box in 3D, so its sides are the same in every view. */
export function roomOf(s: Shape, h: Handle, v: ViewId): XY[] | null {
  if (!h.at[v]) return null
  const wide = maxWide(s)
  if (h.id === 'shoulder') { const [a, b] = WIDTHS[sizeOf(s)].shoulder; return rect(wide - LIMIT.shoulderIn, a, wide, b) }
  if (h.id === 'edge') { const [a, b] = widthsOf(s); return rect(a, LIMIT.edge[0], b, LIMIT.edge[1]) }
  if (h.id === 'sill') return rect(wide - LIMIT.sillIn, FLOOR - 4, wide, FLOOR + 4)
  if (PART[h.id] === 'wide') { const x = h.at.top!(s)[0], [a, b] = widthsOf(s); return rect(x - 7, a, x + 7, b) }
  const [x0, x1, y0, y1] = boxOf(s, h.id)
  if (v === 'side') return rect(x0, y0, x1, y1)
  const [z0, z1] = spanOf(s, h.id)
  return v === 'top' ? rect(x0, z0, x1, z1) : rect(z0, y0, z1, y1)
}
/** The place of a node along the car and its height, to find it in the other views. */
export const placeOf = (s: Shape, h: Handle): { x?: number; y?: number } => ({ x: (h.at.side ?? h.at.top)?.(s)[0], y: h.at.side?.(s)[1] ?? (h.at.front ?? h.at.rear)?.(s)[1] })
