import { describe, expect, it } from 'vitest'
import { BOX_MAX_M } from '../../core'
import { POINT_KEYS, isCar, type Car, type PointKey } from './car'
import { checkArchetype } from './checkArchetype'
import { COUPE_RANGE, COUPE_UNITS, DEFAULT_LINES, LINE_MAX, buildCoupe, coupeCar, coupeChecks, coupeParams, drawCoupe, paramsFromUnits, settle, type Lines } from './coupe'
import { coupeViews } from './views'

type Units = typeof COUPE_UNITS
const params = (u: Partial<Units> = {}) => paramsFromUnits(settle({ ...COUPE_UNITS, ...u }))
const car = (u: Partial<Units> = {}, l: Partial<Lines> = {}) => coupeCar(params(u), { ...DEFAULT_LINES, ...l })
const pass = (c: unknown) => checkArchetype(c).every((x) => x.pass)
const failed = (c: unknown) => checkArchetype(c).filter((x) => !x.pass).map((x) => x.label)
/** What Copy JSON hands over: numbers to 0.1 mm. */
const handed = (c: Car): Car => JSON.parse(JSON.stringify(c, (_, v) => (typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : v)))
const move = (c: Car, k: PointKey, to: Partial<Car['points'][PointKey]>): Car => ({ ...c, points: { ...c.points, [k]: { ...c.points[k], ...to } } })

// Both ends of every slider and line control.
const EXTREMES: [string, Partial<Units>, Partial<Lines>][] = [
  ...Object.entries(COUPE_RANGE).flatMap(([k, { min, max }]) => [min, max].map((v): [string, Partial<Units>, Partial<Lines>] => [`${k} ${v}`, { [k]: v }, {}])),
  ...Object.keys(DEFAULT_LINES).flatMap((k) => [0, LINE_MAX].map((v): [string, Partial<Units>, Partial<Lines>] => [`${k} line ${v}`, {}, { [k]: v }])),
]

const GOLDEN: [string, Partial<Units>, Partial<Lines>, number[]][] = [
  ['default', {}, {}, [0.7566, 0.8417, 0.8941, 1.0887, 1.2412, 1.2494, 1.1781, 1.0732, 0.975]],
  ['wheelbase max', { wheelbase: 5.5 }, {}, [0.7693, 0.8505, 0.9004, 1.1035, 1.2382, 1.2537, 1.1868, 1.0826, 0.9788]],
  ['cabinHeight max', { cabinHeight: 0.9 }, {}, [0.7566, 0.8417, 0.8941, 1.2008, 1.4498, 1.4632, 1.3465, 1.1748, 1.0142]],
  ['rearOverhang max', { rearOverhang: 1.9 }, {}, [0.7648, 0.8512, 0.9032, 1.1521, 1.2581, 1.2312, 1.1528, 1.0505, 0.9692]],
  ['roof 10', {}, { roof: 10 }, [0.7566, 0.8417, 0.8941, 1.0887, 1.2412, 1.2552, 1.2102, 1.1194, 0.999]],
  ['nose 0', {}, { nose: 0 }, [0.757, 0.8419, 0.8942, 1.0892, 1.2413, 1.2494, 1.178, 1.0731, 0.975]],
  ['cut 10', {}, { cut: 10 }, [0.7566, 0.8417, 0.8941, 1.0887, 1.2412, 1.2494, 1.1781, 1.0732, 0.975]],
  ['corners 10', {}, { corners: 10 }, [0.7581, 0.8424, 0.8954, 1.0893, 1.2393, 1.2483, 1.1783, 1.0744, 0.9773]],
  ['corners 0', {}, { corners: 0 }, [0.7563, 0.8416, 0.8941, 1.0885, 1.2412, 1.2494, 1.178, 1.073, 0.9749]],
]

describe('the coupe as a car', () => {
  it('has the eleven points and holds each measure once', () => {
    const c = car()
    expect(Object.keys(c.points)).toEqual([...POINT_KEYS])
    expect(POINT_KEYS).toHaveLength(11)
    expect(Object.keys(c).sort()).toEqual(['archetype', 'body', 'lines', 'plan', 'points', 'schema', 'sizes'])
    expect(c.points.frontBumper.x).toBe(0)
  })

  it.each(EXTREMES)('gives its sliders back and draws the same after a JSON trip: %s', (_, u, l) => {
    const lines = { ...DEFAULT_LINES, ...l }
    const g = buildCoupe(params(u), lines)
    for (const [k, v] of Object.entries(params(u))) expect(coupeParams(g.car)[k as keyof Units]).toBeCloseTo(v, 9)
    for (const [k, v] of Object.entries(lines)) expect(g.lines[k as keyof Lines]).toBeCloseTo(v, 3)

    const back = drawCoupe(handed(g.car))
    expect(back.samples).toHaveLength(g.samples.length)
    back.samples.forEach((p, i) => expect(Math.hypot(p.x - g.samples[i].x, p.y - g.samples[i].y)).toBeLessThan(5e-4))
    const same = (x: typeof g) => coupeChecks(x, BOX_MAX_M).map((c) => c.pass)
    expect(same(back)).toEqual(same(g))
  })

  // Heights of the side outline before the coupe moved to points, every tenth of its length.
  it.each(GOLDEN)('still draws the coupe it always drew: %s', (_, u, l, tops) => {
    const { profile } = coupeViews(params(u), { ...DEFAULT_LINES, ...l }).side.full
    tops.forEach((y, i) => expect(Math.abs(profile[24 * (i + 1)].top - y)).toBeLessThan(5e-4))
  })

  it('the outline goes through a moved point, and only its neighbors follow', () => {
    const c = car({}, { corners: 0 })
    const { x, y } = c.points.tailTop
    const g = drawCoupe(move(c, 'tailTop', { x: x - 0.05, y: y + 0.06 }))
    expect(Math.min(...g.samples.map((p) => Math.hypot(p.x - x + 0.05, p.y - y - 0.06)))).toBeLessThan(1e-6)
    const before = drawCoupe(c).samples
    g.samples.forEach((p, i) => {
      if (before[i].x < c.points.roofEnd.x || before[i].y < c.points.rearBumper.y) expect(Math.hypot(p.x - before[i].x, p.y - before[i].y)).toBeLessThan(1e-9)
    })
  })

  it('one point can be softer than the rest', () => {
    const c = car({}, { corners: 0 })
    const near = (g: ReturnType<typeof drawCoupe>, k: PointKey) => Math.min(...g.parts.flatMap((p) => p.segments).map((s) => Math.hypot(s.p1.x - c.points[k].x, s.p1.y - c.points[k].y)))
    const soft = drawCoupe(move(c, 'rearChin', { round: LINE_MAX }))
    expect(near(soft, 'rearChin')).toBeGreaterThan(0.015)
    expect(near(soft, 'hoodFront')).toBeLessThan(0.012)
  })

  it('front and rear views share one outline at the cabin base', () => {
    for (const [, u, l] of EXTREMES) {
      const v = coupeViews(params(u), { ...DEFAULT_LINES, ...l })
      const base = (half: { z: number; y: number }[]) => Math.max(...half.map((p) => p.z))
      expect(Math.abs(base(v.front.cabin) - base(v.rear.cabin))).toBeLessThan(0.005)
    }
  })
})

describe('checkArchetype', () => {
  it('passes the default coupe, before and after a JSON trip', () => {
    expect(failed(car())).toEqual([])
    expect(failed(handed(car()))).toEqual([])
  })

  it('agrees with the page at every extreme', () => {
    for (const [, u, l] of EXTREMES) {
      const c = car(u, l)
      expect(pass(handed(c))).toBe(coupeChecks(drawCoupe(c), BOX_MAX_M).every((x) => x.pass))
    }
  })

  it('rejects anything that is not a whole car', () => {
    const c = car()
    const { tailCut: _, ...points } = c.points
    for (const bad of [null, 'coupe', {}, { ...c, schema: 1 }, { ...c, archetype: 'boat' }, { ...c, points }, { ...c, sizes: { ...c.sizes, wheelbase: 'long' } }, move(c, 'cowl', { x: NaN })]) {
      expect(isCar(bad)).toBe(false)
      expect(pass(bad)).toBe(false)
    }
  })

  it('rejects a random car: crossed points, sizes out of range, broken rules', () => {
    const c = car()
    expect(failed(move(c, 'roofEnd', { x: c.points.cowl.x }))).toEqual(['Points are in order'])
    expect(failed(move(c, 'tailTop', { x: c.points.roofEnd.x }))).toEqual(['Points are in order'])
    expect(failed({ ...c, sizes: { ...c.sizes, bodyWidth: 3 } })).toContain('Sizes are in the coupe’s range')
    expect(failed(car({ cabinWidth: 2.4 }))).toContain('Cabin narrower than the body')
  })

  it('has no rules for Muscle and SUV yet, so it does not let them through', () => {
    expect(failed({ ...car(), archetype: 'muscle' })).toEqual(['Rules for muscle'])
    expect(failed({ ...car(), archetype: 'suv' })).toEqual(['Rules for suv'])
  })
})
