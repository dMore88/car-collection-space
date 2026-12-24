import { describe, expect, it } from 'vitest'
import { BOX_MAX_M } from '../../core'
import { BODY_RANGE, CUTS, ROWS, crossedLines, groove, skinOf, type BodyControl, type BodyEdits } from './body'
import { BODY_KEYS, PLAN_KEYS, POINT_KEYS, isCar, type BodyKey, type Car } from './car'
import { checkArchetype } from './checkArchetype'
import { COUPE_RANGE, COUPE_UNITS, LENGTH_MAX, DEFAULT_LINES, POINT_RANGE, buildCoupe, coupeChecks, drawCoupe, moveAnchor, paramsFromUnits, restingPoints, settle, sizeRange, stopsOf, type PointEdits } from './coupe'
import { placeDetails, tips } from './details'
import { DEFAULT_TOP, coupeTopView } from './plan'
import { ANCHOR_PARTS, anchorControls, runsForward } from './points'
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

describe('the 35 controls', () => {
  const all = ANCHOR_PARTS.flatMap((p) => p.anchors)

  it('are in the panel once each, by part of the car', () => {
    expect(ANCHOR_PARTS.map((p) => `${p.title}: ${p.anchors.map((a) => a.name).join(' · ')}`)).toEqual([
      'Wheels: Wheelbase · Wheel size',
      'Front: Front chin · Front bumper · Hood front · Nose curve · Hood curve · Body edge, front · Lower body, front',
      'Cabin: Cabin width · Windshield base · Roof start · Roof end · Windshield curve · Roof curve · Windshield, bottom corner · Windshield, top corner · Rear window, top corner · Rear window, bottom corner',
      'Sides: Body width · Body height · Ride height · Shoulder, front wheel · Shoulder, door · Shoulder, rear wheel · Body edge, door · Lower body, door',
      'Rear: Trunk start · Tail top · Tail cut · Rear bumper · Rear chin · Tail curve · Body edge, rear · Lower body, rear',
    ])
    expect(new Set(all.map((a) => a.key)).size).toBe(35)
  })

  it('a size and a curve have one slider, a point has three', () => {
    for (const a of all) {
      const moves = Object.keys(anchorControls(a.key)).join(' ')
      const curve = a.name.endsWith('curve')
      expect([a.name, moves]).toEqual([a.name, curve ? 'bend' : a.key in COUPE_RANGE ? 'size' : 'out up round'])
    }
  })

  it('no slider twice, and none missing but the tail cut, the corners and the side points’ length', () => {
    const sliders = all.flatMap((a) => Object.values(anchorControls(a.key)))
    expect(new Set(sliders).size).toBe(sliders.length)
    const every = [COUPE_RANGE, DEFAULT_LINES, DEFAULT_TOP, POINT_RANGE, BODY_RANGE].flatMap((o) => Object.keys(o))
    expect(every.filter((k) => !(sliders as string[]).includes(k))).toEqual(['cut', 'corners', 'frontX', 'middleX', 'rearX', ...BODY_KEYS.map((k) => `${k}:x`)])
  })

  it('out goes away from the center of the car', () => {
    const base = build()
    const middle = base.car.points.rearBumper.x / 2
    for (const k of POINT_KEYS) {
      const out = anchorControls(k).out!
      if (!(out in POINT_RANGE)) continue
      expect([k, runsForward(out)]).toEqual([k, base.car.points[k].x < middle])
    }
  })
})

describe('the stops', () => {
  // Every point pushed all the way out, on short, narrow, long and wide cars.
  const OUT = Object.fromEntries([...Object.entries(POINT_RANGE), ...Object.entries(BODY_RANGE)].flatMap(([k, r]) => (/:[xz]$/.test(k) ? [[k, runsForward(k as BodyControl) ? r.min : r.max]] : [])))
  const pick = (r: { min: number; max: number }) => Math.round(between(r) * 20) / 20
  const cars = Array.from({ length: 150 }, () => build(OUT, Object.fromEntries(Object.entries(COUPE_RANGE).map(([k, r]) => [k, pick(r)])), {}, { frontZ: rnd() * 10, middleZ: rnd() * 10, rearZ: rnd() * 10 }))

  it('nothing passes the body width or the bumpers, and the cabin stays inside the body', () => {
    for (const g of cars) {
      const { points, sizes } = g.car
      expect(Math.max(...g.body.lines.flat().map((p) => p[2]))).toBeLessThanOrEqual(sizes.bodyWidth / 2 + 1e-9)
      for (const k of POINT_KEYS) {
        expect(points[k].x).toBeGreaterThanOrEqual(-1e-9)
        expect(points[k].x).toBeLessThanOrEqual(points.rearBumper.x + 1e-9)
      }
      expect(sizes.cabinWidth).toBeLessThan(sizes.bodyWidth)
    }
  })

  it('the slider ends where the point stops', () => {
    let short = 0
    for (const g of cars.slice(0, 60)) {
      const rest = restingPoints(g.params)
      for (const [k, v] of Object.entries(OUT) as [BodyControl, number][]) {
        const { min, max } = stopsOf(g, rest, k)
        const to = Math.min(max, Math.max(min, v))
        if (to !== v) short++
        const [key, axis] = k.split(':') as ['tailTop', 'x']
        const own = (POINT_KEYS as readonly string[]).includes(key)
        if (own) expect(g.car.points[key][axis] - rest[key][axis]).toBeCloseTo(to / 100, 9)
        else if (axis === ('z' as string)) expect(moveAnchor(g, k, max).car.body).toEqual(moveAnchor(g, k, max + 5).car.body)
      }
    }
    expect(short).toBeGreaterThan(0)
  })

  it('the car never gets longer than 8 cm at 1:64, and each size slider ends there', () => {
    expect(LENGTH_MAX).toBe(8.1)
    const long = ({ wheelbase, frontOverhang, rearOverhang }: typeof COUPE_UNITS) => wheelbase + frontOverhang + rearOverhang
    let stopped = 0
    for (let i = 0; i < 300; i++) {
      const u = settle(Object.fromEntries(Object.entries(COUPE_RANGE).map(([k, r]) => [k, Math.round(between(r) / r.step) * r.step])) as typeof COUPE_UNITS)
      expect(long(u)).toBeLessThanOrEqual(LENGTH_MAX + 1e-9)
      for (const k of Object.keys(COUPE_RANGE) as (keyof typeof COUPE_RANGE)[]) {
        const { min, max } = sizeRange(u, k)
        expect(max).toBeGreaterThanOrEqual(min)
        expect(max).toBeGreaterThanOrEqual(u[k] - 1e-9)
        if (max < COUPE_RANGE[k].max) stopped++
        // At its end, a slider moves nothing else but the bumpers a bigger wheel pushes out.
        const to = settle({ ...u, [k]: max })
        expect([k, long(to) <= LENGTH_MAX + 1e-9, to.wheelbase]).toEqual([k, true, k === 'wheelbase' ? max : u.wheelbase])
      }
    }
    expect(stopped).toBeGreaterThan(0)
  })

  it('a point waits at the stop and comes back when there is room', () => {
    const short = build({ 'tailTop:x': 12 }, { rearOverhang: 0.8 })
    expect(short.car.points.tailTop.x).toBeLessThanOrEqual(short.car.points.rearBumper.x)
    expect(build({ 'tailTop:x': 12 }).car.points.tailTop.x - build().car.points.tailTop.x).toBeCloseTo(0.12, 9)
  })
})

describe('the body anchors', () => {
  it('trunk start and tail cut make every shape the old tail cut slider made', () => {
    const base = build().car.points
    for (let cut = 0; cut <= 10; cut++) {
      const want = build({}, {}, { cut })
      const moves: PointEdits = {}
      for (const k of ['deckStart', 'tailCut'] as const)
        for (const axis of ['x', 'y'] as const) {
          const cm = (want.car.points[k][axis] - base[k][axis]) * 100
          const { min, max } = POINT_RANGE[`${k}:${axis}`]
          expect(cm).toBeGreaterThanOrEqual(min)
          expect(cm).toBeLessThanOrEqual(max)
          moves[`${k}:${axis}`] = cm
        }
      const got = build(moves).samples
      want.samples.forEach((p, i) => expect(Math.hypot(p.x - got[i].x, p.y - got[i].y)).toBeLessThan(1e-9))
    }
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
    expect(crossedLines(low.body)).toContain('shoulder and body edge')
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
})
