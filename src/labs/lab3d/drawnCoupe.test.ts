import { describe, expect, test } from 'vitest'
import { unitsToM } from '../../core'
import { coupeViews, PRESETS, type CoupeViews } from '../lab2d'
import { buildDrawnCoupe, type LoftPart } from './drawnCoupe'

// Proof that the 3D coupe matches the 2D drawing: its silhouette, seen from the
// side, the front and the rear, stays within 1 cm (real) of the drawn outline.

const TOL = 0.01
type P = { a: number; b: number }

/** Largest `b` where a closed or open polyline crosses `a` (null if it doesn't). */
function reachAt(line: P[], a: number): number | null {
  let best: number | null = null
  for (let i = 0; i < line.length - 1; i++) {
    const [p, q] = [line[i], line[i + 1]]
    if ((p.a - a) * (q.a - a) > 0 || p.a === q.a) continue
    const b = p.b + ((a - p.a) / (q.a - p.a)) * (q.b - p.b)
    best = best === null ? b : Math.max(best, b)
  }
  return best
}

/** Right half of every slice as (y, z) polylines. */
function slicesYZ(part: LoftPart): P[][] {
  const half = part.ring / 2 + 1
  return Array.from({ length: part.slices }, (_, i) =>
    Array.from({ length: half }, (_, k) => {
      const o = (i * part.ring + k) * 3
      return { a: part.positions[o + 1], b: part.positions[o + 2] }
    }),
  )
}

function frontCheck(v: CoupeViews) {
  const loft = buildDrawnCoupe(v)
  const slices = [...slicesYZ(loft.body), ...slicesYZ(loft.cabin)]
  const drawn = { front: v.front.full.map((p) => ({ a: p.y, b: p.z })), rear: v.rear.full.map((p) => ({ a: p.y, b: p.z })) }
  const ys = drawn.front.map((p) => p.a)
  const [y0, y1] = [Math.min(...ys) + 0.005, Math.max(...ys) - 0.005]
  let worst = { front: 0, rear: 0, envelope: 0, drawings: 0 }
  for (let y = y0; y <= y1; y += 0.005) {
    const mesh = Math.max(...slices.map((s) => reachAt(s, y) ?? 0))
    const f = reachAt(drawn.front, y) ?? 0
    const r = reachAt(drawn.rear, y) ?? 0
    worst = {
      front: Math.max(worst.front, Math.abs(mesh - f)),
      rear: Math.max(worst.rear, Math.abs(mesh - r)),
      // Physically, from either end you see the whole car: the widest of the two drawings.
      envelope: Math.max(worst.envelope, Math.abs(mesh - Math.max(f, r))),
      drawings: Math.max(worst.drawings, Math.abs(f - r)),
    }
  }
  return worst
}

function sideCheck(v: CoupeViews) {
  const loft = buildDrawnCoupe(v)
  const parts: [LoftPart, CoupeViews['side']['body']['profile']][] = [
    [loft.body, v.side.body.profile],
    [loft.cabin, v.side.cabin.profile],
  ]
  const arch = (x: number) => [v.axles.front, v.axles.rear].some((a) => Math.abs(x - a) < v.wheel.archRadius + 0.03)
  let worst = 0
  for (const [part, profile] of parts) {
    profile.forEach((p, i) => {
      const ys = Array.from({ length: part.ring }, (_, k) => part.positions[(i * part.ring + k) * 3 + 1])
      worst = Math.max(worst, Math.abs(Math.max(...ys) - p.top))
      if (!arch(p.x)) worst = Math.max(worst, Math.abs(Math.min(...ys) - p.bottom)) // arches come in piece 2
    })
  }
  return worst
}

const DEFAULT = { ...PRESETS.coupe.params, cabinWidth: unitsToM(1.9) }

describe('drawn coupe matches the 2D drawing (default size)', () => {
  const v = coupeViews(DEFAULT)

  test('side silhouette within 1 cm (wheel arches excluded until piece 2)', () => {
    expect(sideCheck(v)).toBeLessThan(TOL)
  })

  // A solid car shows the same outline from the front and from the rear: the widest
  // of the two drawings at each height. Where the drawings disagree (the rear cabin
  // is wider at the beltline), the 3D can only follow the wider one; that gap is
  // the drawing's, reported here, not hidden.
  test('front and rear silhouette within 1 cm of the drawn outlines (widest of the two)', () => {
    const w = frontCheck(v)
    const cm = (m: number) => `${(m * 100).toFixed(1)} cm`
    console.info(`envelope ${cm(w.envelope)} · vs front only ${cm(w.front)} · vs rear only ${cm(w.rear)} · front vs rear drawing ${cm(w.drawings)}`)
    expect(w.envelope).toBeLessThan(TOL)
    // Never further from either drawing than the two drawings are from each other.
    expect(Math.max(w.front, w.rear)).toBeLessThanOrEqual(w.drawings + TOL)
  })

  test('body and cabin meet at the beltline with no gap', () => {
    const loft = buildDrawnCoupe(v)
    // Every cabin slice's base corner sits on the body's top edge at the same x.
    const body = slicesYZ(loft.body)
    const cabin = slicesYZ(loft.cabin)
    const bx = v.side.body.profile.map((p) => p.x)
    let worst = 0
    v.side.cabin.profile.forEach((p, i) => {
      const j = bx.reduce((best, x, k) => (Math.abs(x - p.x) < Math.abs(bx[best] - p.x) ? k : best), 0)
      if (Math.abs(bx[j] - p.x) > 1e-3) return
      const base = reachAt(cabin[i], v.beltline + 1e-4) ?? 0
      const edge = reachAt(body[j], v.beltline - 1e-4) ?? 0
      if (p.top - p.bottom > 0.02) worst = Math.max(worst, Math.abs(base - edge))
    })
    expect(worst).toBeLessThan(TOL)
  })
})
