import { describe, expect, it } from 'vitest'
import { BOX_MAX_M } from '../../core'
import { DEFAULT_LIMITS, exportLimits, rangeOf, readLimits } from './appLimits'
import { POINT_KEYS, type Car, type PointKey } from './car'
import { checkArchetype } from './checkArchetype'
import { COUPE_UNITS, DEFAULT_LINES, LINE_MAX, POINT_RANGE, buildCoupe, coupeChecks, drawCoupe, paramsFromUnits, type PointControl, type PointEdits } from './coupe'
import { DEFAULT_TOP } from './plan'
import { pointControls } from './points'

const build = (edits: PointEdits = {}) => buildCoupe(paramsFromUnits(COUPE_UNITS), DEFAULT_LINES, DEFAULT_TOP, edits)
const broken = (e: PointEdits) => coupeChecks(build(e), BOX_MAX_M).filter((c) => !c.pass).map((c) => c.label)
const MOVES = (Object.keys(POINT_RANGE) as PointControl[]).filter((k) => !k.endsWith(':round'))
const spot = (c: Car, k: PointKey) => c.points[k]

describe('moving one side point', () => {
  it('all eleven points have left/right, up/down and Round', () => {
    expect(POINT_KEYS.map((k) => pointControls(k).length)).toEqual(Array(11).fill(3))
    for (const k of POINT_KEYS) for (const c of pointControls(k)) expect(rangeOf(c).max).toBeGreaterThan(rangeOf(c).min)
    // A measure that has a slider keeps that one slider.
    expect(pointControls('frontBumper')[0]).toBe('frontOverhang')
    expect(pointControls('rearBumper')[0]).toBe('rearOverhang')
    expect(pointControls('roofEnd')).toEqual(['roofEnd:x', 'cabinHeight', 'roofEnd:round'])
  })

  it.each(MOVES)('%s moves that point and no other, and the line follows', (k) => {
    const [name, axis] = k.split(':') as [PointKey, 'x' | 'y']
    const base = build().car
    for (const cm of [POINT_RANGE[k].min, POINT_RANGE[k].max]) {
      const g = build({ [k]: cm })
      for (const p of POINT_KEYS) {
        const want = { ...spot(base, p) }
        if (p === name) want[axis] += cm / 100
        expect(spot(g.car, p)).toEqual(want)
      }
      const { x, y } = spot(g.car, name)
      expect(Math.min(...g.samples.map((q) => Math.hypot(q.x - x, q.y - y)))).toBeLessThan(1e-6)
      expect(g.samples.every((q) => Number.isFinite(q.x) && Number.isFinite(q.y))).toBe(true)
      expect(checkArchetype(g.car).every((c) => c.pass)).toBe(broken({ [k]: cm }).length === 0)
    }
  })

  it('small moves keep it a coupe', () => {
    for (const k of MOVES) for (const cm of [-2, 2]) if (cm >= POINT_RANGE[k].min && cm <= POINT_RANGE[k].max) expect([k, cm, broken({ [k]: cm })]).toEqual([k, cm, []])
  })

  it('a crossed point turns its own part red', () => {
    const crossed = coupeChecks(build({ 'tailTop:x': 14, 'tailTop:y': 14 }), BOX_MAX_M).find((c) => c.label === 'Points are in order')!
    expect(crossed.pass).toBe(false)
    expect(crossed.marks).toEqual(['roof'])
  })

  it('Round changes one corner, and the front and rear views keep theirs', () => {
    const [a, b] = [build(), build({ 'rearChin:round': LINE_MAX })]
    expect(b.car.points.rearChin.round).toBe(LINE_MAX)
    expect(b.outline).not.toEqual(a.outline)
    expect(b.lines).toEqual(a.lines)
    expect(drawCoupe(JSON.parse(JSON.stringify(b.car))).outline).toEqual(b.outline)
  })

  it('limits: saved, read back and handed over per point', () => {
    const l = readLimits({ 'frontChin:x': [-4, 10], 'cowl:y': [-99, 0] })
    expect(l['frontChin:x']).toEqual([-4, 10])
    expect(l['cowl:y']).toEqual(DEFAULT_LIMITS['cowl:y'])
    expect(exportLimits(l).points.frontChin).toEqual({ x: [-4, 10], y: [0, 20], round: [0, 10] })
    expect(exportLimits(l).points.roofEnd).toEqual({ x: [-30, 60], round: [0, 10] })
  })
})
