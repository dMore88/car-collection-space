// The three v1 archetypes: their signature line (nodes + stylization) and the
// checks that say whether the line still holds under a given set of proportions.

import {
  averageParams,
  averageShape,
  build,
  commonChecks,
  deg,
  sweepViolation,
  outlineY,
  pct,
  type ArchetypeDef,
  type ArchetypeId,
  type Geometry,
  toCoreHardpoints,
  type Hardpoints,
  type Params,
  type Shape,
} from './model'
import { type ArchetypePreset } from './coreShim'
import { REFERENCES } from './references'

const C = true // corner
const S = false // smooth

const coupe: ArchetypeDef = {
  id: 'coupe',
  name: 'Coupe',
  signature: 'Roofline sweeps into the tail in one smooth curve',
  defaultWidth: 1.85,
  styleParams: { wheelDiameter: 1.06, frontOverhang: 0.92, rearOverhang: 0.92, cabinHeight: 0.94, rideHeight: 0.9 },
  // Push the sweep: roof peak a touch forward, tail a touch lower.
  styleShape: (s) => ({ ...s, roofEnd: s.roofEnd - 0.04, tail: { ...s.tail, v: s.tail.v - 0.05 } }),
  nodes: (s) => [
    { u: 0.04, v: 0, corner: C },
    { u: 0, v: s.nose, corner: S },
    { ...s.hood, corner: S },
    { ...s.cowl, corner: C },
    { u: s.roofStart, v: 2, corner: S },
    { u: s.roofEnd, v: 2, corner: S },
    { ...s.tail, corner: C },
    { u: 3, v: s.rear, corner: S },
    { u: 2.96, v: 0, corner: C },
  ],
  checks: (g) => {
    const h = g.hardpoints
    const slope = deg(Math.atan2(h.roofEnd.y - h.tailTop.y, h.tailTop.x - h.roofEnd.x))
    const notch = sweepViolation(g.samples, h.roofEnd, h.tailTop)
    const cabin = (h.height - h.beltline) / h.height
    return [
      { kind: 'signature', label: 'Roof → tail is one curve (no notch, no deck step)', pass: notch <= 0.005, value: notch <= 0.005 ? 'one sweep' : `${Math.round(notch * 1000)} mm notch` },
      { kind: 'signature', label: 'Fastback slope 8°–30°', pass: slope >= 8 && slope <= 30, value: `${slope.toFixed(0)}°` },
      { kind: 'signature', label: 'Low cabin (≤ 42% of height)', pass: cabin <= 0.42, value: pct(cabin) },
    ]
  },
}

const muscle: ArchetypeDef = {
  id: 'muscle',
  name: 'Muscle',
  signature: 'Long hood, short trunk, flat roof, kick-up over the rear wheel',
  defaultWidth: 1.9,
  styleParams: { wheelDiameter: 1.05, frontOverhang: 0.9, rearOverhang: 0.88, cabinHeight: 0.92, rideHeight: 0.9 },
  // Push the long hood: windshield base and roof move back.
  styleShape: (s) => ({ ...s, cowl: { ...s.cowl, u: s.cowl.u + 0.04 }, roofStart: s.roofStart + 0.03 }),
  nodes: (s) => {
    const deckU = s.roofEnd + 0.4 * (s.tail.u - s.roofEnd)
    return [
      { u: 0.03, v: 0, corner: C },
      { u: 0, v: s.nose, corner: C },
      { ...s.hood, corner: C },
      { u: (s.hood.u + s.cowl.u) / 2, v: (s.hood.v + s.cowl.v) / 2 + 0.03, corner: S },
      { ...s.cowl, corner: C },
      { u: s.roofStart, v: 2, corner: C },
      { u: s.roofEnd, v: 2, corner: C },
      { u: deckU, v: s.tail.v + 0.06, corner: C },
      { ...s.tail, corner: C },
      { u: 3, v: s.rear, corner: S },
      { u: 2.97, v: 0, corner: C },
    ]
  },
  beltKick: { u: 1.72, rise: 0.08 },
  checks: (g) => {
    const h = g.hardpoints
    const hood = (h.cowl.x - h.hoodFront.x) / h.length
    const roof = (h.roofEnd.x - h.roofStart.x) / h.length
    // Trunk: from where the rear window meets the deck to the tail.
    const deckX = h.roofEnd.x + 0.4 * (h.tailTop.x - h.roofEnd.x)
    const trunk = (h.tailTop.x - deckX) / h.length
    const flat = Math.abs(outlineY(g.samples, (h.roofStart.x + h.roofEnd.x) / 2) - h.roofStart.y) < 0.01
    return [
      { kind: 'signature', label: 'Long hood (≥ 36% of length)', pass: hood >= 0.36, value: pct(hood) },
      { kind: 'signature', label: 'Short trunk (≤ 20% of length)', pass: trunk <= 0.2, value: pct(trunk) },
      { kind: 'signature', label: 'Flat roof (≥ 10% of length, level)', pass: flat && roof >= 0.1, value: pct(roof) },
    ]
  },
}

const suv: ArchetypeDef = {
  id: 'suv',
  name: 'SUV',
  signature: 'Upright boxy cabin, high beltline, tall ground clearance',
  defaultWidth: 1.95,
  styleParams: { wheelDiameter: 1.08, frontOverhang: 0.88, rearOverhang: 0.88, rideHeight: 1.1 },
  // Push the upright cabin: windshield stands up, tail goes vertical.
  styleShape: (s) => ({ ...s, roofStart: s.roofStart - 0.04, tail: { ...s.tail, u: Math.min(s.tail.u + 0.02, 2.99) } }),
  nodes: (s) => [
    { u: 0.03, v: 0, corner: C },
    { u: 0, v: s.nose, corner: C },
    { ...s.hood, corner: C },
    { ...s.cowl, corner: C },
    { u: s.roofStart, v: 2, corner: C },
    { u: s.roofEnd, v: 2, corner: C },
    { ...s.tail, corner: C },
    { u: 3, v: s.rear, corner: C },
    { u: 2.97, v: 0, corner: C },
  ],
  checks: (g) => {
    const h = g.hardpoints
    const windshield = deg(Math.atan2(h.roofStart.y - h.cowl.y, h.roofStart.x - h.cowl.x))
    const tail = deg(Math.atan2(h.tailTop.y - h.rearBumper.y, h.rearBumper.x - h.tailTop.x))
    const belt = h.beltline / h.height
    const roof = (h.roofEnd.x - h.roofStart.x) / h.length
    return [
      { kind: 'signature', label: 'Upright windshield (≥ 40°)', pass: windshield >= 40, value: `${windshield.toFixed(0)}°` },
      { kind: 'signature', label: 'Upright tail (≥ 70°)', pass: tail >= 70, value: `${tail.toFixed(0)}°` },
      { kind: 'signature', label: 'Boxy cabin: long roof (≥ 45% of length)', pass: roof >= 0.45, value: pct(roof) },
      { kind: 'signature', label: 'High beltline (≥ 58% of height)', pass: belt >= 0.58, value: pct(belt) },
      { kind: 'signature', label: 'Tall ground clearance (≥ 18 cm)', pass: h.groundClearance >= 0.18, value: `${Math.round(h.groundClearance * 100)} cm` },
    ]
  },
}

export const ARCHETYPES: Record<ArchetypeId, ArchetypeDef> = { coupe, muscle, suv }
export const ARCHETYPE_IDS: ArchetypeId[] = ['coupe', 'muscle', 'suv']

// ── Presets ──────────────────────────────────────────────────────────────

export interface Preset {
  id: ArchetypeId
  /** Averaged references, before stylization. */
  average: { shape: Shape; params: Params }
  /** The archetype's line (stylized) and default proportions. */
  shape: Shape
  params: Params
}

function makePreset(def: ArchetypeDef): Preset {
  const refs = REFERENCES[def.id]
  const avgShape = averageShape(refs)
  const avgParams = averageParams(refs, def.defaultWidth)
  const params = { ...avgParams }
  for (const [k, f] of Object.entries(def.styleParams) as [keyof Params, number][]) params[k] = avgParams[k] * f
  return { id: def.id, average: { shape: avgShape, params: avgParams }, shape: def.styleShape(avgShape), params }
}

export const PRESETS: Record<ArchetypeId, Preset> = {
  coupe: makePreset(coupe),
  muscle: makePreset(muscle),
  suv: makePreset(suv),
}

export function geometry(id: ArchetypeId, params: Params = PRESETS[id].params): Geometry {
  return build(ARCHETYPES[id], PRESETS[id].shape, params)
}

export function runChecks(id: ArchetypeId, g: Geometry) {
  return [...ARCHETYPES[id].checks(g), ...commonChecks(g)]
}

/** For the 3D Lab: an archetype's hardpoints in real meters, for any proportions. */
export function hardpoints(id: ArchetypeId, params: Params = PRESETS[id].params): Hardpoints {
  return toCoreHardpoints(geometry(id, params).hardpoints)
}

/** The archetype presets for the 3D Lab, in the core shape (real meters). */
export const ARCHETYPE_PRESETS: ArchetypePreset[] = ARCHETYPE_IDS.map((id) => ({
  id,
  hardpoints: hardpoints(id),
  width: PRESETS[id].params.width,
}))

// ── Sweep: does the line hold across every slider? ───────────────────────

/** Slider ranges, real meters (set from wheel units in the UI). */
export interface Range {
  key: keyof Params
  min: number
  max: number
}

export function sweep(id: ArchetypeId, base: Params, ranges: Range[], steps = 3) {
  const combos: Params[] = [{ ...base }]
  for (const r of ranges) {
    const next: Params[] = []
    for (const c of combos)
      for (let i = 0; i < steps; i++) next.push({ ...c, [r.key]: r.min + ((r.max - r.min) * i) / (steps - 1) })
    combos.splice(0, combos.length, ...next)
  }
  const tally = new Map<string, { kind: string; fail: number }>()
  let signatureHolds = 0
  let wheelFits = 0
  let fits = 0
  const failing: Params[] = []
  for (const p of combos) {
    const checks = runChecks(id, geometry(id, p))
    let sigOk = true
    let wheelOk = true
    let fitOk = true
    for (const c of checks) {
      const t = tally.get(c.label) ?? { kind: c.kind, fail: 0 }
      if (!c.pass) t.fail++
      tally.set(c.label, t)
      if (!c.pass && c.kind === 'signature') sigOk = false
      if (!c.pass && c.kind === 'wheel') wheelOk = false
      if (!c.pass && c.kind === 'fit') fitOk = false
    }
    if (wheelOk) wheelFits++
    if (sigOk) signatureHolds++
    if (!sigOk) failing.push(p)
    if (fitOk) fits++
  }
  return { total: combos.length, signatureHolds, wheelFits, fits, tally: [...tally].map(([label, t]) => ({ label, ...t })), failing }
}

// ── Limits: where does the line hold? ────────────────────────────────────

/** Free exploration range per slider, in wheel units (1 unit = 0.63 m). */
export const EXPLORE_UNITS: Record<keyof Params, [number, number]> = {
  wheelbase: [2.5, 6],
  frontOverhang: [0.6, 2.2],
  rearOverhang: [0.6, 2.4],
  rideHeight: [0.1, 0.7],
  bodyHeight: [0.8, 2.2],
  cabinHeight: [0.4, 1.4],
  width: [2.4, 3.6],
  wheelDiameter: [0.85, 1.4],
}

/** The signature line holds. Wheel fit and box fit are limits for the 3D Lab, not the line. */
export function lineHolds(id: ArchetypeId, p: Params) {
  return runChecks(id, geometry(id, p)).every((c) => c.pass || c.kind !== 'signature')
}

/** Scan one slider with the others fixed: does the line hold at each step? */
export function holdBand(id: ArchetypeId, p: Params, key: keyof Params, min: number, max: number, n = 48) {
  return Array.from({ length: n }, (_, i) => lineHolds(id, { ...p, [key]: min + ((max - min) * i) / (n - 1) }))
}

/**
 * Lab limits, wheel units: inside these the signature line holds for every
 * combination (3 steps per slider, all 2187 combinations, checked by the Lab's
 * sweep). Box fit and wheel fit are not part of this: they set limits.json.
 * Wheel covers 13" → 33" off-road on every archetype.
 */
export const LAB_LIMITS_UNITS: Record<ArchetypeId, Record<keyof Params, [number, number]>> = {
  coupe: {
    wheelbase: [3.4, 4.8], frontOverhang: [1, 1.8], rearOverhang: [1, 1.7], rideHeight: [0.12, 0.4],
    bodyHeight: [1.1, 1.5], cabinHeight: [0.52, 0.8], width: [2.6, 3.4], wheelDiameter: [0.9, 1.34],
  },
  muscle: {
    wheelbase: [4, 5], frontOverhang: [1.1, 1.8], rearOverhang: [1.1, 1.8], rideHeight: [0.12, 0.4],
    bodyHeight: [1.1, 1.6], cabinHeight: [0.5, 0.8], width: [2.6, 3.4], wheelDiameter: [0.9, 1.34],
  },
  suv: {
    wheelbase: [3.6, 5.2], frontOverhang: [0.8, 1.6], rearOverhang: [1, 1.8], rideHeight: [0.33, 0.6],
    bodyHeight: [1.4, 1.9], cabinHeight: [0.8, 1.25], width: [2.6, 3.4], wheelDiameter: [0.9, 1.34],
  },
}

export function labRanges(id: ArchetypeId, toM: (u: number) => number): Range[] {
  return (Object.entries(LAB_LIMITS_UNITS[id]) as [keyof Params, [number, number]][])
    .filter(([key]) => key !== 'width') // width never touches the side-view line
    .map(([key, [a, b]]) => ({ key, min: toM(a), max: toM(b) }))
}
