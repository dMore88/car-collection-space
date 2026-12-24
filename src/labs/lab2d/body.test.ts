import { describe, expect, it } from 'vitest'
import { BOX_MAX_M } from '../../core'
import { DEFAULT_LIMITS, exportLimits, rangeOf } from './appLimits'
import { BODY_RANGE, CUTS, ROWS, crossedLines, groove, skinOf, type BodyControl, type BodyEdits } from './body'
import { BODY_KEYS, PLAN_KEYS, isCar, type BodyKey, type Car } from './car'
import { checkArchetype } from './checkArchetype'
import { COUPE_RANGE, COUPE_UNITS, DEFAULT_LINES, buildCoupe, coupeChecks, drawCoupe, moveAnchor, paramsFromUnits, settle, type PointEdits } from './coupe'
import { placeDetails, tips } from './details'
import { DEFAULT_TOP, coupeTopView } from './plan'
import { ANCHOR_LINES, ANCHORS, anchorControls, type AnchorKey } from './points'
import { bodyForLab3D } from './surface'

const build = (e: PointEdits & BodyEdits = {}, u: Partial<typeof COUPE_UNITS> = {}, l = {}, t = {}) =>
  buildCoupe(paramsFromUnits(settle({ ...COUPE_UNITS, ...u })), { ...DEFAULT_LINES, ...l }, { ...DEFAULT_TOP, ...t }, e)
type G = ReturnType<typeof build>
const failed = (g: G) => coupeChecks(g, BOX_MAX_M).filter((c) => !c.pass).map((c) => c.label)
const handed = (c: Car): Car => JSON.parse(JSON.stringify(c, (_, v) => (typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : v)))
const CONTROLS = Object.keys(BODY_RANGE) as BodyControl[]
const row = (name: (typeof ROWS)[number]) => ROWS.indexOf(name)
const at = (g: G, name: (typeof ROWS)[number], cut: (typeof CUTS)[number]) => g.body.grid[CUTS.indexOf(cut)][row(name)]

let seed = 5
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const between = ({ min, max }: { min: number; max: number }) => min + rnd() * (max - min)

describe('the 24 anchors', () => {
  it('have one code each, and every way to move', () => {
    const all = ANCHOR_LINES.flatMap((l) => l.anchors)
    expect(all.map((a) => a.code).join(' ')).toBe('1 2 3 4 5 6 7 8 9 10 11 R1 R2 R3 R4 S1 S2 S3 W1 W2 W3 T1 T2 T3')
    for (const { key } of all) {
      const c = anchorControls(key)
      expect(Object.keys(c)).toEqual(/^\d/.test(ANCHORS[key].code) ? ['x', 'y', 'round'] : ['x', 'y', 'z', 'round'])
      for (const k of Object.values(c)) expect(rangeOf(k).max).toBeGreaterThan(rangeOf(k).min)
    }
    const sliders = (Object.keys(ANCHORS) as AnchorKey[]).flatMap((k) => Object.values(anchorControls(k)))
    expect(new Set(sliders).size).toBe(sliders.length)
  })

  it('leave the default coupe as it was drawn', () => {
    const g = build()
    expect(g.body).toBe(g.plain)
    expect(g.top).toEqual(coupeTopView(g.car))
    expect(failed(g)).toEqual([])
  })

  it.each(BODY_KEYS)('%s moves its own point, and comes back from the JSON', (k: BodyKey) => {
    const base = build().car.body![k]
    for (const [axis, sign] of [['x', 1], ['y', 1], ['z', 1]] as const)
      for (const cm of [BODY_RANGE[`${k}:${axis}`].min, BODY_RANGE[`${k}:${axis}`].max]) {
        const g = build({ [`${k}:${axis}`]: cm })
        expect(g.car.body![k]).toEqual({ ...base, [axis]: base[axis] + (sign * cm) / 100 })
        const { x, y, z } = g.car.body![k]
        const near = Math.min(...g.body.lines.flat().map((p) => Math.hypot(p[0] - x, p[1] - y, p[2] - z)))
        expect(near).toBeLessThan(2e-4) // the line passes there; the point itself is in the grid
        expect(failed(g)).toEqual([])
        const back = drawCoupe(handed(g.car))
        g.body.grid.flat().forEach((p, i) => expect(Math.hypot(...p.map((v, a) => v - back.body.grid.flat()[i][a]))).toBeLessThan(6e-4))
        expect(checkArchetype(handed(g.car)).filter((c) => !c.pass)).toEqual([])
      }
  })

  it('one quick move gives the same car as building it again', () => {
    const start: PointEdits & BodyEdits = { 'cowl:y': 4, 'shoulderRear:z': 4, 'tuckMiddle:z': -5, middleY: 3 }
    for (const k of CONTROLS) {
      const [quick, full] = [moveAnchor(build(start), k, BODY_RANGE[k].max), build({ ...start, [k]: BODY_RANGE[k].max })]
      for (const part of ['car', 'body', 'top', 'window', 'pillarTop', 'params'] as const) expect([k, quick[part]]).toEqual([k, full[part]])
      expect(failed(quick)).toEqual(failed(full))
    }
  })

  it.each(PLAN_KEYS)('%s lifts the widest line, not its width', (k) => {
    const [a, b] = [build(), build({ [`${k}Y`]: 5 })]
    expect(b.car.plan![k].y! - a.car.plan![k].y!).toBeCloseTo(0.05, 9)
    expect(b.top.body).toEqual(a.top.body)
    expect(b.body).not.toBe(b.plain)
  })

  it('Round changes the skin at the anchor and leaves the points alone', () => {
    const [a, b] = [build(), build({ 'shoulderMiddle:round': 0 })]
    expect(b.body.grid).toEqual(a.body.grid)
    expect(skinOf(b.body)).not.toEqual(skinOf(a.body))
  })
})

describe('the 112 points', () => {
  it('use the same measures as the views', () => {
    for (const g of [build(), build({ 'cowl:x': 10, 'tailTop:y': -4 }, { wheelbase: 4.5, width: 3 }, { hood: 8 }, { middleX: 9, rearZ: 2 })]) {
      const { points, plan, body, sizes } = g.car
      for (const [cut, k] of [['hoodFront', 'hoodFront'], ['windshieldBase', 'cowl'], ['roofStart', 'roofStart'], ['roofEnd', 'roofEnd'], ['tailTop', 'tailTop'], ['tailCorner', 'tailCut'], ['tailFace', 'rearBumper']] as const)
        expect(at(g, 'center', cut)).toEqual([points[k].x, points[k].y, 0])
      expect(at(g, 'bottom', 'noseFace')).toEqual([points.frontChin.x, points.frontChin.y, 0])
      for (const [cut, k] of [['noseCorner', 'front'], ['roofStart', 'middle'], ['tailCorner', 'rear']] as const) {
        const p = at(g, 'widest', cut)
        expect(p[0]).toBeCloseTo(plan![k].x, 9)
        expect(Math.abs(p[2] - plan![k].z)).toBeLessThan(0.06) // Round trims the corner itself
      }
      expect(at(g, 'shoulder', 'rearAxle')[1]).toBeCloseTo(body!.shoulderRear.y, 9)
      expect(Math.max(...g.body.lines[row('widest')].map((p) => p[2]))).toBeLessThanOrEqual(sizes.bodyWidth / 2 + 1e-9)
    }
  })

  it('go to the 3D Lab in one order, with arches and details on the body', () => {
    const out = bodyForLab3D(build({ 'shoulderRear:z': 6 }))
    expect(Object.keys(out.rows)).toEqual([...ROWS])
    for (const r of Object.values(out.rows)) for (const list of [r.points, r.sharpAlong, r.sharpAcross]) expect(list).toHaveLength(CUTS.length)
    expect(Object.keys(out.details).sort()).toEqual(['diffuser', 'exhaust', 'grille', 'handle', 'headlight', 'intake', 'plate', 'taillight'])
    expect(JSON.stringify(out)).not.toMatch(/null/)
  })

  it('a lamp sits on the body, in every proportion', () => {
    for (const u of [{}, { width: 3.4 }, { wheelbase: 5.5 }, { frontOverhang: 1.9 }, { cabinWidth: 1.4 }]) {
      const g = build({}, u)
      const rings = skinOf(g.body)
      const closing = tips(g).flatMap((t, i) => rings[i ? rings.length - 1 : 0].flatMap((p) => [0.25, 0.5, 0.75].map((k) => p.map((v, a) => v + (t[a] - v) * k))))
      const skin = [...rings.flat(), ...closing]
      for (const d of placeDetails(g))
        for (const p of d.points.filter((q) => q[2] > 0)) expect([d.name, Math.min(...skin.map((q) => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]))) < 0.1]).toEqual([d.name, true])
    }
  })
})

describe('the two new rules', () => {
  const anySize = () => Object.fromEntries(Object.entries(COUPE_RANGE).map(([k, r]) => [k, between(r)])) as typeof COUPE_UNITS
  const steps = (keys: object) => Object.fromEntries(Object.keys(keys).map((k) => [k, rnd() * 10]))

  it('stay quiet for almost every coupe the other sliders make', () => {
    let [good, stopped] = [0, 0]
    for (let i = 0; i < 1200; i++) {
      const f = failed(build({}, anySize(), steps(DEFAULT_LINES), steps(DEFAULT_TOP)))
      if (f.every((l) => /cross|groove/.test(l))) {
        if (f.length) stopped++
        else good++
      }
    }
    expect(good).toBeGreaterThan(300)
    expect(stopped / (good + stopped)).toBeLessThan(0.02)
  })

  it('stay quiet for almost any mix of the anchors', () => {
    let crossed = 0
    for (let i = 0; i < 400; i++) if (failed(build(Object.fromEntries(CONTROLS.map((k) => [k, between(BODY_RANGE[k])])))).length) crossed++
    expect(crossed).toBeLessThan(12)
  })

  it('catch lines that cross, and a groove', () => {
    const c = build().car
    const put = (k: BodyKey, to: object) => ({ ...c, body: { ...c.body!, [k]: { ...c.body![k], ...to } } })
    const low = drawCoupe(put('shoulderMiddle', { y: 0.5 }))
    expect(crossedLines(low.body)).toContain('shoulder and widest line')
    expect(failed(low)).toContain('Body lines don’t cross')
    expect(coupeChecks(low, BOX_MAX_M).find((x) => x.label === 'Body lines don’t cross')!.marks).toEqual(['body'])
    const g = build()
    const trench = { ...g.body, lines: g.body.lines.map((l, i) => (i === row('tuck') ? l.map(([x, y, z]) => [x, y, z - 0.06] as [number, number, number]) : l)) }
    expect(groove(trench)).toBeGreaterThan(0.02)
    expect(failed({ ...g, body: trench })).toEqual(['No groove above the sill'])
    expect(checkArchetype(put('tuckMiddle', { z: 0.4 })).filter((x) => !x.pass).map((x) => x.label)).toContain('Body points are in the coupe’s range')
  })
})

describe('the car format', () => {
  it('checks the body points when they are there, and works without them', () => {
    const c = build().car
    const { body, ...old } = c
    expect(isCar(c)).toBe(true)
    expect(isCar(old)).toBe(true)
    expect(checkArchetype(old).filter((x) => !x.pass)).toEqual([])
    expect(isCar({ ...c, body: { ...body!, tuckRear: undefined } })).toBe(false)
    expect(isCar({ ...c, body: { ...body!, tuckRear: { ...body!.tuckRear, z: 0 } } })).toBe(false)
  })

  it('hands the limits over', () => {
    const out = exportLimits({ ...DEFAULT_LIMITS, 'shoulderRear:z': [-2, 4] })
    expect(out.body.shoulderRear).toEqual({ x: [-20, 20], y: [-6, 5], z: [-2, 4], round: [0, 10] })
    expect(Object.keys(out.body)).toEqual([...BODY_KEYS])
  })
})
