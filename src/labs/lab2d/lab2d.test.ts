import { describe, expect, it } from 'vitest'
import { BOX_MAX_M, UNIT_M, bodyLength, unitsToM } from '../../core'
import { COUPE_RANGE, COUPE_UNITS, DEFAULT_LINES, LINE_STYLES, buildCoupe, coupeChecks, paramsFromUnits, type Lines } from './coupe'
import { ARCHETYPE_IDS, ARCHETYPE_PRESETS, ARCHETYPES, PRESETS, geometry, labRanges, runChecks, sweep, uniqueness } from './index'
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

  const allLines: Lines[] = []
  for (const nose of LINE_STYLES)
    for (const hood of LINE_STYLES)
      for (const windshield of LINE_STYLES)
        for (const roof of LINE_STYLES)
          for (const tail of LINE_STYLES) for (const corners of ['sharp', 'rounded'] as const) allLines.push({ nose, hood, windshield, roof, tail, corners })

  it('default wheel is one unit and every default sits on a step', () => {
    expect(paramsFromUnits(COUPE_UNITS).wheelDiameter).toBeCloseTo(UNIT_M)
    for (const [k, { min, step }] of Object.entries(COUPE_RANGE)) {
      const steps = (COUPE_UNITS[k as keyof typeof COUPE_UNITS] - min) / step
      expect(Math.abs(steps - Math.round(steps))).toBeLessThan(1e-6)
    }
  })

  it('all 486 line combinations keep the hardpoints and pass every rule', () => {
    expect(allLines).toHaveLength(486)
    const base = at({}).hardpoints
    for (const lines of allLines) {
      const g = at({}, lines)
      expect(g.hardpoints).toEqual(base)
      expect(coupeChecks(g, BOX_MAX_M).filter((c) => !c.pass)).toEqual([])
    }
  })

  it.each(LINE_STYLES)('stays a coupe at every proportion within lab limits, %s roof', (roof) => {
    const s = sweep('coupe', PRESETS.coupe.params, labRanges('coupe', unitsToM), 3, { ...DEFAULT_LINES, roof })
    expect(s.signatureHolds).toBe(s.total)
  })

  it('marks the part that breaks a rule', () => {
    expect(broken({ wheelbase: 5.5, rearOverhang: 1.9, frontOverhang: 1.9 })).toEqual(expect.arrayContaining(['length', 'nose', 'tail']))
    expect(broken({ cabinHeight: 0.9, bodyHeight: 0.9 })).toContain('cabin')
    expect(broken({ wheelDiameter: 1.4, bodyHeight: 0.9 })).toContain('arches')
    expect(broken({ cabinHeight: 0.4, rearOverhang: 1.9 })).toContain('roof')
  })
})
