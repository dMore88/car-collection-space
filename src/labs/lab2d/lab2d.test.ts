import { describe, expect, it } from 'vitest'
import { BOX_MAX_M, UNIT_M, bodyLength, unitsToM } from '../../core'
import { COUPE_RANGE, COUPE_UNITS, DEFAULT_LINES, LINE_MAX, LINE_PARTS, buildCoupe, coupeChecks, paramsFromUnits, settle, warp, type Lines } from './coupe'
import { FRONT, REAR, cornered } from './endViews'
import { DEFAULT_LIMITS, isSize, readLimits, type ControlKey } from './appLimits'
import { ARCHETYPE_IDS, ARCHETYPE_PRESETS, ARCHETYPES, PRESETS, geometry, labRanges, runChecks, sweep, uniqueness } from './index'
import { outlineY } from './model'
import { REFERENCES } from './references'

describe.each(ARCHETYPE_IDS)('%s', (id) => {
  it('averages 5–10 references', () => {
    expect(REFERENCES[id].length).toBeGreaterThanOrEqual(5)
    expect(REFERENCES[id].length).toBeLessThanOrEqual(10)
  })

  it('preset passes every check', () => {
    const failed = runChecks(id, geometry(id)).filter((c) => !c.pass)
    expect(failed).toEqual([])
  })

  it('signature line holds across every slider combination within lab limits', () => {
    const s = sweep(id, PRESETS[id].params, labRanges(id, unitsToM))
    expect(s.total).toBe(2187)
    expect(s.signatureHolds).toBe(s.total)
  })

  it('does not match any single real car', () => {
    expect(uniqueness(ARCHETYPES[id], PRESETS[id].shape, PRESETS[id].params).pass).toBe(true)
  })
})

describe('ARCHETYPE_PRESETS', () => {
  it('one per archetype, core shape only, inside the box', () => {
    expect(ARCHETYPE_PRESETS.map((p) => p.id)).toEqual(ARCHETYPE_IDS)
    for (const p of ARCHETYPE_PRESETS) {
      expect(Object.keys(p.hardpoints).sort()).toEqual(
        ['beltline', 'cowl', 'frontAxleX', 'frontBumper', 'groundClearance', 'hoodFront', 'rearBumper', 'roofEnd', 'roofStart', 'tailTop', 'wheelDiameter', 'wheelbase'].sort(),
      )
      expect(bodyLength(p.hardpoints)).toBeLessThanOrEqual(BOX_MAX_M.length)
      expect(p.width).toBeLessThanOrEqual(BOX_MAX_M.width)
    }
  })
})

describe('coupe drawing', () => {
  const at = (u: Partial<typeof COUPE_UNITS>, lines: Lines = DEFAULT_LINES) => buildCoupe(paramsFromUnits({ ...COUPE_UNITS, ...u }), lines)
  const broken = (u: Partial<typeof COUPE_UNITS>) => coupeChecks(at(u), BOX_MAX_M).filter((c) => !c.pass).flatMap((c) => c.marks)

  // Every part at both ends, the drawing, and the two steps where blends meet.
  const STOPS = [0, 3, 5, 7, LINE_MAX]
  const allLines: Lines[] = []
  for (const nose of STOPS)
    for (const hood of STOPS)
      for (const windshield of STOPS)
        for (const roof of STOPS) for (const tail of STOPS) for (const corners of [0, LINE_MAX]) allLines.push({ nose, hood, windshield, roof, tail, cut: 5, corners })

  it('default wheel is one unit and every default sits on a step', () => {
    expect(paramsFromUnits(COUPE_UNITS).wheelDiameter).toBeCloseTo(UNIT_M)
    for (const [k, { min, step }] of Object.entries(COUPE_RANGE)) {
      const steps = (COUPE_UNITS[k as keyof typeof COUPE_UNITS] - min) / step
      expect(Math.abs(steps - Math.round(steps))).toBeLessThan(1e-6)
    }
  })

  it('there are 6250 line combinations to try', () => expect(allLines).toHaveLength(6250))

  // One test per nose stop: all of them in one test is close to the time limit on a slow machine.
  it.each(STOPS)('every line combination with nose %i keeps the hardpoints and passes every rule', (nose) => {
    const some = allLines.filter((l) => l.nose === nose)
    expect(some).toHaveLength(6250 / STOPS.length)
    const base = at({}).hardpoints
    for (const lines of some) {
      const g = at({}, lines)
      expect(g.hardpoints).toEqual(base)
      expect(coupeChecks(g, BOX_MAX_M).filter((c) => !c.pass)).toEqual([])
    }
  })

  it.each(Array.from({ length: LINE_MAX + 1 }, (_, i) => i))('stays a coupe at every proportion within lab limits, roof line %i', (roof) => {
    const s = sweep('coupe', PRESETS.coupe.params, labRanges('coupe', unitsToM), 3, { ...DEFAULT_LINES, roof })
    expect(s.signatureHolds).toBe(s.total)
  })

  it('marks the part that breaks a rule', () => {
    expect(broken({ wheelbase: 5.5, rearOverhang: 1.9, frontOverhang: 1.9 })).toEqual(expect.arrayContaining(['length', 'nose', 'tail']))
    expect(broken({ cabinHeight: 0.9, bodyHeight: 0.9 })).toContain('cabin')
    expect(broken({ wheelDiameter: 1.4, bodyHeight: 0.9 })).toContain('arches')
    expect(broken({ cabinHeight: 0.4, rearOverhang: 1.9 })).toContain('roof')
  })
  it('the side window stays inside the outline and follows the windshield', () => {
    for (const windshield of [0, 5, LINE_MAX])
      for (const roof of [0, 5, LINE_MAX])
        for (const cabinHeight of [0.4, 0.55, 0.9]) {
          const g = at({ cabinHeight }, { ...DEFAULT_LINES, windshield, roof })
          for (const p of g.window.slice(1, -1)) expect(outlineY(g.samples, p.x) - p.y).toBeGreaterThan(0.03)
        }
    const heightAt = (windshield: number) => outlineY(at({}, { ...DEFAULT_LINES, windshield }).window, unitsToM(2.75))
    expect(heightAt(LINE_MAX)).toBeGreaterThan(heightAt(0) + 0.01)
  })

  it('cabin width moves the cabin only, and flags a cabin as wide as the body', () => {
    const [a, b] = [warp(at({}).params), warp(at({ cabinWidth: 2.1 }).params)]
    expect(b.z(65, 100)).toBeGreaterThan(a.z(65, 100))
    expect(b.z(93, 50)).toBeCloseTo(a.z(93, 50))
    expect(broken({ cabinWidth: 2.4 })).toEqual(['body', 'cabinWidth', 'doors']) // it also sticks out of the doors and past the shoulder
  })

  it('app limits sit inside the editor range and around the default', () => {
    for (const [k, [min, max]] of Object.entries(DEFAULT_LIMITS) as [ControlKey, readonly [number, number]][]) {
      if (!isSize(k)) continue
      expect(min).toBeGreaterThanOrEqual(COUPE_RANGE[k].min)
      expect(max).toBeLessThanOrEqual(COUPE_RANGE[k].max)
      expect(COUPE_UNITS[k]).toBeGreaterThanOrEqual(min)
      expect(COUPE_UNITS[k]).toBeLessThanOrEqual(max)
    }
  })
  it('every line bends one way only, from straight to curved, with or without the cut', () => {
    // The visible line, read across the part: height for the top lines, reach for nose and tail.
    const reach = (pts: { x: number; y: number }[], y: number, side: 1 | -1) =>
      outlineY(pts.map((p) => ({ x: p.y, y: side * p.x })), y)
    const WOBBLE = 1e-3 // meters: far below a pixel on screen
    for (const cut of [0, 5, LINE_MAX])
      for (const { key } of LINE_PARTS) {
        const read = (v: number) => {
          const g = at({}, { ...DEFAULT_LINES, cut, [key]: v })
          const h = g.hardpoints
          const [a, b] = { nose: [h.frontBumper, h.hoodFront], hood: [h.hoodFront, h.cowl], windshield: [h.cowl, h.roofStart], roof: [h.roofEnd, h.tailTop], tail: [h.rearBumper, h.tailTop] }[key]
          return [0.1, 0.3, 0.5, 0.7, 0.9].map((t) => {
            if (key === 'nose') return reach(g.samples.filter((p) => p.x < h.cowl.x), a.y + (b.y - a.y) * t, -1)
            if (key === 'tail') return reach(g.samples.filter((p) => p.x > h.rearAxleX && p.y <= h.tailTop.y), a.y + (b.y - a.y) * t, 1)
            return outlineY(g.samples, a.x + (b.x - a.x) * t)
          })
        }
        let last = read(0)
        for (let v = 1; v <= LINE_MAX; v++) {
          const now = read(v)
          now.forEach((n, i) => expect(n, `${key} ${v}, cut ${cut}, spot ${i}`).toBeGreaterThanOrEqual(last[i] - WOBBLE))
          last = now
        }
      }
  })

  it('the tail cut goes from none to deep and passes every rule', () => {
    const inset = (cut: number) => at({}, { ...DEFAULT_LINES, cut }).parts.find((p) => p.part === 'tail')!.segments.reduce((m, s) => Math.min(m, s.p0.x, s.p1.x), 9)
    expect(inset(5)).toBeLessThan(inset(0))
    expect(inset(LINE_MAX)).toBeLessThan(inset(5))
    for (let cut = 0; cut <= LINE_MAX; cut++)
      for (let roof = 0; roof <= LINE_MAX; roof++)
        expect(coupeChecks(at({}, { ...DEFAULT_LINES, cut, roof }), BOX_MAX_M).filter((c) => !c.pass)).toEqual([])
  })

  it('overhangs always clear the wheel, and a bigger wheel pushes them out', () => {
    const short = { ...COUPE_UNITS, frontOverhang: 0.7, rearOverhang: 0.7 }
    expect(settle(short)).toMatchObject({ frontOverhang: 0.8, rearOverhang: 0.8 })
    expect(settle({ ...short, wheelDiameter: 1.4 })).toMatchObject({ frontOverhang: 1, rearOverhang: 1 })
    expect(settle(COUPE_UNITS)).toEqual(COUPE_UNITS)
    expect(broken({ rearOverhang: 0.7 })).toEqual(['tail'])
  })

  it('the roof has no bump with a short tail', () => {
    for (const roof of [0, 5, 8, LINE_MAX]) {
      const g = at({ rearOverhang: 0.8, wheelbase: 4.5 }, { ...DEFAULT_LINES, roof })
      expect(coupeChecks(g, BOX_MAX_M).find((c) => c.marks.includes('roof'))!.pass).toBe(true)
    }
  })

  it('saved limits: keeps valid ones, ignores broken ones', () => {
    const l = readLimits({ wheelbase: [3.5, 4.2], width: [3, 2], roof: ['a', 4], cut: [2, 99] })
    expect(l.wheelbase).toEqual([3.5, 4.2])
    expect(l).toMatchObject({ width: DEFAULT_LIMITS.width, roof: DEFAULT_LIMITS.roof, cut: DEFAULT_LIMITS.cut })
    expect(readLimits('nope')).toEqual(DEFAULT_LIMITS)
  })
  it('corners: 5 is the drawing, 0 and 10 differ clearly in the front and rear views', () => {
    const nums = (d: string) => d.match(/-?\d+(\.\d+)?/g)!.map(Number)
    const commands = (d: string) => d.replace(/[^A-Z]/g, '')
    for (const art of [FRONT, REAR])
      for (const shape of [art.body, art.glass]) {
        expect(new Set(shape.map(commands)).size).toBe(1)
        expect(nums(cornered(shape, 5))).toEqual(nums(shape[1]))
        expect(nums(cornered(shape, 0))).toEqual(nums(shape[0]))
        expect(nums(cornered(shape, LINE_MAX))).toEqual(nums(shape[2]))
        const far = nums(shape[0]).reduce((m, v, i) => Math.max(m, Math.abs(v - nums(shape[2])[i])), 0)
        expect(far).toBeGreaterThan(5) // sheet cm
      }
    for (const art of [FRONT, REAR])
      for (let c = 0; c <= LINE_MAX; c++) expect(Math.max(...nums(cornered(art.body, c)).filter((_, i) => i % 2 === 0))).toBeCloseTo(93) // width never changes
  })
  it('rounded corners soften the side view without gaps, inside the car length', () => {
    const drawn = at({})
    const g = at({}, { ...DEFAULT_LINES, corners: LINE_MAX })
    const segs = g.parts.flatMap((p) => p.segments)
    for (let i = 1; i < segs.length; i++) expect(segs[i].p0).toEqual(segs[i - 1].p1)
    const turn = (list: typeof segs) => {
      const dir = (s: (typeof segs)[number], end: boolean) => (end ? Math.atan2(s.p1.y - s.c2.y, s.p1.x - s.c2.x) : Math.atan2(s.c1.y - s.p0.y, s.c1.x - s.p0.x))
      return list.slice(1).reduce((m, s, i) => {
        const d = dir(s, false) - dir(list[i], true)
        return Math.max(m, Math.abs(Math.atan2(Math.sin(d), Math.cos(d))))
      }, 0)
    }
    expect(turn(segs)).toBeLessThan(0.2) // radians per 1.5 cm: no visible kink
    const xs = segs.map((s) => s.p1.x)
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(0)
    expect(Math.min(...xs)).toBeLessThan(0.03)
    expect(Math.max(...xs)).toBeGreaterThan(drawn.hardpoints.length - 0.03)
  })
})
