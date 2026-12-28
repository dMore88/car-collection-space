import { describe, expect, it } from 'vitest'
import { crossedLines, groove } from './body'
import { isBody, isLine, isPoint, isSize, isTop, rangeOf, type ControlKey } from './controls'
import { DEFAULT_LINES, buildCoupe, crossedPoints, drawCoupe, paramsFromUnits, settle } from './coupe'
import { DRAWINGS, type DrawnType } from './drawings'
import { ANCHOR_PARTS, anchorControls } from './points'
import { coupeViews } from './views'

const build = (type: DrawnType, k?: ControlKey, v = 0) => {
  const { units, top } = DRAWINGS[type]
  return buildCoupe(
    paramsFromUnits(k && isSize(k) ? settle({ ...units, [k]: v }) : units),
    k && isLine(k) ? { ...DEFAULT_LINES, [k]: v } : DEFAULT_LINES,
    k && isTop(k) ? { ...top, [k]: v } : top,
    k && (isPoint(k) || isBody(k)) ? { [k]: v } : {},
    type,
  )
}
const CONTROLS = [...new Set(ANCHOR_PARTS.flatMap((p) => p.anchors.flatMap((a) => Object.values(anchorControls(a.key)))))] as ControlKey[]
const picture = (g: ReturnType<typeof build>) => JSON.stringify([g.outline, g.top, g.body, g.params])
const muscle = build('muscle')
const { points: p, sizes } = muscle.car

describe('The muscle car’s drawing', () => {
  it('has the shape we approved: long hood, short trunk that kicks up, roof set back', () => {
    const length = muscle.hardpoints.length
    expect((p.cowl.x - p.hoodFront.x) / length).toBeGreaterThan(0.3)
    expect((p.tailTop.x - p.deckStart.x) / length).toBeLessThan(0.18)
    expect(p.tailTop.y).toBeGreaterThan(p.deckStart.y)
    expect(p.roofEnd.y - p.roofStart.y).toBeGreaterThan(0.04)
    expect(muscle.car.archetype).toBe('muscle')
  })
  it('is as big as the approved one: 4.75 × 1.92 × 1.29 m, with 2.82 m between the wheels', () => {
    const h = muscle.hardpoints
    for (const [have, want] of [[h.length, 4.75], [h.width, 1.92], [h.height, 1.29], [sizes.wheelbase, 2.82]]) expect(Math.abs(have - want)).toBeLessThan(0.05)
  })
  it('starts in order, with its body lines apart', () => {
    expect([crossedPoints(muscle.car), crossedLines(muscle.body)]).toEqual([[], []])
    expect(groove(muscle.body)).toBeLessThan(0.02)
  })
  it.each(CONTROLS)('%s works on it as it does on the coupe', (k) => {
    const { min, max } = rangeOf(k)
    // A slider can start at one of its ends, so one of the two is enough.
    const works = (type: DrawnType) => [min, max].some((v) => picture(build(type, k, v)) !== picture(build(type)))
    expect(works('muscle')).toBe(works('coupe'))
    for (const v of [min, max]) expect(picture(build('muscle', k, v))).not.toMatch(/null|NaN/)
  })
  it('comes back the same from its JSON', () => {
    expect(picture(drawCoupe(JSON.parse(JSON.stringify(muscle.car))))).toBe(picture(muscle))
  })
  it('has its own lights and openings in the front and rear views', () => {
    const { units } = DRAWINGS.muscle
    const views = coupeViews(paramsFromUnits(units), DEFAULT_LINES, 'muscle')
    expect(views.front).not.toEqual(coupeViews(paramsFromUnits(units)).front)
    expect(DRAWINGS.muscle.details.filter((d) => d.name.startsWith('taillight'))).toHaveLength(3)
  })
})

it('the coupe keeps the points it had before there was a second car', () => {
  const cm = Object.fromEntries(Object.entries(build('coupe').car.points).map(([k, q]) => [k, [q.x, q.y].map((v) => Math.round(v * 1000) / 10)]))
  expect(cm).toEqual({
    frontChin: [7.1, 17], frontBumper: [0, 50.8], hoodFront: [24, 70.1], cowl: [135.7, 90.4], roofStart: [194.1, 121], roofEnd: [231.2, 126],
    deckStart: [350.7, 102.2], tailTop: [402.6, 95.8], tailCut: [400.8, 85.4], rearBumper: [415.8, 67.4], rearChin: [405.6, 17],
  })
})
