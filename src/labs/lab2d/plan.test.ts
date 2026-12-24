import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { BOX_MAX_M } from '../../core'
import { DEFAULT_LIMITS, exportLimits } from './appLimits'
import { PLAN_KEYS, isCar, type Car, type PlanKey, type PlanPoint } from './car'
import { checkArchetype } from './checkArchetype'
import { CoupeDrawing } from './CoupeDrawing'
import { COUPE_RANGE, COUPE_UNITS, DEFAULT_LINES, LINE_MAX, buildCoupe, coupeCar, coupeChecks, paramsFromUnits, settle } from './coupe'
import { DEFAULT_TOP, coupeTopView, halfWidthAt, tireCover, type Top, type TopKey } from './plan'
import { coupeViews } from './views'

type Units = typeof COUPE_UNITS
const params = (u: Partial<Units> = {}) => paramsFromUnits(settle({ ...COUPE_UNITS, ...u }))
const car = (u: Partial<Units> = {}, t: Partial<Top> = {}) => coupeCar(params(u), DEFAULT_LINES, { ...DEFAULT_TOP, ...t })
const failed = (c: unknown) => checkArchetype(c).filter((x) => !x.pass).map((x) => x.label)
const move = (c: Car, k: PlanKey, to: Partial<PlanPoint>): Car => ({ ...c, plan: { ...c.plan!, [k]: { ...c.plan![k], ...to } } })
const handed = (c: Car): Car => JSON.parse(JSON.stringify(c, (_, v) => (typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : v)))
const TOP_KEYS = Object.keys(DEFAULT_TOP) as TopKey[]

// The same mixes on every run: every slider at an end, then anywhere.
let seed = 11
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const MIXES = Array.from({ length: 3000 }, (_, i): [Partial<Units>, Top] => {
  const ends = i < 1500
  const pick = (min: number, max: number) => (ends ? (rnd() < 0.5 ? min : max) : min + rnd() * (max - min))
  return [
    Object.fromEntries(Object.entries(COUPE_RANGE).map(([k, { min, max }]) => [k, pick(min, max)])) as Units,
    Object.fromEntries(TOP_KEYS.map((k) => [k, pick(0, LINE_MAX)])) as Top,
  ]
})
/** The mixes run in four parts, so a slow machine finishes each one in time. */
const PARTS = [0, 1, 2, 3]

describe('the coupe from above', () => {
  it('starts as the approved option B', () => {
    const at = (k: PlanKey) => car().plan![k]
    const B = { front: [0.094, 0.517, 2], middle: [1.868, 0.74, 6], rear: [3.979, 0.756, 7] } as const
    for (const k of PLAN_KEYS) {
      expect(at(k).x).toBeCloseTo(B[k][0], 2)
      expect(at(k).z).toBeCloseTo(B[k][1], 2)
      expect(at(k).round).toBe(B[k][2])
    }
    expect(failed(car())).toEqual([])
    expect(failed(handed(car()))).toEqual([])
  })

  it.each(PARTS)('never shows a tire, at any slider mix: %i', (part) => {
    for (const [u, t] of MIXES.slice(part * 750, (part + 1) * 750)) {
      const c = car(u, t)
      expect(tireCover(c, coupeTopView(c).body)).toBeGreaterThanOrEqual(0)
    }
  })

  it.each(PARTS)('is as long and as wide as the other views, at any slider mix: %i', (part) => {
    for (const [u, t] of MIXES.slice(part * 750, (part + 1) * 750)) {
      const c = car(u, t)
      const { body } = coupeTopView(c)
      expect(body[0]).toEqual({ x: 0, z: 0 })
      expect(body[body.length - 1].x).toBeCloseTo(c.points.rearBumper.x, 9)
      expect(Math.max(...body.map((p) => p.z))).toBeCloseTo(c.sizes.bodyWidth / 2, 9)
      // One expect per car: thousands of them are what makes this slow.
      let step = Infinity
      for (let i = 1; i < body.length; i++) step = Math.min(step, body[i].x - body[i - 1].x)
      expect(step).toBeGreaterThan(-1e-9)
      expect(body.every((p) => Number.isFinite(p.x) && p.z >= 0)).toBe(true)
    }
  })

  it('fits the side and front views: cowl, roof start and cabin width', () => {
    const c = car()
    const { cabin, roof, windshield, rearWindow } = coupeTopView(c)
    expect(cabin[0].x).toBe(c.points.cowl.x)
    expect(roof[0].x).toBe(c.points.roofStart.x)
    expect(Math.max(...cabin.map((p) => p.z))).toBeCloseTo(c.sizes.cabinWidth / 2, 2)
    expect(windshield.base[0].z).toBe(0)
    expect(rearWindow.base[0]).toEqual(cabin[cabin.length - 1])
    expect(rearWindow.top[0]).toEqual(roof[roof.length - 1])
  })

  it.each(TOP_KEYS)('%s changes the top view and nothing else', (k) => {
    const [a, b] = [0, LINE_MAX].map((v) => buildCoupe(params(), DEFAULT_LINES, { ...DEFAULT_TOP, [k]: v }))
    expect(a.top.body).not.toEqual(b.top.body)
    expect({ ...a.car, plan: 0, body: 0 }).toEqual({ ...b.car, plan: 0, body: 0 }) // the body anchors go along with the edge
    expect(a.outline).toEqual(b.outline)
  })

  it('in and out moves the edge at the doors', () => {
    const width = (middleZ: number) => halfWidthAt(coupeTopView(car({}, { middleZ })).body, car().plan!.middle.x)
    expect(width(0)).toBeLessThan(width(5))
    expect(width(10)).toBeCloseTo(params().width / 2, 9)
  })

  it('the page draws the same line the 3D Lab reads', () => {
    const g = buildCoupe(params(), DEFAULT_LINES)
    const html = renderToStaticMarkup(createElement(CoupeDrawing, { g, base: g, marks: new Set<never>(), show: { grid: false, base: false, lines: false, hardpoints: false, measures: false }, limits: DEFAULT_LIMITS, active: 'wheelbase', preview: () => g, onPick: () => {}, onNudge: () => {} }))
    const { body, cabin, roof } = coupeTopView(g.car)
    for (const [name, line] of Object.entries({ body, cabin, roof })) {
      const d = html.match(new RegExp(`data-top="${name}" d="M ([^"]+)"`))![1]
      const drawn = d.split(' L ').map((p) => p.split(',').map(Number))
      expect(drawn).toHaveLength(line.length)
      drawn.forEach(([x, y], i) => expect(Math.hypot(x - line[i].x, y + line[i].z)).toBeLessThan(1e-4))
    }
  })

  it('every view has its points, and only the one in use starts lit', () => {
    const g = buildCoupe(params(), DEFAULT_LINES)
    const html = renderToStaticMarkup(createElement(CoupeDrawing, { g, base: g, marks: new Set<never>(), show: { grid: false, base: false, lines: false, hardpoints: false, measures: false }, limits: DEFAULT_LIMITS, active: 'middleRound', preview: () => g, onPick: () => {}, onNudge: () => {} }))
    const views = html.split(/aria-label="(?=[A-Z][a-z]+ view: points")/).slice(1)
    expect(views.map((v) => [v.split(':')[0], v.match(/role="button"/g)!.length])).toEqual([['Side view', 26], ['Top view', 24], ['Front view', 13], ['Rear view', 13]])
    expect([...html.matchAll(/aria-label="([^"]+)" aria-pressed="true"/g)].map((m) => m[1])).toEqual(['W2 Widest line, door', 'W2 Widest line, door'])
  })

  it('leaves coupeViews alone', () => {
    expect(Object.keys(coupeViews(params())).sort()).toEqual(['axles', 'beltline', 'front', 'hardpoints', 'rear', 'side', 'wheel'])
  })
})

describe('checkArchetype, from above', () => {
  it('a coupe needs its top view', () => {
    const { plan: _, ...flat } = car()
    expect(isCar(flat)).toBe(true)
    expect(failed(flat)).toEqual(['It has a top view'])
  })

  it('rejects anchors out of order, wider than the body or far from a coupe', () => {
    const c = car()
    expect(failed(move(c, 'middle', { x: 0.2 }))).toEqual(['Top view points are in order'])
    expect(failed(move(c, 'rear', { x: 5 }))).toEqual(['Top view points are in order'])
    expect(failed(move(c, 'middle', { z: 0.9 }))).toEqual(['Top view points are inside the body width'])
    expect(failed(move(c, 'front', { z: 0.1 }))).toContain('Top view points are in the coupe’s range')
  })

  it('rejects an uncovered tire and a cabin that sticks out', () => {
    const c = car()
    expect(tireCover(c, coupeTopView(c).body.map((p) => ({ ...p, z: p.z * 0.95 })))).toBeLessThan(0)
    expect(failed(car({ cabinWidth: 2.7 }, { middleZ: 0 }))).toContain('Doors wider than the cabin')
  })

  it('accepts every anchor the sliders can make, before and after a JSON trip', () => {
    const own = ['Top view points are in order', 'Top view points are inside the body width', 'Top view points are in the coupe’s range', 'Body covers the tires from above']
    for (const [u, t] of MIXES.slice(0, 1600).filter((_, i) => i % 8 === 0)) expect(failed(handed(car(u, t))).filter((l) => own.includes(l))).toEqual([])
  })

  it('every anchor setting passes on the default car', () => {
    for (const k of TOP_KEYS) for (const v of [0, LINE_MAX]) expect([k, v, coupeChecks(buildCoupe(params(), DEFAULT_LINES, { ...DEFAULT_TOP, [k]: v }), BOX_MAX_M).filter((x) => !x.pass).map((x) => x.label)]).toEqual([k, v, []])
  })

  it('hands the anchor limits over', () => {
    expect(exportLimits({ ...DEFAULT_LIMITS, middleZ: [3, 8] }).plan.middle).toEqual({ z: [3, 8], x: [0, 10], y: [-7, 12], round: [0, 10] })
    expect(Object.keys(exportLimits(DEFAULT_LIMITS).lines)).toEqual(Object.keys(DEFAULT_LINES))
  })
})
