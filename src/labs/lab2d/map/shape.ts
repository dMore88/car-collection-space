// From the controls to a car: the default map with its points somewhere else. The names, the lines
// and the panels never change, so 2D and 3D always talk about the same points.

import { settle, sizeRange } from '../coupe'
import { COUPE_UNITS } from '../drawings/coupe'
import { BEND, CARRY, CONTROLS, SLIDERS, isSize, type SizeKey } from './controls'
import { COUPE_MAP } from './coupe'
import { WHEEL_PX, trace, type CarMap, type Line, type Wheel, type XYZ } from './map'

export type Sizes = Record<SizeKey, number>
/** What someone changed: the sizes, in wheels, and every other slider that left its start. */
export interface Settings {
  sizes: Sizes
  moves: Readonly<Record<string, number>>
}
/** The map as it was drawn, before any slider. The sliders count from here. */
export const RIG_SETTINGS: Settings = { sizes: COUPE_UNITS, moves: {} }
/** The default coupe: made in the workshop, from its car file. */
export const DEFAULT_SETTINGS: Settings = {
  sizes: { wheelbase: 3.8, frontOverhang: 1.2, rearOverhang: 1.4, rideHeight: 0.25, bodyHeight: 1.2, cabinHeight: 0.5, width: 2.7, cabinWidth: 2.1, wheelDiameter: 1.1 },
  moves: {
    'roofTop.along': 20, 'roof.bend': 8, 'windshieldFoot.out': 6, 'windowTip.along': 24,
    'rearWindowEnd.along': -46, 'rearWindowEnd.up': -4, 'rearWindowTop.out': 6, 'rearWindowTop.along': -9,
    'shoulderRear.out': 3, 'shoulderRear.up': 3, 'edgeMiddle.out': 7,
    'tailTop.out': 10, 'tailTop.up': -2, 'tailCut.out': 7,
  },
}

export const valueOf = ({ sizes, moves }: Settings, id: string) => (isSize(id) ? sizes[id] : (moves[id] ?? SLIDERS[id].start))
export function withValue({ sizes, moves }: Settings, id: string, v: number): Settings {
  if (isSize(id)) return { sizes: settle({ ...sizes, [id]: v }), moves }
  const { [id]: _, ...rest } = moves
  return { sizes, moves: v === SLIDERS[id].start ? rest : { ...rest, [id]: v } }
}

const MAP = COUPE_MAP
type Vec = [number, number, number]
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))
/** 0 before a, 1 after b, smooth between them. */
const ease = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}
/** Straight pieces between pairs of places. */
const through = (from: readonly number[], to: readonly number[]) => (v: number) => {
  let i = 1
  while (i < from.length - 1 && v > from[i]) i++
  return lerp(to[i - 1], to[i], (v - from[i - 1]) / (from[i] - from[i - 1]))
}

// ── The default car, measured once ───────────────────────────────────────

const RIDE = 25
const BELT = 145
const TOP = MAP.points.roofTop[1]
const LENGTH = MAP.points.rearBumper[0]
const TIRE = MAP.wheels.front.outer - MAP.wheels.front.inner
const WELL = MAP.wheels.front.inner - MAP.arches.front.inner
const ARCH_GAP = MAP.arches.front.radius - MAP.wheels.front.radius
const ARCHES: [Wheel, string[]][] = [['front', [...MAP.lines.archFront.points]], ['rear', [...MAP.lines.archRear.points]]]

/** Highest line of the car, from the roof top to the tail. The roof and the rear window slide on it. */
const ROOFLINE = trace(MAP, 'center', 'roofTop', 'tailTop')
const readAt = (line: readonly XYZ[] | readonly Vec[], x: number) => {
  let i = 1
  while (i < line.length - 1 && line[i][0] < x) i++
  const [a, b] = [line[i - 1], line[i]]
  return lerp(a[1], b[1], (x - a[0]) / (b[0] - a[0] || 1))
}
/** How far under the roofline a point of the side sits. */
const under = (k: string) => readAt(ROOFLINE, MAP.points[k][0]) - MAP.points[k][1]
const between = (k: string, a: string, b: string, axis: 0 | 2) => (MAP.points[k][axis] - MAP.points[a][axis]) / (MAP.points[b][axis] - MAP.points[a][axis])
const WINDOW = ['windowFrontLow', 'windowFrontHigh', 'windowFrontTop', 'windowRise', 'windowTop', 'pillarTop', 'windowRear', 'windowRearLow', 'windowTip']

// ── Sizes ────────────────────────────────────────────────────────────────

/** Stretches the whole car to its sizes. The wheels stay round, and the body around them follows. */
function stretch(sizes: Sizes) {
  const px = Object.fromEntries(Object.entries(sizes).map(([k, v]) => [k, v * WHEEL_PX])) as Sizes
  const base = Object.fromEntries(Object.entries(COUPE_UNITS).map(([k, v]) => [k, v * WHEEL_PX])) as Sizes
  const front = px.frontOverhang
  const rear = front + px.wheelbase
  const end = rear + px.rearOverhang
  const arch = px.wheelDiameter / 2 + ARCH_GAP
  const [f0, r0, a0] = [base.frontOverhang, base.frontOverhang + base.wheelbase, base.wheelDiameter / 2 + ARCH_GAP]
  const high = through([0, f0, r0, LENGTH], [0, front, rear, end])
  // Beside the wheels, a bigger arch pushes the body in front of it and behind it.
  const low = through([0, f0 - a0, f0 + a0, r0 - a0, r0 + a0, LENGTH], [0, front - arch, front + arch, rear - arch, rear + arch, end])
  const height = through([0, RIDE, BELT, TOP], [px.rideHeight - RIDE, px.rideHeight, px.rideHeight + px.bodyHeight, px.rideHeight + px.bodyHeight + px.cabinHeight])
  const body = px.width / base.width
  const cabin = px.cabinWidth / base.cabinWidth
  const at = ([x, y, z]: XYZ): Vec => {
    // The hood and the trunk go with the body, and only what stands between them with the cabin.
    const inCabin = ease(128, BELT, y) * ease(130, 215, x) * (1 - ease(590, 640, x))
    return [lerp(low(x), high(x), ease(108, 135, y)), height(y), z * lerp(body, cabin, inCabin)]
  }
  const radius = px.wheelDiameter / 2
  const outer = MAP.wheels.front.outer * body
  const inner = outer - (TIRE * px.wheelDiameter) / base.wheelDiameter
  const wheel = (x: number) => ({ x, y: radius, radius, inner, outer })
  return {
    at,
    wheels: { front: wheel(front), rear: wheel(rear) },
    arches: { front: { ...MAP.arches.front, radius: arch, inner: inner - WELL }, rear: { ...MAP.arches.rear, radius: arch, inner: inner - WELL } },
  }
}

// ── The car ──────────────────────────────────────────────────────────────

/** Room that always stays between the roof top, the rear window and the tail, px. */
const ROOM = { roof: 35, window: 45, trunk: 9 }

export function buildCar(settings: Settings): CarMap {
  const { at, wheels, arches } = stretch(settings.sizes)
  const get = (id: string) => valueOf(settings, id)
  const move = (key: string, m: 'along' | 'out' | 'up') => settings.moves[`${key}.${m}`] ?? 0
  const plain = Object.fromEntries(Object.entries(MAP.points).map(([k, p]) => [k, at(p)])) as Record<string, Vec>
  const P = Object.fromEntries(Object.entries(plain).map(([k, p]) => [k, [...p]])) as Record<string, Vec>

  // Each control takes its neighbors along. On the center line, out runs along the car.
  for (const [key, carry] of Object.entries(CARRY)) {
    const beside = MAP.points[CONTROLS[key].at][2] > 0
    const [along, out, up] = [move(key, 'along'), move(key, 'out'), move(key, 'up')]
    if (!along && !out && !up) continue
    for (const [k, share] of Object.entries(carry)) {
      P[k][0] += (beside ? along : along + out) * share
      P[k][1] += up * share
      if (beside) P[k][2] += out * share
    }
  }
  for (const [key, carry] of Object.entries(BEND)) for (const [k, [x, y]] of Object.entries(carry)) {
    P[k][0] += (get(`${key}.bend`) - 5) * x
    P[k][1] += (get(`${key}.bend`) - 5) * y
  }

  // The roofline: first its own shape, then the two ends of the rear window slide on it.
  const [from, to] = [plain.roofTop, plain.tailTop]
  const span = to[0] - from[0]
  const shifted = ROOFLINE.map(at).map(([x, y]): Vec => {
    const t = (x - from[0]) / span
    return [x + lerp(P.roofTop[0] - from[0], P.tailTop[0] - to[0], t), y + ease(0.6, 1, t) * (P.tailTop[1] - to[1]) + (get('roof.bend') - 5) * 1.4 * Math.sin(Math.PI * t) ** 1.5, 0]
  })
  const start = clamp(plain.roofEnd[0] + move('roofEnd', 'along'), P.roofTop[0] + ROOM.roof, P.tailTop[0] - ROOM.trunk - ROOM.window)
  const end = clamp(plain.rearWindowEnd[0] + move('rearWindowEnd', 'along'), start + ROOM.window, P.tailTop[0] - ROOM.trunk)
  const [up0, up1] = [move('roofEnd', 'up'), move('rearWindowEnd', 'up')]
  const lift = (x: number) => (x <= start ? up0 * ease(P.roofTop[0], start, x) : x <= end ? lerp(up0, up1, ease(start, end, x)) : up1 * (1 - ease(end, P.tailTop[0], x)))
  const roofline = shifted.map(([x, y]): Vec => [x, y + lift(x), 0])
  const roofAt = (x: number) => readAt(roofline, x)
  const onRoof = (k: string, x: number) => (P[k] = [x, roofAt(x), 0])
  onRoof('roofRear', lerp(P.roofTop[0], start, 0.5))
  onRoof('roofEnd', start)
  onRoof('rearWindowHigh', lerp(start, end, 1 / 3))
  onRoof('rearWindowLow', lerp(start, end, 2 / 3))
  onRoof('rearWindowEnd', end)
  onRoof('trunkMiddle', lerp(end, P.tailTop[0], 0.5))

  // The edges of the roof and of the rear window keep their distance under it.
  const share = (P.roofTop[1] - (settings.sizes.rideHeight + settings.sizes.bodyHeight) * WHEEL_PX) / (TOP - BELT)
  const put = (k: string, x: number, z: number, up: number) => (P[k] = [x, roofAt(x) - under(k) * Math.min(1.3, share) + up, z])
  const corner = (k: string, center: number, name: string) => put(k, center + (MAP.points[k][0] - MAP.points[name][0]) + move(k, 'along'), plain[k][2] + move(k, 'out'), move(k, 'up'))
  const top = corner('rearWindowTop', start, 'roofEnd')
  // A short rear window has a flatter lower edge, so its corners never pass each other.
  const bow = (MAP.points.rearWindowEnd[0] - MAP.points.rearWindowFoot[0]) * clamp((end - start) / 174.6, 0.45, 1)
  const foot = put('rearWindowFoot', Math.max(top[0] + 25, end - bow + move('rearWindowFoot', 'along')), plain.rearWindowFoot[2] + move('rearWindowFoot', 'out'), move('rearWindowFoot', 'up'))
  const [topUp, footUp] = [move('rearWindowTop', 'up'), move('rearWindowFoot', 'up')]
  const mid = between('rearWindowSide', 'rearWindowTop', 'rearWindowFoot', 0)
  put('rearWindowSide', lerp(top[0], foot[0], mid), lerp(top[2], foot[2], between('rearWindowSide', 'rearWindowTop', 'rearWindowFoot', 2)), lerp(topUp, footUp, mid))
  put('rearWindowHeader', lerp(start, top[0], between('rearWindowHeader', 'roofEnd', 'rearWindowTop', 0)), top[2] * between('rearWindowHeader', 'roofEnd', 'rearWindowTop', 2), topUp * 0.4)
  put('rearWindowBase', lerp(end, foot[0], between('rearWindowBase', 'rearWindowEnd', 'rearWindowFoot', 0)), foot[2] * between('rearWindowBase', 'rearWindowEnd', 'rearWindowFoot', 2), footUp * 0.4)
  for (const k of ['roofSideMiddle', 'roofSideRear']) {
    const t = between(k, 'roofSide', 'rearWindowTop', 0)
    const drop = plain.roofSide[1] - P.roofSide[1]
    put(k, lerp(P.roofSide[0], top[0], t), lerp(P.roofSide[2], top[2], t), lerp(-drop, topUp, t))
  }

  // The side window goes up and down with the roof above it.
  const tip = [clamp(move('windowTip', 'along'), -60, Math.min(foot[0] - 34, P.rearWindowSide[0] - 10) - plain.windowTip[0]), move('windowTip', 'up')]
  for (const [k, w] of [['windowTip', 1], ['windowRearLow', 0.75], ['windowRear', 0.3]] as const) {
    P[k][0] += tip[0] * w
    P[k][1] += tip[1] * w
  }
  P.windowEnd[0] += tip[0]
  const plainRoof = ROOFLINE.map(at)
  for (const k of ['windowTop', 'pillarTop', 'windowRear', 'windowRearLow', 'windowTip']) {
    if (plain[k][0] < P.roofTop[0]) continue
    // Moved along the car, the window also has to stay as far under the roof as it was.
    P[k][1] += (roofAt(P[k][0]) - readAt(plainRoof, plain[k][0])) * (k === 'windowTip' ? 0.8 : 1)
  }
  const thick = get('pillar.size')
  if (thick) {
    const line = WINDOW.map((k) => P[k])
    const inward = line.map((_, i) => {
      const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]]
      const l = Math.hypot(b[0] - a[0], b[1] - a[1])
      return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]
    })
    WINDOW.forEach((k, i) => {
      const w = k === 'windowTip' ? 0.4 : 1
      P[k][0] += inward[i][0] * thick * w
      P[k][1] += inward[i][1] * thick * w
    })
    P.windowFront[0] += thick * 0.9
  }
  // The side leans in: what goes up also goes in, and the other way around.
  for (const k of WINDOW) P[k][2] -= (P[k][1] - plain[k][1]) * 0.6
  for (const k of ['windowEnd']) P[k][1] = lerp(P.pillarFoot[1], plain.windowEnd[1], clamp((P[k][0] - P.pillarFoot[0]) / (plain[k][0] - plain.pillarFoot[0]), 0, 1.4))

  // The end of the cabin stays under the corner of the rear window, on the line below the side window.
  const x = foot[0] - 1.3
  P.cabinRear = [x, plain.cabinRear[1] + (plain.cabinRear[0] - x) * 0.025, Math.max(plain.cabinRear[2] + (plain.cabinRear[0] - x) * 0.03, foot[2] + 4)]

  // Wheel arches are part of a circle, and the floor starts where they end.
  for (const [w, names] of ARCHES) {
    const { x: cx, y: cy } = wheels[w]
    const { radius } = arches[w]
    const top0 = MAP.wheels[w].y + MAP.arches[w].radius
    for (const k of names) {
      const y0 = MAP.points[k][1]
      const sill = y0 === RIDE
      const y = sill ? P[k][1] : clamp(P[k][1], settings.sizes.rideHeight * WHEEL_PX + (y0 - RIDE) * 0.4, cy + radius - (top0 - y0) * 0.5)
      if (y0 > top0 - 0.01) P[k] = [cx, cy + radius, P[k][2]]
      else P[k] = [cx + Math.sign(MAP.points[k][0] - MAP.wheels[w].x) * Math.sqrt(Math.max(0, radius ** 2 - (y - cy) ** 2)), y, P[k][2]]
    }
  }
  for (const [floor, well, sill] of [['floorFront', 'wellFront', 'sillFrontArch'], ['floorBehindFront', 'wellBehindFront', 'sillBehindFront'], ['floorRear', 'wellRear', 'sillRearArch'], ['floorBehindRear', 'wellBehindRear', 'sillBehindRear']]) {
    P[floor] = [P[sill][0], P[sill][1], 0]
    P[well] = [P[sill][0], P[sill][1], arches.front.inner]
  }

  // Lamps, plate, handle and mirror ride on the body: they move with the points around them.
  const follow = (p: XYZ, near: string[]): Vec => {
    const q = at(p)
    const close = near.map((k) => ({ k, d: Math.hypot(p[0] - MAP.points[k][0], p[1] - MAP.points[k][1], p[2] - MAP.points[k][2]) + 0.5 })).sort((a, b) => a.d - b.d).slice(0, 5)
    const all = close.reduce((s, c) => s + 1 / c.d ** 2, 0)
    for (const { k, d } of close) for (const i of [0, 1, 2] as const) q[i] += ((P[k][i] - plain[k][i]) / d ** 2) / all
    if (p[2] === 0) q[2] = 0
    return q
  }
  const pointsOf = (panels: readonly string[]) => [...new Set(panels.flatMap((n) => MAP.panels[n].faces.flat(2)))]
  const round = Math.max(0, get('car.round') - 5) * 2
  const openings = Object.fromEntries(Object.entries(MAP.openings).map(([k, o]) => {
    const near = pointsOf(o.panels)
    return [k, { ...o, points: o.points.map((p) => follow(p, near)), round }]
  }))
  const foot0 = follow(MAP.mirror.foot, ['windowFront', 'beltMiddle', 'windowFrontLow'])
  const shift = foot0.map((v, i) => v - MAP.mirror.foot[i])
  const carry = (p: XYZ) => p.map((v, i) => v + shift[i]) as unknown as XYZ

  return {
    ...MAP,
    points: P,
    lines: { ...MAP.lines, center: rounded(MAP.lines.center, get) },
    openings,
    wheels,
    arches,
    mirror: { foot: foot0, near: MAP.mirror.near.map(carry), far: MAP.mirror.far.map(carry) },
    places: { ...MAP.places, frontWheel: { at: [wheels.front.x, wheels.front.y, (wheels.front.inner + wheels.front.outer) / 2] }, rearWheel: { at: [wheels.rear.x, wheels.rear.y, (wheels.rear.inner + wheels.rear.outer) / 2] } },
  }
}

/** The center line with the corners the sliders ask for. */
function rounded(line: Line, get: (id: string) => number): Line {
  const car = get('car.round')
  const all = (soft: number) => (car > 5 ? lerp(soft, 10, (car - 5) / 5) : (soft * car) / 5)
  const own = Object.values(CONTROLS).flatMap((c) => c.sliders.filter((s) => s.move === 'round').map((s) => [c.at, 1 - get(s.id) / 10] as const))
  const corners = Object.entries({ ...line.corners, ...Object.fromEntries(own) }).map(([k, sharp]) => [k, 1 - all((1 - sharp) * 10) / 10] as const)
  return { ...line, corners: Object.fromEntries(corners.filter(([, v]) => v > 1e-9)) }
}

/** How far a slider goes on this car: sizes stop at the limits of the car, and the rear window at its neighbors. */
export function boundsOf(settings: Settings, id: string): { min: number; max: number; step: number } {
  const { min, max, step } = SLIDERS[id]
  if (isSize(id)) return sizeRange(settings.sizes, id)
  const still = { sizes: settings.sizes, moves: { ...settings.moves, 'roofEnd.along': 0, 'rearWindowEnd.along': 0 } }
  if (id !== 'roofEnd.along' && id !== 'rearWindowEnd.along') return { min, max, step }
  const { points } = buildCar(still)
  const here = buildCar(settings).points
  const from = stretch(settings.sizes).at(MAP.points[id === 'roofEnd.along' ? 'roofEnd' : 'rearWindowEnd'])[0]
  const [low, high] = id === 'roofEnd.along' ? [points.roofTop[0] + ROOM.roof, here.rearWindowEnd[0] - ROOM.window] : [here.roofEnd[0] + ROOM.window, points.tailTop[0] - ROOM.trunk]
  return { min: Math.min(0, Math.max(min, Math.ceil(low - from))), max: Math.max(0, Math.min(max, Math.floor(high - from))), step }
}
