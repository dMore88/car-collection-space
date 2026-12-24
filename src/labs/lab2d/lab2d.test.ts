import { describe, expect, it } from 'vitest'
import { BOX_MAX_M, UNIT_M, bodyLength, unitsToM } from '../../core'
import { COUPE_RANGE, COUPE_UNITS, DEFAULT_LINES, LINE_MAX, buildCoupe, coupeChecks, paramsFromUnits, warp, type Lines } from './coupe'
import { APP_LIMITS } from './appLimits'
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
        for (const roof of STOPS) for (const tail of STOPS) for (const corners of [0, LINE_MAX]) allLines.push({ nose, hood, windshield, roof, tail, corners })

  it('default wheel is one unit and every default sits on a step', () => {
    expect(paramsFromUnits(COUPE_UNITS).wheelDiameter).toBeCloseTo(UNIT_M)
    for (const [k, { min, step }] of Object.entries(COUPE_RANGE)) {
      const steps = (COUPE_UNITS[k as keyof typeof COUPE_UNITS] - min) / step
      expect(Math.abs(steps - Math.round(steps))).toBeLessThan(1e-6)
    }
  })

  it('6250 line combinations keep the hardpoints and pass every rule', () => {
    expect(allLines).toHaveLength(6250)
    const base = at({}).hardpoints
    for (const lines of allLines) {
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
    expect(broken({ cabinWidth: 2.4 })).toEqual(['cabinWidth'])
  })

  it('app limits sit inside the editor range and around the default', () => {
    for (const [k, [min, max]] of Object.entries(APP_LIMITS.sizes) as [keyof typeof COUPE_UNITS, readonly [number, number]][]) {
      expect(min).toBeGreaterThanOrEqual(COUPE_RANGE[k].min)
      expect(max).toBeLessThanOrEqual(COUPE_RANGE[k].max)
      expect(COUPE_UNITS[k]).toBeGreaterThanOrEqual(min)
      expect(COUPE_UNITS[k]).toBeLessThanOrEqual(max)
    }
  })
})
