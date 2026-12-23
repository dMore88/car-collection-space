import { describe, expect, it } from 'vitest'
import { BOX_MAX_M, unitsToM } from '../../core'
import { bodyLength } from './coreShim'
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
