// Signature-line model for the 2D Shape Lab.
//
// A line is stored in "anchor space" so proportions can stretch it without
// changing its type:
//   u (x): 0..1 front overhang · 1..2 wheelbase · 2..3 rear overhang
//   v (y): 0..1 body bottom → beltline · 1..2 beltline → roof
// References are normalized into (u, v), averaged, stylized, then mapped back
// to meters with any set of proportions.

import { BOX_MAX_M, type Hardpoints as CoreHardpoints, type Point } from '../../core'
import { REFERENCES, type ArchetypeId, type RefCar } from './references'

export type { ArchetypeId } from './references'

// ── Types ────────────────────────────────────────────────────────────────

export type Pt = Point
type UV = { u: number; v: number }

/** Proportions, real meters. The sliders. */
export interface Params {
  wheelbase: number
  frontOverhang: number
  rearOverhang: number
  rideHeight: number // body bottom above ground
  bodyHeight: number // body bottom → beltline
  cabinHeight: number // beltline → roof
  width: number
  wheelDiameter: number // whole wheel, rim + tire
}

/** Normalized hardpoints: the signature line itself. */
export interface Shape {
  nose: number // v at u = 0
  hood: UV
  cowl: UV
  roofStart: number // u (v = 2)
  roofEnd: number // u (v = 2)
  tail: UV
  rear: number // v at u = 3
}

export type Hardpoints = CoreHardpoints

/**
 * Lab-internal: core Hardpoints plus derived sizes the Lab reads often. Never
 * exported as preset data (core derives these with rearAxleX/bodyLength/bodyHeight).
 * height = top of the drawn curve, which can sit a hair above the roof hardpoints.
 */
export interface LabHardpoints extends CoreHardpoints {
  rearAxleX: number
  length: number
  width: number
  height: number
}

type Node = UV & { corner: boolean }

export interface ArchetypeDef {
  id: ArchetypeId
  name: string
  signature: string
  defaultWidth: number
  /** Scale-model stylization on the averaged proportions (multipliers). */
  styleParams: Partial<Record<keyof Params, number>>
  /** Stylization on the averaged line (pushes the signature a little further). */
  styleShape: (s: Shape) => Shape
  /** Upper outline, front bottom → rear bottom. Corners break the spline. */
  nodes: (s: Shape) => Node[]
  /** Beltline kick-up ahead of the rear wheel: at u, rising by a share of bodyHeight. */
  beltKick?: { u: number; rise: number }
  checks: (g: Geometry) => Check[]
}

export interface Check {
  label: string
  pass: boolean
  value: string
  kind: 'signature' | 'wheel' | 'fit'
}

// ── Anchor space ↔ meters ────────────────────────────────────────────────

const lengthOf = (p: Params) => p.frontOverhang + p.wheelbase + p.rearOverhang
const roofOf = (p: Params) => p.rideHeight + p.bodyHeight + p.cabinHeight
const beltOf = (p: Params) => p.rideHeight + p.bodyHeight

export function toX(u: number, p: Params) {
  if (u <= 1) return u * p.frontOverhang
  if (u <= 2) return p.frontOverhang + (u - 1) * p.wheelbase
  return p.frontOverhang + p.wheelbase + (u - 2) * p.rearOverhang
}
export function toY(v: number, p: Params) {
  if (v <= 1) return p.rideHeight + v * p.bodyHeight
  return beltOf(p) + (v - 1) * p.cabinHeight
}
const toPt = (uv: UV, p: Params): Pt => ({ x: toX(uv.u, p), y: toY(uv.v, p) })

function refParams(r: RefCar): Params {
  return {
    wheelbase: r.wb,
    frontOverhang: r.fo,
    rearOverhang: r.L - r.fo - r.wb,
    rideHeight: r.gc,
    bodyHeight: r.belt - r.gc,
    cabinHeight: r.h - r.belt,
    width: 0,
    wheelDiameter: r.wheel,
  }
}
function fromX(x: number, p: Params) {
  if (x <= p.frontOverhang) return x / p.frontOverhang
  if (x <= p.frontOverhang + p.wheelbase) return 1 + (x - p.frontOverhang) / p.wheelbase
  return 2 + (x - p.frontOverhang - p.wheelbase) / p.rearOverhang
}
function fromY(y: number, p: Params) {
  if (y <= beltOf(p)) return (y - p.rideHeight) / p.bodyHeight
  return 1 + (y - beltOf(p)) / p.cabinHeight
}

export function normalize(r: RefCar): Shape {
  const p = refParams(r)
  const uv = (x: number, y: number): UV => ({ u: fromX(x, p), v: fromY(y, p) })
  return {
    nose: fromY(r.nose, p),
    hood: uv(...r.hood),
    cowl: uv(...r.cowl),
    roofStart: fromX(r.roofS, p),
    roofEnd: fromX(r.roofE, p),
    tail: uv(...r.tail),
    rear: fromY(r.rear, p),
  }
}

// ── Averaging ────────────────────────────────────────────────────────────

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length
const meanUV = (xs: UV[]): UV => ({ u: mean(xs.map((x) => x.u)), v: mean(xs.map((x) => x.v)) })

export function averageShape(refs: RefCar[]): Shape {
  const s = refs.map(normalize)
  return {
    nose: mean(s.map((x) => x.nose)),
    hood: meanUV(s.map((x) => x.hood)),
    cowl: meanUV(s.map((x) => x.cowl)),
    roofStart: mean(s.map((x) => x.roofStart)),
    roofEnd: mean(s.map((x) => x.roofEnd)),
    tail: meanUV(s.map((x) => x.tail)),
    rear: mean(s.map((x) => x.rear)),
  }
}

export function averageParams(refs: RefCar[], width: number): Params {
  const ps = refs.map(refParams)
  const m = (k: keyof Params) => mean(ps.map((p) => p[k]))
  return {
    wheelbase: m('wheelbase'),
    frontOverhang: m('frontOverhang'),
    rearOverhang: m('rearOverhang'),
    rideHeight: m('rideHeight'),
    bodyHeight: m('bodyHeight'),
    cabinHeight: m('cabinHeight'),
    width,
    wheelDiameter: m('wheelDiameter'),
  }
}

/** Signature vector: normalized hardpoints + proportions relative to wheelbase. */
function signatureVector(s: Shape, p: Params) {
  return [
    s.nose, s.hood.u, s.hood.v, s.cowl.u, s.cowl.v, s.roofStart, s.roofEnd, s.tail.u, s.tail.v, s.rear,
    p.frontOverhang / p.wheelbase, p.rearOverhang / p.wheelbase, p.rideHeight / p.wheelbase,
    p.bodyHeight / p.wheelbase, p.cabinHeight / p.wheelbase, p.wheelDiameter / p.wheelbase,
  ]
}
const rms = (a: number[], b: number[]) => Math.sqrt(mean(a.map((x, i) => (x - b[i]) ** 2)))

/**
 * How far the preset is from each real car, against how far the real cars are
 * from each other. Passes when the nearest car is at least 40% of the typical
 * car-to-car spread away: the preset is its own line, not a copy.
 */
export function uniqueness(def: ArchetypeDef, shape: Shape, params: Params) {
  const refs = REFERENCES[def.id]
  const vecs = refs.map((r) => signatureVector(normalize(r), refParams(r)))
  const mine = signatureVector(shape, params)
  const dists = refs.map((r, i) => ({ name: r.name, d: rms(mine, vecs[i]) })).sort((a, b) => a.d - b.d)
  const pair: number[] = []
  for (let i = 0; i < vecs.length; i++) for (let j = i + 1; j < vecs.length; j++) pair.push(rms(vecs[i], vecs[j]))
  const spread = mean(pair)
  return { nearest: dists[0], all: dists, spread, pass: dists[0].d >= 0.4 * spread }
}

// ── Geometry ─────────────────────────────────────────────────────────────

export interface Bezier {
  p0: Pt
  c1: Pt
  c2: Pt
  p1: Pt
}

export interface Geometry {
  params: Params
  shape: Shape
  hardpoints: LabHardpoints
  /** Upper outline as cubic segments, front bottom → rear bottom. */
  outline: Bezier[]
  /** Dense samples of the upper outline. */
  samples: Pt[]
  /** Side window, closed polygon. */
  window: Pt[]
  /** Beltline accent, polyline. */
  belt: Pt[]
  arch: { gap: number }
}

/**
 * Smooth nodes get a tangent along (next − prev), with each handle 1/3 of its
 * own chord: uneven node spacing (sliders stretch each anchor span differently)
 * then never makes the curve wiggle. Corners aim their handles along the chord.
 */
function spline(pts: Pt[], corners: boolean[]): Bezier[] {
  const dist = (a: Pt, b: Pt) => Math.hypot(b.x - a.x, b.y - a.y)
  const dir = (i: number) => {
    const a = pts[i - 1]
    const b = pts[i + 1]
    const d = dist(a, b) || 1
    return { x: (b.x - a.x) / d, y: (b.y - a.y) / d }
  }
  const out: Bezier[] = []
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i]
    const b = pts[i + 1]
    const k = dist(a, b) / 3
    const chord = { x: (b.x - a.x) / 3, y: (b.y - a.y) / 3 }
    const smooth0 = corners[i] ? null : { x: dir(i).x * k, y: dir(i).y * k }
    const smooth1 = corners[i + 1] ? null : { x: dir(i + 1).x * k, y: dir(i + 1).y * k }
    // A corner next to a smooth node mirrors its tangent across the chord: a
    // clean arc into the corner, never an S-bend.
    const mirror = (t: Pt) => {
      const c = { x: chord.x / k, y: chord.y / k }
      const d = t.x * c.x + t.y * c.y
      return { x: 2 * d * c.x - t.x, y: 2 * d * c.y - t.y }
    }
    const t0 = smooth0 ?? (smooth1 ? mirror(smooth1) : chord)
    const t1 = smooth1 ?? (smooth0 ? mirror(smooth0) : chord)
    out.push({ p0: a, c1: { x: a.x + t0.x, y: a.y + t0.y }, c2: { x: b.x - t1.x, y: b.y - t1.y }, p1: b })
  }
  return out
}

function bez(b: Bezier, t: number): Pt {
  const s = 1 - t
  const k = [s * s * s, 3 * s * s * t, 3 * s * t * t, t * t * t]
  return {
    x: k[0] * b.p0.x + k[1] * b.c1.x + k[2] * b.c2.x + k[3] * b.p1.x,
    y: k[0] * b.p0.y + k[1] * b.c1.y + k[2] * b.c2.y + k[3] * b.p1.y,
  }
}

/** y of the upper outline at x (first hit from the top). */
export function outlineY(samples: Pt[], x: number) {
  let best = -Infinity
  for (let i = 0; i < samples.length - 1; i++) {
    const a = samples[i]
    const b = samples[i + 1]
    if ((a.x - x) * (b.x - x) <= 0 && a.x !== b.x) best = Math.max(best, a.y + ((x - a.x) / (b.x - a.x)) * (b.y - a.y))
  }
  return best
}

export const ARCH_GAP = 0.04 // tire → arch clearance, meters

export function build(def: ArchetypeDef, shape: Shape, params: Params): Geometry {
  const p = params
  const L = lengthOf(p)
  const roof = roofOf(p)
  const belt = beltOf(p)

  const nodes = def.nodes(shape)
  const pts = nodes.map((n) => toPt(n, p))
  const outline = spline(pts, nodes.map((n) => n.corner))
  const samples: Pt[] = []
  outline.forEach((b, i) => {
    for (let k = i === 0 ? 0 : 1; k <= 24; k++) samples.push(bez(b, k / 24))
  })

  // Side window: the outline above the beltline, between cowl and where the
  // outline drops back to the beltline (or the tail), inset for the pillars.
  const pillar = 0.05
  const cowlX = toX(shape.cowl.u, p)
  const tailX = toX(shape.tail.u, p)
  let rearX = tailX
  for (const s of samples) if (s.x > toX(shape.roofEnd, p) && s.y <= belt + pillar * 1.5) { rearX = s.x; break }
  const winTop = samples.filter((s) => s.x > cowlX + pillar * 0.6 && s.x < rearX - pillar && s.y > belt + pillar * 1.5)
  const window = [
    ...winTop.map((s) => ({ x: s.x, y: s.y - pillar })),
    { x: winTop.at(-1)?.x ?? rearX, y: belt + pillar * 0.4 },
    { x: winTop[0]?.x ?? cowlX, y: belt + pillar * 0.4 },
  ]

  // Beltline accent, with an optional kick-up ahead of the rear wheel.
  const beltLine: Pt[] = [{ x: cowlX, y: belt }]
  if (def.beltKick) {
    const kx = toX(def.beltKick.u, p)
    const rise = def.beltKick.rise * p.bodyHeight
    beltLine.push({ x: kx - 0.12, y: belt }, { x: kx + 0.08, y: belt + rise }, { x: rearX, y: belt + rise })
  } else beltLine.push({ x: rearX, y: belt })

  const height = Math.max(...samples.map((s) => s.y))
  const hardpoints: LabHardpoints = {
    frontBumper: { x: 0, y: toY(shape.nose, p) },
    hoodFront: toPt(shape.hood, p),
    cowl: toPt(shape.cowl, p),
    roofStart: { x: toX(shape.roofStart, p), y: roof },
    roofEnd: { x: toX(shape.roofEnd, p), y: roof },
    tailTop: toPt(shape.tail, p),
    rearBumper: { x: L, y: toY(shape.rear, p) },
    beltline: belt,
    groundClearance: p.rideHeight,
    frontAxleX: p.frontOverhang,
    rearAxleX: p.frontOverhang + p.wheelbase,
    wheelbase: p.wheelbase,
    wheelDiameter: p.wheelDiameter,
    length: L,
    width: p.width,
    height,
  }

  return { params, shape, hardpoints, outline, samples, window, belt: beltLine, arch: { gap: ARCH_GAP } }
}

// ── Checks ───────────────────────────────────────────────────────────────

const deg = (rad: number) => (rad * 180) / Math.PI
const pct = (x: number) => `${Math.round(x * 100)}%`
const cm = (m: number) => `${Math.round(m * 100)} cm`

/** Checks every archetype shares: line order (signature), wheel vs body (wheel), the box (fit). */
export function commonChecks(g: Geometry): Check[] {
  const h = g.hardpoints
  const p = g.params
  const r = p.wheelDiameter / 2
  const archTop = r + r + ARCH_GAP
  const ordered =
    h.frontBumper.x < h.hoodFront.x && h.hoodFront.x < h.cowl.x && h.cowl.x < h.roofStart.x &&
    h.roofStart.x < h.roofEnd.x && h.roofEnd.x < h.tailTop.x && h.tailTop.x <= h.rearBumper.x
  return [
    { kind: 'fit', label: `Length fits the box (≤ ${BOX_MAX_M.length.toFixed(2)} m)`, pass: h.length <= BOX_MAX_M.length + 1e-9, value: `${h.length.toFixed(2)} m` },
    { kind: 'fit', label: `Width fits the box (≤ ${BOX_MAX_M.width.toFixed(2)} m)`, pass: h.width <= BOX_MAX_M.width + 1e-9, value: `${h.width.toFixed(2)} m` },
    { kind: 'signature', label: 'Hardpoints in order, front to rear', pass: ordered, value: ordered ? 'ok' : 'crossed' },
    { kind: 'wheel', label: 'Arch top below the beltline', pass: archTop < h.beltline - 0.03, value: `${cm(h.beltline - archTop)} margin` },
    { kind: 'wheel', label: 'Body reaches down past the wheel top', pass: p.rideHeight < p.wheelDiameter - 0.05, value: `${cm(p.wheelDiameter - p.rideHeight)} overlap` },
    { kind: 'wheel', label: 'Wheels clear each other', pass: p.wheelbase > p.wheelDiameter * 1.5, value: `${(p.wheelbase / p.wheelDiameter).toFixed(1)} wheels apart` },
  ]
}

/**
 * "One sweep" from the roof peak to the tail: y never rises again after the
 * peak, and the curve never dips under the straight roof-end → tail chord
 * (a dip is a notch or a trunk deck step). Returns the worst violation, meters.
 */
function sweepViolation(samples: Pt[], roofEnd: Pt, tail: Pt) {
  const seg = samples.filter((s) => s.x >= roofEnd.x - 1e-6 && s.x <= tail.x + 1e-6)
  let worst = 0
  let lowest = Infinity
  for (const s of seg) {
    worst = Math.max(worst, s.y - lowest) // rising again
    lowest = Math.min(lowest, s.y)
    const t = (s.x - roofEnd.x) / (tail.x - roofEnd.x || 1)
    const chordY = roofEnd.y + t * (tail.y - roofEnd.y)
    worst = Math.max(worst, chordY - s.y) // dipping under the chord
  }
  return worst
}

export { deg, pct, cm, sweepViolation, lengthOf, roofOf, beltOf }

/** Strip the Lab-only fields: the core Hardpoints the 3D Lab gets. */
export function toCoreHardpoints(h: LabHardpoints): Hardpoints {
  const { frontBumper, hoodFront, cowl, roofStart, roofEnd, tailTop, rearBumper, beltline, groundClearance, frontAxleX, wheelbase, wheelDiameter } = h
  return { frontBumper, hoodFront, cowl, roofStart, roofEnd, tailTop, rearBumper, beltline, groundClearance, frontAxleX, wheelbase, wheelDiameter }
}
