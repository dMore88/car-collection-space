// A test: the car as nodes, like a drawing program. A node is one point of the car, the same one in every view: x is its length, y its height and z its width.
// The side view makes the design: length and height. The width of each node belongs to one view only, the one where it is easy to hold: the long parts to the top view, the face to the front view and the tail to the rear view.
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
/** The two car sizes. The size locks the wheels, and with them the motor, the trunk and every box. `from` and `to` are the ends of the longest car, `top` its tallest roof. `low` is how low each part of the line can go, over the areas, and `high` how high the hood and the trunk can go. `chin` is the top of the front chin, `trunk` the length of the trunk. `roof` is where the box of the middle roof node starts and ends. The cabin, from the windshield line to the rear wheel, is 2.5 wheels in the small car and 3.5 in the large one. The longest small car is 5.5 wheels, and the longest large one 7.6: its rear boxes are as long as the front ones. */
export const SIZES = { small: { front: 180, rear: 500, from: 84, to: 634, top: 220, chin: 65, roof: [330, 420], trunk: 109, high: { hood: 172, trunk: 182 }, low: { cowl: 147, roofStart: 197, roof: 197, roofEnd: 176, glassEnd: 152, trunk: 152, tailTop: 158 } }, large: { front: 120, rear: 600, from: 0, to: 759, top: 260, chin: 75, roof: [350, 425], trunk: 109, high: { hood: 177, trunk: 194 }, low: { cowl: 157, roofStart: 204, roof: 214, roofEnd: 194, glassEnd: 174, trunk: 169, tailTop: 166 } } } as const
export type Size = keyof typeof SIZES
export const sizeOf = (s: Shape): Size => (s['wheel.rear'] === SIZES.small.rear ? 'small' : 'large')
type Reach = readonly [number, number, number, number]
type Span = readonly [number, number]
/** Half widths, from the center line: how narrow and how wide each part can be. Every part can be as wide as the car, so the car starts as a block and you cut it. `shoulder` is a height. The small car is 2.5 to 3 wheels wide, and the large one 3 to 3.5. */
const WIDTHS: Record<Size, Record<'wide' | 'door' | 'corner' | 'base' | 'inner' | 'shoulder', Span>> = {
  small: { wide: [125, 150], door: [115, 150], corner: [105, 150], base: [105, 150], inner: [75, 150], shoulder: [140, 172] },
  large: { wide: [150, 175], door: [140, 175], corner: [120, 175], base: [130, 175], inner: [100, 175], shoulder: [150, 177] },
}
const PART: Record<string, 'wide' | 'door' | 'corner' | 'base' | 'inner'> = { frontWheel: 'wide', rearWheel: 'wide', edge: 'door', frontChin: 'corner', frontBumper: 'corner', rearBumper: 'corner', rearChin: 'corner', cowl: 'base', glassEnd: 'base', nose: 'inner', hoodFront: 'inner', hood: 'inner', roofStart: 'inner', roof: 'inner', roofEnd: 'inner', trunk: 'inner', tailTop: 'inner', tailCut: 'inner' }
/** Where the body can bend along the car: between the two wheel arches. */
const bendOf = (s: Shape): Span => [s['wheel.front'] + WHEEL.arch, s['wheel.rear'] - WHEEL.arch]
export const spanOf = (s: Shape, id: string): Span => WIDTHS[sizeOf(s)][PART[id]]
/** The narrowest and the widest car of this size, from the center line. */
export const widthsOf = (s: Shape): Span => WIDTHS[sizeOf(s)].wide
/** How far the other controls go in both sizes: the shoulder, the bottom edge, the height of the body edge, and how different the roof start and the roof end can be: 0.5x of the whole width. */
const LIMIT = { shoulderIn: 20, sillIn: 20, edge: [85, 125], roofEnds: 25 } as const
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

/** The large car from the user's drawing. From above it is a block: every part is as wide as the car can be. */
export const BOXY: Shape = {
  'wheel.front': SIZES.large.front, 'wheel.rear': SIZES.large.rear,
  'frontChin.x': 19, 'frontChin.y': 35, 'frontBumper.x': 19, 'frontBumper.y': 95.2, 'nose.x': 19, 'nose.y': 117, 'hoodFront.x': 35, 'hoodFront.y': 147, 'hood.x': 150, 'hood.y': 176, 'cowl.x': 250, 'cowl.y': 176, 'roofStart.x': 346, 'roofStart.y': 256,
  'roof.x': 422, 'roof.y': 260, 'roofEnd.x': 552, 'roofEnd.y': 238, 'glassEnd.x': 600, 'glassEnd.y': 179.5, 'trunk.x': 680, 'trunk.y': 176, 'tailTop.x': 719, 'tailTop.y': 176, 'tailCut.x': 719, 'tailCut.y': 135, 'rearBumper.x': 719, 'rearBumper.y': 95.2, 'rearChin.x': 719, 'rearChin.y': 35,
  'shoulder.y': 176, 'shoulder.in': 0, 'edge.x': 360, 'edge.y': 100.7, 'edge.z': 175, 'sill.in': 0, 'frontPillar.size': 8.8, 'rearPillar.size': 8.8,
  'frontChin.z': 175, 'frontBumper.z': 175, 'nose.z': 175, 'hoodFront.z': 175, 'hood.z': 175, 'cowl.z': 175, 'roofStart.z': 175, 'roof.z': 175, 'roofEnd.z': 175, 'glassEnd.z': 175, 'trunk.z': 175, 'tailTop.z': 175, 'tailCut.z': 175, 'rearBumper.z': 175, 'rearChin.z': 175, 'frontWheel.z': 175, 'rearWheel.z': 175,
}
/** The small car from the user's drawing, also a block. */
export const SMALL: Shape = {
  ...BOXY, 'wheel.front': SIZES.small.front, 'wheel.rear': SIZES.small.rear,
  'frontChin.x': 93.5, 'frontBumper.x': 93.5, 'nose.x': 93.5, 'hoodFront.x': 93.5, 'hoodFront.y': 132, 'hood.x': 179.7, 'hood.y': 152, 'cowl.y': 154, 'roofStart.x': 313.5, 'roofStart.y': 200, 'roof.x': 375, 'roof.y': 200, 'roofEnd.x': 452.6, 'roofEnd.y': 190,
  'glassEnd.x': 505.5, 'glassEnd.y': 156.5, 'trunk.x': 587, 'trunk.y': 154, 'tailTop.x': 626.3, 'tailTop.y': 176, 'tailCut.x': 626.3, 'rearBumper.x': 626.3, 'rearChin.x': 626.3, 'shoulder.y': 154, 'edge.x': 340, 'edge.z': 150,
  'frontChin.z': 150, 'frontBumper.z': 150, 'nose.z': 150, 'hoodFront.z': 150, 'hood.z': 150, 'cowl.z': 150, 'roofStart.z': 150, 'roof.z': 150, 'roofEnd.z': 150, 'glassEnd.z': 150, 'trunk.z': 150, 'tailTop.z': 150, 'tailCut.z': 150, 'rearBumper.z': 150, 'rearChin.z': 150, 'frontWheel.z': 150, 'rearWheel.z': 150,
}
export const COUPE: Shape = {
  ...BOXY,
  'frontBumper.x': 19, 'frontBumper.y': 92, 'nose.x': 32, 'nose.y': 113, 'hoodFront.x': 48, 'hoodFront.y': 127, 'hood.x': 138, 'hood.y': 154, 'roofStart.x': 313.5, 'roofStart.y': 208, 'roof.x': 407.5, 'roof.y': 222, 'roofEnd.x': 506.5, 'roofEnd.y': 219, 'glassEnd.x': 626, 'glassEnd.y': 177.2,
  'trunk.x': 686, 'trunk.y': 171,
  'frontChin.x': 29.9, 'frontChin.y': 35, 'cowl.x': 250, 'cowl.y': 163,
  'tailTop.x': 713, 'tailTop.y': 168.5, 'tailCut.x': 711, 'tailCut.y': 153.2, 'rearBumper.y': 122.5, 'rearChin.x': 711, 'rearChin.y': 35,
  'shoulder.y': 153.2, 'shoulder.in': 12, 'edge.x': 343.3, 'edge.y': 100.7, 'edge.z': 142, 'sill.in': 6.6, 'frontPillar.size': 7.7, 'rearPillar.size': 17.5,
  'frontChin.z': 126.5, 'frontBumper.z': 134.5, 'nose.z': 100, 'hoodFront.z': 100, 'hood.z': 100, 'cowl.z': 130, 'roofStart.z': 100, 'roof.z': 100, 'roofEnd.z': 100, 'glassEnd.z': 130, 'trunk.z': 100, 'tailTop.z': 100, 'tailCut.z': 103.3, 'rearBumper.z': 138.9, 'rearChin.z': 130.9, 'frontWheel.z': 150, 'rearWheel.z': 150,
}

const g = (s: Shape, k: string) => s[k] ?? 0

/** The hood never goes down to the windshield: the front pushes these up, and they stay up when it comes down again. No other node moves its neighbors. */
export const PUSHED = ['hood.y', 'cowl.y'] as const
/** The roof nodes never get closer than this, so the roof has a shape and the side window has space. */
const ROOF_GAP = 30
/** Keeps every node in its box. `held` is the node in the hand: it stops before its neighbor. */
export function tidy(to: Shape, held?: string): Shape {
  const s: Record<string, number> = { ...to }, fix = (k: string, a: number, b: number) => { s[k] = Math.round(clamp(s[k] ?? 0, a, Math.max(a, b)) * 10) / 10 }
  const x = (id: string, a = 0, b: number = BOX.long) => { const r = boxOf(s, id); fix(`${id}.x`, Math.max(r[0], a), Math.min(r[1], b)) }, y = (id: string, a = 0, b: number = BOX.high) => { const r = boxOf(s, id); fix(`${id}.y`, Math.max(r[2], a), Math.min(r[3], b)) }
  for (const id of OUTLINE) { x(id); y(id) }
  x('hood', 0, s['cowl.x'] - 10); y('hood', s['hoodFront.y']); y('cowl', s['hood.y'])
  // The rear window: it ends behind and under the roof end, and before the trunk.
  if (held === 'glassEnd') { x('glassEnd', s['roofEnd.x'], s['trunk.x'] - 5); y('glassEnd', 0, s['roofEnd.y'] - 16) }
  // The node in the hand stops before the next one of the roof.
  if (held === 'roofEnd') x('roofEnd', s['roof.x'] + ROOF_GAP, s['glassEnd.x'])
  else { x('roofEnd', 0, s['glassEnd.x']); if (held === 'roof') x('roof', 0, s['roofEnd.x'] - ROOF_GAP) }
  if (held === 'roof') x('roof', s['roofStart.x'] + ROOF_GAP, s['roofEnd.x'] - ROOF_GAP)
  else if (held === 'roofStart') x('roofStart', 0, s['roof.x'] - ROOF_GAP)
  else if (held !== 'roofEnd') { x('roof', s['roofStart.x'] + ROOF_GAP); x('roofEnd', s['roof.x'] + ROOF_GAP, s['glassEnd.x']) }
  y('roofEnd', s['glassEnd.y'] + 16); x('trunk', s['glassEnd.x'] + 5)
  // The widths go from the main nodes to the lower ones. A main node that comes in pushes the ones it touches, and they stay there when it goes out again. A lower node stops at its main node.
  const z = (id: string, b: number = BOX.long) => { const r = spanOf(s, id); fix(`${id}.z`, r[0], Math.min(r[1], b)) }
  fix('shoulder.in', 0, LIMIT.shoulderIn); fix('sill.in', 0, LIMIT.sillIn)
  const [down, high] = WIDTHS[sizeOf(s)].shoulder, under = Math.min(high, s['cowl.y'], s['glassEnd.y'])
  fix('shoulder.y', Math.min(down, under), under); fix('edge.y', LIMIT.edge[0], LIMIT.edge[1])
  // 1. The body at each wheel, with its face or its tail: each part stays inside the line of the body at its own height.
  z('frontWheel'); z('rearWheel')
  // The body edge bends the body between the wheels. It never goes out more than the wider wheel.
  fix('edge.x', ...bendOf(s)); z('edge', maxWide(s))
  for (const id of FACE) z(id, endLimit(s, id))
  for (const id of TAIL) z(id, endLimit(s, id))
  // 2. The shoulder, inside the body, and the parts on top of it.
  const half = bodyOf(s)
  // When the body comes in, the shoulder leaves the windows the space they need.
  if (held && BODY.includes(held)) s['shoulder.in'] = Math.floor(clamp(Math.min(...ON_TOP.map((id) => half(s[`${id}.x`]) - spanOf(s, id)[0]), s['edge.z'] - spanOf(s, 'cowl')[0]), 0, s['shoulder.in']) * 10) / 10
  for (const id of ON_TOP) z(id, half(s[`${id}.x`]) - s['shoulder.in'])
  // The line between two of them also stays inside the bend of the body. The node in the hand stops there, and the bend pushes both.
  const [k, l, t] = atBend(s), most0 = s['edge.z'] - s['shoulder.in'], [zk, zl] = [s[`${k}.z`], s[`${l}.z`]]
  if (lerp(zk, zl, t) > most0) {
    const down = (id: string, v: number) => { s[`${id}.z`] = Math.floor(Math.max(v, spanOf(s, id)[0]) * 10 + 1e-6) / 10 }
    if (t < 1 && (held === k || (held !== l && zl <= most0))) down(k, (most0 - t * zl) / (1 - t))
    else if (t > 0 && (held === l || zk <= most0)) down(l, (most0 - (1 - t) * zk) / t)
    else { down(k, most0); down(l, most0) }
  }
  // 3. The base of each window, and its end of the roof. The two ends of the roof are never very different, and the one in the hand takes the other with it.
  const most = cabinLimit(s, half), A = Math.min(s['cowl.z'], most(s['roofStart.x'])), B = Math.min(s['glassEnd.z'], most(s['roofEnd.x'])), a = Math.min(s['roofStart.z'], A), b = Math.min(s['roofEnd.z'], B), d = LIMIT.roofEnds
  if (held === 'roofStart') { z('roofStart', Math.min(a, B + d)); s['roofEnd.z'] = clamp(b, s['roofStart.z'] - d, s['roofStart.z'] + d); z('roofEnd') }
  else if (held === 'roofEnd') { z('roofEnd', Math.min(b, A + d)); s['roofStart.z'] = clamp(a, s['roofEnd.z'] - d, s['roofEnd.z'] + d); z('roofStart') }
  else { z('roofStart', Math.min(a, b + d)); z('roofEnd', Math.min(b, a + d)) }
  // 4. The roof, up to the straight line between its two ends.
  z('roof', Math.min(roofLine(s), most(s['roof.x'])))
  for (const k of Object.keys(s)) if (k.endsWith('.size')) fix(k, 3, 50)
  return s
}

/** How wide a part of the face or of the tail can be: the line of the body at its height, from the bottom edge to the body edge and to the shoulder. The top of each one always stands inside the shoulder. */
function endLimit(s: Shape, id: string) {
  const N = s[FACE.includes(id) ? 'frontWheel.z' : 'rearWheel.z'], y = s[`${id}.y`], e = s['edge.y']
  if (id === 'hoodFront' || id === 'tailTop') return N - s['shoulder.in']
  return N - (y <= e ? s['sill.in'] * clamp((e - y) / (e - FLOOR), 0, 1) : s['shoulder.in'] * clamp((y - e) / (s['shoulder.y'] - e || 1), 0, 1))
}
const BODY = ['frontWheel', 'rearWheel', 'edge']
const FACE = ['frontChin', 'frontBumper', 'nose', 'hoodFront'], TAIL = ['rearChin', 'rearBumper', 'tailCut', 'tailTop'], ON_TOP = ['hood', 'cowl', 'glassEnd', 'trunk']
/** How wide the roof can be at this length: inside the line of the windows below it, from the windshield base to the rear window end, and inside the shoulder. */
const cabinLimit = (s: Shape, half: (x: number) => number) => (x: number) => Math.min(half(x) - s['shoulder.in'], lerp(s['cowl.z'], s['glassEnd.z'], clamp((x - s['cowl.x']) / (s['glassEnd.x'] - s['cowl.x'] || 1), 0, 1)))
/** The two nodes before and after the bend of the body, and how far it is from the first one to the second. */
const atBend = (s: Shape): [string, string, number] => { const x = s['edge.x'], [k, l] = pairs(['hoodFront', 'hood', 'cowl', 'glassEnd']).find(([, b]) => x <= s[`${b}.x`]) ?? ['cowl', 'glassEnd']; return [k, l, clamp((x - s[`${k}.x`]) / (s[`${l}.x`] - s[`${k}.x`] || 1), 0, 1)] }
/** How far the line of the windows goes out of the bend. */
const outOfBend = (s: Shape) => { const [k, l, t] = atBend(s); return lerp(s[`${k}.z`], s[`${l}.z`], t) - s['edge.z'] + s['shoulder.in'] }
const roofLine = (s: Shape) => lerp(s['roofStart.z'], s['roofEnd.z'], clamp((s['roof.x'] - s['roofStart.x']) / (s['roofEnd.x'] - s['roofStart.x'] || 1), 0, 1))
/** The main nodes that stop this one on its way out. Empty at its own limit, and `line` when the body gets narrow there. */
export function touching(s: Shape, id: string): string[] {
  const at = s[`${id}.z`], on = (v: number) => Math.abs(v - at) < 0.15
  if (!PART[id] || on(spanOf(s, id)[1])) return []
  const wheel = (k: string) => (on(s[`${k}.z`]) ? [k] : []), bend = atBend(s)
  if ((bend[0] === id || bend[1] === id) && Math.abs(outOfBend(s)) < 0.15) return ['edge']
  if (FACE.includes(id) || TAIL.includes(id)) {
    const N = FACE.includes(id) ? 'frontWheel' : 'rearWheel', most = endLimit(s, id)
    return !on(most) ? [] : s[`${N}.z`] - most < 0.15 ? [N] : s[`${id}.y`] < s['edge.y'] ? ['sill'] : ['shoulder']
  }
  if (id === 'edge') return [...wheel('frontWheel'), ...wheel('rearWheel')]
  if (ON_TOP.includes(id)) {
    const x = s[`${id}.x`], [f, r] = [g(s, 'wheel.front'), g(s, 'wheel.rear')]
    if (!on(bodyOf(s)(x) - s['shoulder.in'])) return []
    return s['shoulder.in'] > 0.1 ? ['shoulder'] : x < f || x > r ? ['line'] : [x < s['edge.x'] ? 'frontWheel' : 'rearWheel', 'edge'].filter((k) => s[`${k}.z`] < widthsOf(s)[1])
  }
  if (id === 'roof' && on(roofLine(s))) return ['roofStart', 'roofEnd'].filter((k) => s[`${k}.z`] < at + 1)
  // The narrower base stops the roof.
  const [base, far] = id === 'roofEnd' ? ['glassEnd', 'cowl'] : ['cowl', 'glassEnd']
  return on(s[`${base}.z`]) ? [base] : [s[`${far}.z`] < s[`${base}.z`] ? far : base]
}

/** The next node of the line, when it stops this one on its way to the front (-1) or to the rear (1). */
export function beside(s: Shape, id: string, way: number): string[] {
  const order: [string, string, number][] = [['hood', 'cowl', 10], ['roofStart', 'roof', ROOF_GAP], ['roof', 'roofEnd', ROOF_GAP], ['roofEnd', 'glassEnd', 0], ['glassEnd', 'trunk', 5]]
  return order.filter(([a, b, gap]) => (way > 0 ? a : b) === id && s[`${b}.x`] - s[`${a}.x`] < gap + 0.15).map(([a, b]) => (way > 0 ? b : a))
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
  { const [a, b] = bendOf(s), [c, d] = bendOf(to); to['edge.x'] = lerp(c, d, (s['edge.x'] - a) / (b - a)) }
  const k = WIDTHS[size].wide[0] / widthsOf(s)[0]
  for (const id of Object.keys(PART)) { const [a, b] = spanOf(s, id), [c, d] = spanOf(to, id); to[`${id}.z`] = lerp(c, d, (s[`${id}.z`] - a) / (b - a)) }
  for (const q of Object.keys(s)) if (q.endsWith('.in')) to[q] = s[q] * k
  for (const id of ['roofStart', 'roof', 'roofEnd']) to[`${id}.y`] = Math.min(to[`${id}.y`], Math.floor(topOf(to) * 10) / 10)
  return tidy(to)
}
/** The limits of a slider in this car. */
export const limitsOf = (s: Shape, f: Field): Field => {
  const [id, way] = f.key.split('.'), r = BOXES.large[id] && boxOf(s, id), to = (v: Span): Field => ({ ...f, min: Math.round(v[0]), max: Math.round(v[1]) })
  if (way === 'z') return to(spanOf(s, id))
  if (f.key === 'edge.x') return to(bendOf(s))
  if (f.key === 'shoulder.y') return to(WIDTHS[sizeOf(s)].shoulder)
  return r && way === 'x' ? to([r[0], r[1]]) : r && way === 'y' ? to([r[2], r[3]]) : f
}

/** The parts of the car, each one with its own color: the front up to the windshield, the cabin, the tail, and the side of the body. */
export type Zone = 'front' | 'cabin' | 'tail' | 'body'
/** The part of a line between two nodes, in any order. */
const between = (a: string, b: string): Zone => { const o = OUTLINE as readonly string[], i = Math.min(o.indexOf(a), o.indexOf(b)); return i < 5 ? 'front' : i < 9 ? 'cabin' : 'tail' }
/** The part of a node or of a named line. */
export function zoneOf(name: string): Zone {
  const id = name.replace(/'$/, ''), line = (OUTLINE_LINES as readonly string[]).indexOf(id), node = (OUTLINE as readonly string[]).indexOf(id.replace('.across', ''))
  if (line >= 0) return between(OUTLINE[line], OUTLINE[line + 1])
  if (node >= 0) return node < 5 ? 'front' : node < 10 ? 'cabin' : 'tail'
  return /^(fender|front\.)/.test(id) ? 'front' : /^(quarter|rear\.)/.test(id) ? 'tail' : /^(cabin|roofTop)/.test(id) ? 'cabin' : 'body'
}

export interface Drawn { outline: Path; lines: { d: XY[]; zone?: Zone; id?: string; thin?: boolean; hidden?: boolean }[]; glass: XY[][]; extra: Path[] }

const p = (s: Shape, k: string): XY => [g(s, `${k}.x`), g(s, `${k}.y`)]
export const maxWide = (s: Shape) => Math.max(g(s, 'frontWheel.z'), g(s, 'rearWheel.z'))

export const outlineOf = (s: Shape) => join(OUTLINE.map((id) => ({ id, at: p(s, id) })), OUTLINE_LINES.map((id) => ({ id })))
const CABIN = ['cowl', 'roofStart', 'roof', 'roofEnd', 'glassEnd'] as const
/** The space between the window and the line of the car: over the window, and under it. The pillars have their own size. */
const RIM = { top: 7, base: 3 } as const
/** The corners of the side window, one pillar away from each edge of the cabin. Without room for a window, nothing. */
export function windowOf(s: Shape): XY[] | null {
  // The cabin side: the four corners of the greenhouse. The window sits inside it, one pillar away from each edge.
  const c = CABIN.map((k) => p(s, k))
  const inset = [g(s, 'frontPillar.size'), RIM.top, RIM.top, g(s, 'rearPillar.size'), RIM.base]
  const moved = c.map((a, i) => { const b = c[(i + 1) % 5], [nx, ny] = normal(a, b), o = -inset[i]; return [[a[0] + nx * o, a[1] + ny * o], [b[0] + nx * o, b[1] + ny * o]] as [XY, XY] })
  const meet = ([a, b]: [XY, XY], [d, e]: [XY, XY]): XY => {
    const r = [b[0] - a[0], b[1] - a[1]], q = [e[0] - d[0], e[1] - d[1]], k = r[0] * q[1] - r[1] * q[0]
    if (Math.abs(k) < 1e-6) return b
    const t = ((d[0] - a[0]) * q[1] - (d[1] - a[1]) * q[0]) / k; return [a[0] + r[0] * t, a[1] + r[1] * t]
  }
  const w = c.map((_, i) => meet(moved[(i + 4) % 5], moved[i]))
  const fits = w[4][0] - w[0][0] > 30 && w[2][0] > w[1][0] && w[3][0] > w[2][0] && w[1][1] - w[0][1] > 6 && w[3][1] - w[4][1] > 6
  return fits ? w : null
}
/** The shoulder and the body edge run along the side of the body, each one at one height. They start and end where the line of the car gets as low as them. */
const levelEnds = (s: Shape, y: number): XY => {
  const at: number[] = []
  for (const [k, l] of pairs(OUTLINE)) { const [a, b] = [p(s, k), p(s, l)]; if ((a[1] - y) * (b[1] - y) <= 0) at.push(...(a[1] === b[1] ? [a[0], b[0]] : [lerp(a[0], b[0], (y - a[1]) / (b[1] - a[1]))])) }
  return at.length ? [Math.min(...at), Math.max(...at)] : [g(s, 'wheel.front'), g(s, 'wheel.rear')]
}
function sideView(s: Shape): Drawn {
  const outline = outlineOf(s), c = CABIN.map((k) => p(s, k)), w = windowOf(s), shape = w && join(w.map((at) => ({ at })), [], true).line
  const belt = (x: number) => lerp(c[0][1], c[4][1], clamp((x - c[0][0]) / (c[4][0] - c[0][0]), 0, 1))
  const door = [Math.max(g(s, 'wheel.front') + 72, c[0][0] + 12), Math.min(g(s, 'wheel.rear') - 72, c[4][0] - 22)]
  const top = (x: number) => { let y = 0; for (let i = 1; i < (shape?.length ?? 0); i++) { const [a, b] = [shape![i - 1], shape![i]]; if ((a[0] - x) * (b[0] - x) <= 0 && a[0] !== b[0]) y = Math.max(y, lerp(a[1], b[1], (x - a[0]) / (b[0] - a[0]))) } return y }
  const pillar = w ? clamp(door[1] - 14, w[1][0], w[3][0]) : 0
  return {
    outline, extra: [], glass: shape ? [shape] : [],
    lines: [
      { d: [c[0], c[4]], thin: true, zone: 'cabin' }, ...(['shoulder', 'edge'] as const).map((k) => ({ d: levelEnds(s, g(s, `${k}.y`)).map((x) => [x, g(s, `${k}.y`)] as XY), id: `${k}.line`, thin: k === 'edge' })),
      ...(door[1] - door[0] > 60 ? [{ d: [[door[0], belt(door[0])], [door[0], FLOOR + 13], [door[1], FLOOR + 13], [door[1], belt(door[1])]] as XY[] }] : []),
      ...(w && pillar > w[0][0] ? [{ d: [[pillar, top(pillar)], [door[1], belt(door[1]) + 3]] as XY[] }] : []),
    ],
  }
}

const pairs = (l: readonly string[]) => l.slice(1).map((k, i) => [l[i], k])
const plan = (s: Shape, k: string): XY => [g(s, `${k}.x`), g(s, `${k}.z`)]
/** A line across the car, from side to side, seen from above. */
const acrossTop = (s: Shape, k: string, half = g(s, `${k}.z`)): XY[] => [[g(s, `${k}.x`), -half], [g(s, `${k}.x`), half]]

/** The widest line from the end of the car to its wheel: every part of that end stands inside it. */
function corner(s: Shape, ids: string[], wheel: string, to: XY) {
  const way = ids[0] === 'frontChin' ? 1 : -1, l: { id: string; at: XY }[] = []
  for (const q of [...ids.map((id) => ({ id, at: plan(s, id) })).sort((a, b) => way * (a.at[0] - b.at[0]) || b.at[1] - a.at[1]), { id: wheel, at: to }]) {
    if (l.length && q.id !== wheel && Math.abs(q.at[0] - l[l.length - 1].at[0]) < 0.05) continue
    const under = () => { const [a, b] = [l[l.length - 2].at, l[l.length - 1].at]; return way * ((b[0] - a[0]) * (q.at[1] - a[1]) - (b[1] - a[1]) * (q.at[0] - a[0])) >= -1e-6 }
    while (l.length > 1 && under()) l.pop()
    l.push(q)
  }
  return l
}
/** Half of the body from above, as a function of the length: straight from each wheel to the body edge, and around the face and the tail. */
function bodyOf(s: Shape): (x: number) => number {
  const [f, m, r]: XY[] = [[g(s, 'wheel.front'), g(s, 'frontWheel.z')], plan(s, 'edge'), [g(s, 'wheel.rear'), g(s, 'rearWheel.z')]]
  const face = corner(s, FACE, 'frontWheel', f).map((q) => q.at), tail = corner(s, TAIL, 'rearWheel', r).map((q) => q.at)
  return (x) => (x >= f[0] && x <= r[0] ? wideAt([f, m, r], x) : wideAt(x < f[0] ? face : tail, x))
}
/** How far the windows and the trunk go out of the body or over the shoulder, at their own length. Zero or less: they are inside. */
export const outOfBody = (s: Shape) => { const half = bodyOf(s); return Math.max(outOfBend(s), ...ON_TOP.map((id) => s[`${id}.z`] - half(s[`${id}.x`]) + s['shoulder.in'])) }
/** The body from above. */
export const topOutline = (s: Shape) => {
  const front = corner(s, FACE, 'frontWheel', [g(s, 'wheel.front'), g(s, 'frontWheel.z')]), rear = corner(s, TAIL, 'rearWheel', [g(s, 'wheel.rear'), g(s, 'rearWheel.z')]).reverse()
  const half = [...front, { id: 'edge', at: plan(s, 'edge') }, ...rear], sides = half.slice(0, -1).map((q, i) => (i === front.length - 1 ? 'doors.front' : i === front.length ? 'doors.rear' : i < front.length - 1 ? `fender.${q.id}` : `quarter.${half[i + 1].id}`))
  return join([...half, ...[...half].reverse().map(({ id, at }) => ({ id: `${id}'`, at: [at[0], -at[1]] as XY }))], [...sides, 'rear.across', ...[...sides].reverse().map((q) => `${q}'`), 'front.across'].map((id) => ({ id })), true)
}
/** Nothing of the car stands over this node, so you see its line from above. */
const openAbove = (s: Shape, id: string) => {
  const [x, y] = p(s, id)
  return !OUTLINE.some((k, i) => { const [a, b] = [p(s, k), p(s, OUTLINE[Math.min(i + 1, OUTLINE.length - 1)])]; return (a[0] - x) * (b[0] - x) <= 0 && (a[0] === b[0] ? Math.max(a[1], b[1]) : lerp(a[1], b[1], (x - a[0]) / (b[0] - a[0]))) > y + 0.5 })
}
/** The half width of a closed line at this length. */
const wideAt = (l: readonly XY[], x: number) => Math.max(...l.slice(1).map((b, i) => { const a = l[i]; return (a[0] - x) * (b[0] - x) > 0 ? 0 : a[0] === b[0] ? Math.max(a[1], b[1]) : lerp(a[1], b[1], (x - a[0]) / (b[0] - a[0])) }))
/** The half width of the cabin side at a point of the side view: from the base of the windows to the roof. */
function cabinWide(s: Shape, [x, y]: XY) {
  const on = (k: string, l: string) => { const t = clamp((x - g(s, `${k}.x`)) / (g(s, `${l}.x`) - g(s, `${k}.x`) || 1), 0, 1); return { y: lerp(g(s, `${k}.y`), g(s, `${l}.y`), t), z: lerp(g(s, `${k}.z`), g(s, `${l}.z`), t) } }
  const low = on('cowl', 'glassEnd'), [k, l] = pairs(CABIN).find(([, b]) => x <= g(s, `${b}.x`)) ?? ['roofEnd', 'glassEnd'], high = on(k, l)
  return lerp(low.z, high.z, clamp((y - low.y) / (high.y - low.y || 1), 0, 1))
}
/** One side of the windshield or of the rear window, in 3D: its bottom corner and its top corner. */
function paneOf(s: Shape, base: string, roof: string) {
  const long = dist(p(s, base), p(s, roof)) || 1, pillar = Math.min(g(s, 'frontPillar.size'), 40)
  return [Math.min(RIM.base / long, 0.2), 1 - Math.min(RIM.top / long, 0.3)].map((t) => { const at = (w: string) => lerp(g(s, `${base}.${w}`), g(s, `${roof}.${w}`), t); return { x: at('x'), y: at('y'), z: Math.max(at('z') - pillar, 10) } })
}
function topView(s: Shape): Drawn {
  const z = (k: string) => g(s, `${k}.z`), seen = Object.fromEntries(OUTLINE.map((k) => [k, openAbove(s, k)]))
  // Glass from above, with the same space around it as in the side view.
  const pane = (base: string, roof: string) => { const q = paneOf(s, base, roof); return [...q.map((a) => [a.x, a.z] as XY), ...[...q].reverse().map((a) => [a.x, -a.z] as XY), [q[0].x, q[0].z] as XY] }
  const side = windowOf(s)?.map((q) => [q[0], cabinWide(s, q)] as XY)
  const flat = Math.max(...CABIN.map(z)) - Math.min(...CABIN.map(z)) < 3, outline = topOutline(s), [from, to] = levelEnds(s, g(s, 'shoulder.y')), edge = (x: number) => wideAt(outline.line, x) - g(s, 'shoulder.in')
  const along = [from, ...outline.line.filter((q) => q[1] > 0 && q[0] > from && q[0] < to).map((q) => q[0]), to].map((x) => [x, edge(x)] as XY)
  return {
    outline, extra: [], glass: [pane('cowl', 'roofStart'), pane('glassEnd', 'roofEnd'), ...(flat || !side ? [] : [1, -1].map((m) => [...side, side[0]].map(([x, y]) => [x, y * m] as XY)))],
    lines: [
      ...[1, -1].map((m) => ({ d: along.map(([x, y]) => [x, y * m] as XY), id: 'shoulder.line' })),
      ...[...OUTLINE].sort((a, b) => +seen[a] - +seen[b]).map((k) => ({ d: acrossTop(s, k), id: `${k}.across`, hidden: !seen[k] })),
      ...[...pairs(OUTLINE), ['cowl', 'glassEnd']].filter(([a, b]) => seen[a] && seen[b]).flatMap(([a, b]) => { const [u, v] = [plan(s, a), plan(s, b)]; return [1, -1].map((m) => ({ d: [[u[0], u[1] * m], [v[0], v[1] * m]] as XY[], zone: between(a, b) })) }),
    ],
  }
}
/** A point of the car from the front or from the rear: its half width and its height. */
const endPoint = (s: Shape, k: string): XY => [g(s, `${k}.z`), g(s, `${k}.y`)]
/** The nodes you see from each end, from the nearest one to the roof. */
const SEEN = { front: OUTLINE.slice(0, 8), rear: [...OUTLINE].slice(7).reverse() }
/** The upper half of the car from its front or its rear: at each height, its widest point, from the shoulder to the top of the roof. Both ends of the roof count, so nothing wide is missing behind a narrow part. */
function upperLine(s: Shape): { at: XY; cabin: boolean }[] {
  const from: XY = [maxWide(s) - g(s, 'shoulder.in'), g(s, 'shoulder.y')], at = (k: string) => endPoint(s, k), deck = ['hoodFront', 'hood', 'cowl', 'glassEnd', 'trunk', 'tailTop', 'tailCut']
  const edges: { a: XY; b: XY; cabin: boolean }[] = [
    ...[...pairs(CABIN), ['cowl', 'glassEnd']].map(([a, b]) => ({ a: at(a), b: at(b), cabin: true })),
    ...[['hoodFront', 'hood'], ['hood', 'cowl'], ['glassEnd', 'trunk'], ['trunk', 'tailTop'], ['tailTop', 'tailCut']].map(([a, b]) => ({ a: at(a), b: at(b), cabin: false })), ...deck.map((k) => ({ a: from, b: at(k), cabin: false })),
  ]
  const top = Math.max(...CABIN.map((k) => at(k)[1])), ys = new Set(edges.flatMap((e) => [e.a[1], e.b[1]]))
  const cross = (e: (typeof edges)[number], y: number) => lerp(e.a[0], e.b[0], (y - e.a[1]) / (e.b[1] - e.a[1]))
  for (const [i, e] of edges.entries()) for (const f of edges.slice(i + 1)) {
    const [l, h] = [Math.max(Math.min(e.a[1], e.b[1]), Math.min(f.a[1], f.b[1])), Math.min(Math.max(e.a[1], e.b[1]), Math.max(f.a[1], f.b[1]))]
    if (h - l < 0.02) continue
    const [u, v] = [cross(e, l) - cross(f, l), cross(e, h) - cross(f, h)]
    if (u * v < 0) ys.add(l + ((h - l) * u) / (u - v))
  }
  // The widest edge just over or just under a height. A step between them is a flat line: the top of a trunk or of a hood.
  const widest = (y: number) => edges.filter((e) => Math.min(e.a[1], e.b[1]) <= y && Math.max(e.a[1], e.b[1]) >= y && Math.abs(e.a[1] - e.b[1]) > 1e-6).reduce<{ at: XY; cabin: boolean }>((m, e) => { const z = cross(e, y); return z > m.at[0] + 1e-6 || (e.cabin && z > m.at[0] - 1e-6) ? { at: [z, y], cabin: e.cabin } : m }, { at: [0, y], cabin: true })
  const out = [{ at: from, cabin: false }]
  for (const y of [...ys].filter((q) => q >= from[1] && q <= top).sort((a, b) => a - b)) for (const d of [-0.005, 0.005]) {
    if ((d < 0 && y - from[1] < 0.02) || (d > 0 && top - y < 0.02)) continue
    const q = widest(y + d), last = out[out.length - 1].at, p: XY = [q.at[0], y]
    if (dist(last, p) > 0.05) out.push({ at: p, cabin: q.cabin })
  }
  // The flat top of the roof, when two nodes are the highest ones.
  const flat = Math.max(...CABIN.map(at).filter((q) => top - q[1] < 0.02).map((q) => q[0])); if (dist(out[out.length - 1].at, [flat, top]) > 0.05) out.push({ at: [flat, top], cabin: true })
  return out
}
function endView(s: Shape, rear: boolean): Drawn {
  const W = maxWide(s), [base, roof] = rear ? ['glassEnd', 'roofEnd'] : ['cowl', 'roofStart'], ids = SEEN[rear ? 'rear' : 'front']
  const low: Corner[] = [{ id: 'sill', at: [W - g(s, 'sill.in'), FLOOR] }, { id: 'edge', at: [W, g(s, 'edge.y')] }], up = upperLine(s)
  const half: Corner[] = [...low, ...up.map((q, i) => ({ at: q.at, id: i ? undefined : 'shoulder' }))]
  const left = half.map((c) => ({ ...c, id: c.id && `${c.id}'`, at: [-c.at[0], c.at[1]] as XY })), sides = [undefined, undefined, ...up.slice(1).map((q, i) => (q.cabin ? `cabin.${i}` : undefined))]
  const outline = join([...left, ...[...half].reverse()], [...sides.map((id) => ({ id: id && `${id}'` })), { id: 'roofTop' }, ...[...sides].reverse().map((id) => ({ id }))])
  const [q, r] = paneOf(s, base, roof)
  // The outline is the widest point of the car. When this end is narrower, its own body has a line too.
  const N = g(s, rear ? 'rearWheel.z' : 'frontWheel.z'), M = g(s, 'edge.z'), section = (N: number): XY[] => [[N - g(s, 'sill.in'), FLOOR], [N, g(s, 'edge.y')], [N - g(s, 'shoulder.in'), g(s, 'shoulder.y')]]
  // A part in front hides what is lower behind it.
  let high = -1; const seen = Object.fromEntries(ids.map((k) => { const y = g(s, `${k}.y`), open = y >= high - 0.5; high = Math.max(high, y); return [k, open] }))
  return {
    outline, extra: [], glass: [[[-q.z, q.y], [q.z, q.y], [r.z, r.y], [-r.z, r.y]]],
    lines: [
      ...(W - N > 0.5 ? [1, -1].map((m) => ({ d: section(N).map(([a, c]) => [a * m, c] as XY) })) : []),
      // The bend of the body, behind the wheels.
      ...(W - M > 0.5 ? [1, -1].map((m) => ({ d: section(M).map(([a, c]) => [a * m, c] as XY), id: 'edge.line', thin: true })) : []),
      ...[...ids].sort((a, c) => +seen[a] - +seen[c]).map((k) => { const [z, y] = endPoint(s, k); return { d: [[-z, y], [z, y]] as XY[], id: `${k}.across`, hidden: !seen[k] } }),
      ...pairs(ids.filter((k) => seen[k])).flatMap(([a, c]) => { const [u, v] = [endPoint(s, a), endPoint(s, c)]; return [1, -1].map((m) => ({ d: [[u[0] * m, u[1]], [v[0] * m, v[1]]] as XY[], zone: between(a, c) })) }),
    ],
  }
}
/** The front of the cabin, where the cockpit has to fit. */
export function frontOutline(s: Shape) {
  const W = maxWide(s), [b, t] = [endPoint(s, 'cowl'), endPoint(s, 'roofStart')], top = ['roofStart', 'roof', 'roofEnd'].map((k) => endPoint(s, k)).reduce((m, q) => (q[1] > m[1] ? q : m))
  const half: XY[] = [[W - g(s, 'sill.in'), FLOOR], [W, g(s, 'edge.y')], [W - g(s, 'shoulder.in'), g(s, 'shoulder.y')], b, t, ...(top[1] > t[1] + 0.05 ? [top] : [])], l = [...half.map(([z, y]) => [-z, y] as XY), ...[...half].reverse()]
  return join(l.map((at) => ({ at })), l.slice(1).map(() => ({})))
}
export const draw = (s: Shape, v: ViewId): Drawn => (v === 'side' ? sideView(s) : v === 'top' ? topView(s) : endView(s, v === 'rear'))

// ---- What you can hold ----

export interface Field { key: string; label: string; min: number; max: number; step?: number; unit?: string }
export interface Handle {
  id: string; name: string
  /** Where you can hold it: the side view, and the one view that moves its width. */
  at: Partial<Record<ViewId, (s: Shape) => XY>>
  /** Where it stands in every view that shows it. */
  seen: Partial<Record<ViewId, (s: Shape) => XY>>
  move: (s: Shape, v: ViewId, to: XY) => Record<string, number>
  fields: Field[]
  lights: string[]
}
const X = (k: string): Field => ({ key: `${k}.x`, label: 'Length (X)', min: REACH[k][0], max: REACH[k][1] })
const Y = (k: string): Field => ({ key: `${k}.y`, label: 'Height (Y)', min: REACH[k]?.[2] ?? LIMIT.edge[0], max: REACH[k]?.[3] ?? LIMIT.edge[1] })
const Z = (k: string): Field => ({ key: `${k}.z`, label: 'Width (Z)', min: WIDTHS.small[PART[k]][0], max: WIDTHS.large[PART[k]][1] })

/** One point of the car. The side view moves its length and its height, and `v` is the view that moves its width. */
const point = (id: (typeof OUTLINE)[number], name: string, v: 'top' | 'front' | 'rear'): Handle => {
  const i = OUTLINE.indexOf(id), side = (s: Shape) => p(s, id), top = (s: Shape) => plan(s, id), face = (s: Shape) => endPoint(s, id)
  return {
    id, name, fields: [X(id), Y(id), Z(id)], lights: [OUTLINE_LINES[i - 1], OUTLINE_LINES[i], id, `${id}.across`].filter(Boolean) as string[],
    at: { side, [v]: v === 'top' ? top : face }, seen: { side, top, ...(SEEN.front.includes(id) && { front: face }), ...(SEEN.rear.includes(id) && { rear: face }) },
    move: (_, w, [a, b]) => (w === 'side' ? { [`${id}.x`]: a, [`${id}.y`]: b } : { [`${id}.z`]: w === 'top' ? b : a }),
  }
}
const wheelNode = (id: 'frontWheel' | 'rearWheel', name: string, wheel: string): Handle => { const at = { top: (s: Shape): XY => [g(s, wheel), g(s, `${id}.z`)] }; return { id, name, lights: [id, id === 'frontWheel' ? 'doors.front' : 'doors.rear'], at, seen: at, move: (_, __, [, z]) => ({ [`${id}.z`]: z }), fields: [Z(id)] } }
/** The side of the body, for the whole car. You hold it on the left half of the front view, so it never covers the nodes of the face. */
const body = (out: (s: Shape) => number, high: (s: Shape) => number) => { const front = (s: Shape): XY => [-out(s), high(s)]; return { at: { front }, seen: { front, rear: front } } }
export const HANDLES: Handle[] = [
  point('frontChin', 'Front chin', 'front'), point('frontBumper', 'Front bumper', 'front'), point('nose', 'Nose', 'front'), point('hoodFront', 'Hood front', 'front'), point('hood', 'Hood', 'top'), point('cowl', 'Windshield base', 'top'), point('roofStart', 'Roof start', 'top'), point('roof', 'Roof', 'top'),
  point('roofEnd', 'Roof end', 'top'), point('glassEnd', 'Rear window end', 'top'), point('trunk', 'Trunk', 'top'), point('tailTop', 'Tail top', 'rear'), point('tailCut', 'Tail cut', 'rear'), point('rearBumper', 'Rear bumper', 'rear'), point('rearChin', 'Rear chin', 'rear'),
  wheelNode('frontWheel', 'Body, front', 'wheel.front'), wheelNode('rearWheel', 'Body, rear', 'wheel.rear'),
  { id: 'shoulder', name: 'Shoulder', lights: ['shoulder', "shoulder'", 'shoulder.line'], ...body((s) => maxWide(s) - g(s, 'shoulder.in'), (s) => g(s, 'shoulder.y')), move: (s, _, [z, y]) => ({ 'shoulder.in': maxWide(s) + z, 'shoulder.y': y }), fields: [{ key: 'shoulder.in', label: 'Outward / inward', min: 0, max: LIMIT.shoulderIn }, { ...Y('shoulder'), min: WIDTHS.small.shoulder[0], max: WIDTHS.large.shoulder[1] }] },
  // The front view moves its height. The top view bends the body: how deep, and where.
  { id: 'edge', name: 'Body edge', lights: ['edge', "edge'", 'edge.line', 'doors.front', 'doors.rear'], at: { ...body(maxWide, (s) => g(s, 'edge.y')).at, top: (s) => plan(s, 'edge') }, seen: { ...body(maxWide, (s) => g(s, 'edge.y')).seen, side: (s) => p(s, 'edge'), top: (s) => plan(s, 'edge') }, move: (_, v, [a, b]): Record<string, number> => (v === 'top' ? { 'edge.x': a, 'edge.z': b } : { 'edge.y': b }), fields: [{ key: 'edge.x', label: 'Length (X)', min: 180, max: 540 }, Y('edge'), Z('edge')] },
  { id: 'sill', name: 'Bottom edge', lights: ['sill', "sill'"], ...body((s) => maxWide(s) - g(s, 'sill.in'), () => FLOOR), move: (s, _, [z]) => ({ 'sill.in': maxWide(s) + z }), fields: [{ key: 'sill.in', label: 'Outward / inward', min: 0, max: LIMIT.sillIn }] },
]
export const WINDOW_FIELDS: Field[] = [{ key: 'frontPillar.size', label: 'Front pillar', min: 3, max: 50 }, { key: 'rearPillar.size', label: 'Rear pillar', min: 3, max: 50 }]

const rect = (x0: number, y0: number, x1: number, y1: number): XY[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]
/** Where a node can go in this view: a box in the side view, and a strip in the others, because they move only the width. */
export function roomOf(s: Shape, h: Handle, v: ViewId): XY[] | null {
  if (!h.at[v]) return null
  const wide = maxWide(s)
  if (h.id === 'shoulder') { const [a, b] = WIDTHS[sizeOf(s)].shoulder; return rect(-wide, a, LIMIT.shoulderIn - wide, b) }
  if (h.id === 'edge' && v === 'top') { const [a, b] = bendOf(s), [c, d] = spanOf(s, 'edge'); return rect(a, c, b, d) }
  if (h.id === 'edge') return rect(-wide - 4, LIMIT.edge[0], 4 - wide, LIMIT.edge[1])
  if (h.id === 'sill') return rect(-wide, FLOOR - 4, LIMIT.sillIn - wide, FLOOR + 4)
  if (v === 'side') { const [x0, x1, y0, y1] = boxOf(s, h.id); return rect(x0, y0, x1, y1) }
  const [a, b] = spanOf(s, h.id), [x, y] = h.at[v]!(s)
  return v === 'top' ? rect(x - 4, a, x + 4, b) : rect(a, y - 3, b, y + 3)
}
/** Wheels, the unit of the car: 100 px. */
export const wheels = (px: number) => `${+(px / 100).toFixed(2)}x`
/** The size of the box of a node, as you see it: length × height in the side view, and how far each side moves in the others. */
export function measureOf(s: Shape, h: Handle, v: ViewId): string[] {
  const l = roomOf(s, h, v)
  if (!l) return []
  const size = (i: 0 | 1) => { const q = l.map((a) => a[i]); return Math.max(...q) - Math.min(...q) }, both = `${+(size(0) / 100).toFixed(2)} × ${wheels(size(1))}`
  return [v === 'side' || h.id === 'shoulder' || (h.id === 'edge' && v === 'top') ? both : wheels(size(v === 'top' || h.id === 'edge' ? 1 : 0))]
}
/** The place of a node along the car and its height, to find it in the other views. */
export const placeOf = (s: Shape, h: Handle): { x?: number; y?: number } => ({ x: (h.seen.side ?? h.seen.top)?.(s)[0], y: h.seen.side?.(s)[1] ?? h.seen.front?.(s)[1] })
