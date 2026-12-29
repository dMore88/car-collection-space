import { describe, expect, it } from 'vitest'
import { BEND, CARRY, CONTROLS, PARTS, SLIDERS, isSize } from './controls'
import { folded, mapChecks } from './checks'
import { COUPE_MAP } from './coupe'
import { carFile, readCar, writeCar } from './file'
import { minus, trace, type CarMap } from './map'
import { DEFAULT_SETTINGS, RIG_SETTINGS, boundsOf, buildCar, valueOf, withValue, type Settings } from './shape'

const ids = Object.keys(SLIDERS)
const change = (moves: Record<string, number>, from = RIG_SETTINGS) => Object.entries(moves).reduce((s, [id, v]) => withValue(s, id, v), from)
const broken = (s: Settings) => mapChecks(buildCar(s), s.sizes).filter((c) => !c.pass).map((c) => c.label)
const finite = (car: CarMap) => Object.values(car.points).flat().every(Number.isFinite)
/** How far each point went, px. */
const moved = (a: CarMap, b: CarMap) => Object.fromEntries(Object.keys(a.points).map((k) => [k, Math.hypot(...minus(a.points[k], b.points[k]))]))

describe('controls', () => {
  it('every name points at something real', () => {
    for (const c of Object.values(CONTROLS)) expect(COUPE_MAP.points[c.at] ?? COUPE_MAP.places[c.at], c.key).toBeDefined()
    for (const [key, share] of [...Object.entries(CARRY), ...Object.entries(BEND)]) for (const k of Object.keys(share)) expect(COUPE_MAP.points[k], `${key} → ${k}`).toBeDefined()
    for (const key of Object.keys(CARRY)) expect(CONTROLS[key], key).toBeDefined()
    expect(new Set(PARTS.flatMap((p) => p.controls.map((c) => c.key))).size).toBe(PARTS.flatMap((p) => p.controls).length)
  })
})

describe('shape', () => {
  const base = buildCar(RIG_SETTINGS)

  it('starts as the map was drawn, with no broken rule', () => {
    expect(Math.max(...Object.values(moved(base, COUPE_MAP)))).toBeLessThan(0.3)
    for (const [k, v] of Object.entries(COUPE_MAP.lines.center.corners ?? {})) expect(base.lines.center.corners?.[k], k).toBeCloseTo(v)
    expect(broken(RIG_SETTINGS)).toEqual([])
  })

  it('every slider changes the car, both ways', () => {
    for (const id of ids) {
      const { min, max } = boundsOf(RIG_SETTINGS, id)
      const start = valueOf(RIG_SETTINGS, id)
      for (const v of [min, max].filter((x) => x !== start)) {
        const car = buildCar(change({ [id]: v }))
        expect(finite(car), id).toBe(true)
        expect(JSON.stringify(car), `${id} ${v}`).not.toBe(JSON.stringify(base))
      }
    }
  })

  it('no control but the sizes can fold a panel on its own', () => {
    const folds = ids.filter((id) => !isSize(id)).flatMap((id) => {
      const { min, max } = boundsOf(RIG_SETTINGS, id)
      return [min, max].filter((v) => folded(buildCar(change({ [id]: v }))).length).map((v) => `${id} ${v}`)
    })
    expect(folds).toEqual([])
  })

  it('the rear window slides on the roof curve without bending it', () => {
    const car = buildCar(change({ 'roofEnd.along': 34, 'rearWindowEnd.along': -41 }))
    expect(car.points.roofEnd[0]).toBeCloseTo(base.points.roofEnd[0] + 34, 1)
    expect(car.points.rearWindowEnd[0]).toBeCloseTo(base.points.rearWindowEnd[0] - 41, 1)
    const [now, before] = [trace(car, 'center', 'roofTop', 'tailTop'), trace(base, 'center', 'roofTop', 'tailTop')]
    for (const [x, y] of now) {
      const i = Math.max(1, before.findIndex((p) => p[0] >= x))
      const [a, b] = [before[i - 1], before[i]]
      expect(Math.abs(y - (a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0] || 1)))).toBeLessThan(0.8)
    }
    expect(folded(car)).toEqual([])
  })

  it('the rear window never passes its neighbors', () => {
    let s = change({ 'rearWindowEnd.along': -75 })
    s = withValue(s, 'roofEnd.along', boundsOf(s, 'roofEnd.along').max)
    const { points: p } = buildCar(s)
    expect(p.rearWindowEnd[0] - p.roofEnd[0]).toBeGreaterThan(44)
    expect(p.tailTop[0]).toBeGreaterThan(p.rearWindowEnd[0])
  })

  it('wheel arches stay round and the sizes are exact', () => {
    const s = change({ wheelDiameter: 1.2, wheelbase: 4.4, rideHeight: 0.35, width: 2.8, 'lowMiddle.up': 6, 'shoulderFront.up': 5 })
    const car = buildCar(s)
    for (const w of ['front', 'rear'] as const)
      for (const k of car.lines[w === 'front' ? 'archFront' : 'archRear'].points) expect(Math.hypot(car.points[k][0] - car.wheels[w].x, car.points[k][1] - car.wheels[w].y), k).toBeCloseTo(car.arches[w].radius, 1)
    expect(car.wheels.rear.x - car.wheels.front.x).toBeCloseTo(440)
    expect(car.wheels.front.radius).toBeCloseTo(60)
    expect(car.points.sillMiddle[1]).toBeCloseTo(35)
    expect(car.wheels.front.outer).toBeLessThan(140)
  })

  it('what the default shows on the center stays on the center', () => {
    for (const id of ids) for (const [k, p] of Object.entries(buildCar(change({ [id]: boundsOf(RIG_SETTINGS, id).max })).points)) if (COUPE_MAP.points[k][2] === 0) expect(p[2], `${id} ${k}`).toBe(0)
  })

  it('the rules catch every fold a mix of controls makes', () => {
    let seed = 7
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    let clean = 0
    for (let n = 0; n < 80; n++) {
      let s = RIG_SETTINGS
      for (const id of ids.filter(() => random() < 0.25)) {
        const { min, max } = boundsOf(s, id)
        const from = valueOf(s, id)
        const v = from + ((random() < 0.5 ? min : max) - from) * random()
        s = withValue(s, id, isSize(id) ? Math.round(v * 20) / 20 : Math.round(v))
      }
      const car = buildCar(s)
      expect(finite(car)).toBe(true)
      if (!folded(car).length) clean++
      else expect(broken(s)).toContain('Panels stay smooth')
    }
    expect(clean).toBeGreaterThan(60)
  })
})

describe('the default coupe', () => {
  const car = buildCar(DEFAULT_SETTINGS)

  it('is the car made in the workshop', () => {
    // From its car file: the roof, the rear window, the tail and the wheels.
    const made = { roofTop: [374.65, 195, 0], roofEnd: [429.89, 191.69, 0], rearWindowEnd: [554.8, 158.21, 0], rearWindowTop: [439.59, 185.91, 66.79], rearWindowFoot: [527.26, 162.9, 85.11], windowTip: [474.24, 169.07, 73.55], windowRearLow: [458.76, 174.84, 69.45], tailTop: [629, 149.45, 0], tailCut: [627.2, 134.8, 0], shoulderRear: [500, 133.2, 123.58], edgeMiddle: [288.95, 87, 123.5] } as const
    for (const [k, p] of Object.entries(made)) p.forEach((v, i) => expect(car.points[k][i], k).toBeCloseTo(v, 1))
    expect([car.wheels.front.x, car.wheels.rear.x, car.wheels.front.radius].map(Math.round)).toEqual([120, 500, 55])
  })
  it('breaks no rule', () => expect(broken(DEFAULT_SETTINGS)).toEqual([]))
  it('no control but the sizes can fold a panel on its own', () => {
    const folds = ids.filter((id) => !isSize(id)).flatMap((id) => {
      const { min, max } = boundsOf(DEFAULT_SETTINGS, id)
      return [min, max].filter((v) => folded(buildCar(change({ [id]: v }, DEFAULT_SETTINGS))).length).map((v) => `${id} ${v}`)
    })
    expect(folds).toEqual([])
  })
})

describe('car file', () => {
  const s = change({ 'roofEnd.along': 34, 'rearWindowEnd.along': -41, rearOverhang: 1.5, 'tailTop.round': 4 })

  it('comes back as the same car', () => {
    const car = readCar(writeCar(s))
    expect(car).toEqual(carFile(s))
    expect(car.controls).toEqual(s)
    expect(Math.max(...Object.values(moved(car, buildCar(s))))).toBeLessThan(0.02)
    expect(folded(car)).toEqual([])
  })
  it('its controls make the same car again', () => {
    expect(carFile(readCar(writeCar(s)).controls)).toEqual(carFile(s))
  })
  it('says what is wrong with a bad file', () => {
    const edit = (f: (car: Record<string, never>) => void) => {
      const car = JSON.parse(writeCar(s))
      f(car)
      return () => readCar(JSON.stringify(car))
    }
    expect(() => readCar(writeCar(s).slice(0, 500))).toThrow('not complete')
    expect(() => readCar('{}')).toThrow('format')
    expect(edit((c) => delete c.panels)).toThrow('"panels" is missing')
    expect(edit((c) => delete (c.points as Record<string, unknown>).roofEnd)).toThrow('roofEnd')
  })
})
