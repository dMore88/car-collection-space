// The rules of the coupe, read from its map. The same rules and names as before, in pixels.

import { COUPE_RULES, minOverhang, type CoupeCheck } from '../coupe'
import { mToUnits, unitsToM } from '../../../core'
import { WHEEL_PX, faceMesh, minus, trace, type CarMap } from './map'
import type { Sizes } from './shape'
import { reach } from './views'

/** Panels that turn back over themselves. */
export function folded(map: CarMap): string[] {
  const out: string[] = []
  for (const [name, { faces }] of Object.entries(map.panels))
    for (const face of faces) {
      const { points, triangles } = faceMesh(map, name, face)
      const ways = triangles.map(([a, b, c]) => {
        const [u, v] = [minus(points[b], points[a]), minus(points[c], points[a])]
        return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
      })
      const all = [0, 1, 2].map((k) => ways.reduce((s, w) => s + w[k], 0))
      if (ways.some((w) => w[0] * all[0] + w[1] * all[1] + w[2] * all[2] <= 0) && !out.includes(name)) out.push(name)
    }
  return out
}

const px = (units: number) => units * WHEEL_PX
const wheels = (v: number) => `${(v / WHEEL_PX).toFixed(1)} wheels`
const meters = (m: number) => px(mToUnits(m))
const NAME: Record<string, string> = { windowFrame: 'window frame', frontFender: 'front fender', rearFender: 'rear fender', sideWindowFront: 'side window', sideWindowRear: 'side window', sideSill: 'side sill', frontBumper: 'front bumper', rearBumper: 'rear bumper', rearWindow: 'rear window' }

/** All the rules, or only the ones asked for: a slider tries many cars against the few it can fix. */
export function mapChecks(map: CarMap, sizes: Sizes, only?: string[]): CoupeCheck[] {
  const asked = (label: string) => !only || only.includes(label)
  const { points: p, wheels: w, arches: a } = map
  const rising = (axis: 0 | 1, keys: string[]) => keys.filter((k, i) => i > 0 && p[k][axis] <= p[keys[i - 1]][axis])
  const crossed = [
    ...rising(0, ['frontBumper', 'hoodFront', 'cowl', 'roofStart', 'roofTop', 'roofEnd', 'rearWindowEnd', 'tailTop']),
    ...rising(1, ['frontChin', 'frontBumper', 'hoodFront', 'cowl', 'roofStart', 'roofTop']),
    ...rising(1, ['rearChin', 'rearBumper', 'tailCut', 'tailTop']),
    ...(p.frontChin[0] > w.front.x - a.front.radius || p.frontChin[0] < 0 ? ['frontChin'] : []),
    ...(p.rearChin[0] < w.rear.x + a.rear.radius || p.rearChin[0] > p.rearBumper[0] ? ['rearChin'] : []),
    ...(p.tailTop[0] > p.rearBumper[0] ? ['tailTop'] : []),
  ]
  const folds = asked('Panels stay smooth') ? folded(map) : []
  const groove = Math.max(p.sillMiddle[2], p.edgeMiddle[2]) - p.lowMiddle[2] - 12

  // One sweep: it never rises after the roof top, and only dips a little under the straight line to the tail.
  const roof = trace(map, 'center', 'roofTop', 'tailTop')
  const [top, tail] = [p.roofTop, p.tailTop]
  const drop = top[1] - tail[1]
  let [low, rise, dip] = [Infinity, 0, 0]
  for (const [x, y] of roof) {
    rise = Math.max(rise, y - low)
    low = Math.min(low, y)
    dip = Math.max(dip, top[1] - (drop * (x - top[0])) / (tail[0] - top[0]) - y)
  }
  const sweep = rise < 1.5 && dip <= drop * COUPE_RULES.roofDip
  const slope = (Math.atan2(drop, tail[0] - top[0]) * 180) / Math.PI
  const cabin = px(sizes.cabinHeight) / top[1]

  const sides = asked('Body covers the tires from above') ? reach(map, 0) : []
  const near = (x: number, r: number) => sides.filter(([at]) => Math.abs(at - x) <= r)
  const tires = Math.min(...Object.values(w).map((q) => Math.min(...near(q.x, q.radius).map(([, z]) => z)) - q.outer))
  const ledge = Math.min(p.shoulderDoorFront[2] - p.windowFront[2], p.shoulderMiddle[2] - p.beltMiddle[2], p.shoulderDoorRear[2] - p.pillarFoot[2], p.shoulderBehindRear[2] - p.cabinRear[2])
  const line = trace(map, 'center')
  const cover = Math.min(
    ...(['front', 'rear'] as const).map((k) => {
      const archTop = w[k].y + a[k].radius
      const over = Math.min(...line.filter(([x, y]) => Math.abs(x - w[k].x) < a[k].radius * 0.7 && y > w[k].y).map(([, y]) => y))
      return Math.min(over, p[k === 'front' ? 'shoulderFront' : 'shoulderRear'][1]) - archTop
    }),
  )
  const need = px(mToUnits(minOverhang(unitsToM(sizes.wheelDiameter)))) - 1e-6
  const [front, rear] = [px(sizes.frontOverhang), px(sizes.rearOverhang)]
  const door = px(sizes.wheelbase - sizes.wheelDiameter)
  const shoulders = px(sizes.width - sizes.cabinWidth)

  const all: CoupeCheck[] = [
    { kind: 'signature', label: 'Points are in order', marks: crossed.length ? ['nose', 'hood', 'windshield', 'roof', 'tail'] : [], why: 'No point crosses the next one, and the chins stay clear of the wheel arches.', pass: crossed.length === 0, value: crossed.length ? 'crossed' : 'yes' },
    { kind: 'signature', label: 'Panels stay smooth', marks: ['body'], why: 'No panel folds over itself. Two points are too close, or one passed another.', pass: folds.length === 0, value: folds.map((k) => NAME[k] ?? k).join(', ') || 'yes' },
    { kind: 'signature', label: 'No groove above the sill', marks: ['body'], why: 'The body runs into the sill without a trench along the doors.', pass: groove <= 0, value: groove <= 0 ? 'yes' : `${groove.toFixed(0)} px too deep` },
    { kind: 'signature', label: 'Roof falls to the tail in one sweep', marks: ['roof'], why: 'This line is what makes it a coupe. A small lip is fine, a trunk step is not.', pass: sweep, value: sweep ? 'one sweep' : 'step' },
    { kind: 'signature', label: 'Roof slope between 8° and 30°', marks: ['roof'], why: 'Flatter reads as a wagon, steeper reads as a hatchback.', pass: slope >= COUPE_RULES.roofSlope[0] && slope <= COUPE_RULES.roofSlope[1], value: `${slope.toFixed(1)}°` },
    { kind: 'signature', label: 'Low cabin, up to 38% of the height', marks: ['cabin'], why: 'A taller cabin starts to look like a sedan or an SUV.', pass: cabin <= COUPE_RULES.cabinShare, value: `${Math.round(cabin * 100)}%` },
    { kind: 'signature', label: 'Cabin narrower than the body', marks: ['cabinWidth'], why: 'A coupe needs shoulders: at least 0.2 wheels of body on each side of the cabin.', pass: shoulders >= meters(COUPE_RULES.shoulders) - 1e-6, value: `${(shoulders / 2 / WHEEL_PX).toFixed(2)} wheels` },
    { kind: 'signature', label: 'Doors wider than the cabin', marks: ['doors'], why: 'Seen from above, the cabin stays inside the body, with 3 px to spare.', pass: ledge >= 3, value: `${ledge.toFixed(0)} px` },
    { kind: 'wheel', label: 'Body covers the wheels', marks: ['arches'], why: 'The wheel arches need at least 5 px of body above them, or they cut through the hood.', pass: cover >= 5, value: `${cover.toFixed(0)} px` },
    { kind: 'wheel', label: 'Bumpers clear the wheels', marks: [...(front < need ? ['nose' as const] : []), ...(rear < need ? ['tail' as const] : [])], why: 'Each overhang has to hold half a wheel, its arch and a strip of body.', pass: Math.min(front, rear) >= need, value: wheels(Math.min(front, rear)) },
    { kind: 'wheel', label: 'Body sits lower than the wheel tops', marks: ['sill'], why: 'Otherwise the car floats above its wheels.', pass: sizes.rideHeight < sizes.wheelDiameter - 0.08, value: `${px(sizes.wheelDiameter - sizes.rideHeight).toFixed(0)} px` },
    { kind: 'wheel', label: 'Room for a door between the wheels', marks: ['wheels'], why: 'At least 2 wheels of space between the front and rear tire.', pass: door >= 200 - 1e-6, value: wheels(door) },
    { kind: 'wheel', label: 'Body covers the tires from above', marks: ['wheels', 'doors'], why: 'Seen from above, no tire sticks out of the body by more than 1 px.', pass: tires >= -1, value: `${tires.toFixed(1)} px` },
  ]
  return all.filter((c) => asked(c.label))
}
