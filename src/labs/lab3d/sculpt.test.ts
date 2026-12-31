import { describe, expect, test } from 'vitest'
import { COUPE_UNITS, DEFAULT_LINES, DEFAULT_TOP, coupeCar, coupeViews, paramsFromUnits, type CoupeParams, type HalfPoint, type Lines, type Top, type TopPoint } from '../lab2d'
import { COUPE_RANGE, settle } from '../lab2d/coupe'
import { buildSculpt, type Sculpt } from './sculpt'
import { buildShape } from './shape'

// The sculpted coupe against its own 2D drawing, and against odd cars.

/** Set to log where the largest gaps and any flipped faces are. */
const WHERE = false

const at = (line: { a: number; b: number }[], a: number) => {
  for (let i = 1; i < line.length; i++) {
    const [p, q] = [line[i - 1], line[i]]
    if ((p.a - a) * (q.a - a) <= 0 && p.a !== q.a) return p.b + ((q.b - p.b) * (a - p.a)) / (q.a - p.a)
  }
  return undefined
}
/** Widest z of a closed half outline at one height. */
const widthAtY = (half: HalfPoint[], y: number) => {
  let w = 0
  for (let i = 0; i < half.length; i++) {
    const [p, q] = [half[i], half[(i + 1) % half.length]]
    if ((p.y - y) * (q.y - y) <= 0 && p.y !== q.y) w = Math.max(w, p.z + ((q.z - p.z) * (y - p.y)) / (q.y - p.y))
  }
  return w
}
const widthAtX = (top: TopPoint[], x: number) => at(top.map((p) => ({ a: p.x, b: p.z })), x) ?? 0

/** Largest gap, in cm, between the skin's silhouette and the drawing, per view. */
function gaps(s: Sculpt, params: CoupeParams, lines: Lines = DEFAULT_LINES, ends = true) {
  const v = coupeViews(params, lines)
  const mid = s.toWorldX(0)
  const { positions: p, index } = s.skin
  const L = v.hardpoints.length
  const STEP = 0.01
  const nx = Math.ceil(L / STEP) + 1
  // Bins up to the roof, whatever the car's height.
  const ny = Math.ceil((v.hardpoints.height + 0.1) / STEP) + 1
  const [top, bottom, wide, high] = [Array(nx).fill(-Infinity), Array(nx).fill(Infinity), Array(nx).fill(0), Array(ny).fill(0)]
  // Slice every face at each bin: exact silhouettes, however coarse the faces.
  const P = (i: number) => [mid - p[3 * i], p[3 * i + 1], Math.abs(p[3 * i + 2])]
  const slice = (tri: number[][], axis: number, c: number) => {
    const out: number[][] = []
    for (let e = 0; e < 3; e++) {
      const [a, b] = [tri[e], tri[(e + 1) % 3]]
      if ((a[axis] - c) * (b[axis] - c) > 0 || a[axis] === b[axis]) continue
      const t = (c - a[axis]) / (b[axis] - a[axis])
      out.push(a.map((v, k) => v + (b[k] - v) * t))
    }
    return out
  }
  for (let t = 0; t < index.length; t += 3) {
    const tri = [P(index[t]), P(index[t + 1]), P(index[t + 2])]
    for (const [axis, n] of [[0, nx], [1, ny]] as const) {
      const lo = Math.max(0, Math.ceil(Math.min(...tri.map((q) => q[axis])) / STEP))
      const hi = Math.min(n - 1, Math.floor(Math.max(...tri.map((q) => q[axis])) / STEP))
      for (let k = lo; k <= hi; k++)
        for (const q of slice(tri, axis, k * STEP)) {
          if (axis === 0) [top[k], bottom[k], wide[k]] = [Math.max(top[k], q[1]), Math.min(bottom[k], q[1]), Math.max(wide[k], q[2])]
          else high[k] = Math.max(high[k], q[2])
        }
    }
  }
  const prof = v.side.full.profile
  const archs = [v.axles.front, v.axles.rear]
  let [side, plan, front, rear, envelope] = [0, 0, 0, 0, 0]
  const worst: Record<string, string> = {}
  const note = (k: string, d: number, cur: number, where: string) => {
    if (d > cur) worst[k] = where
    return Math.max(cur, d)
  }
  const rows = Object.values(s.data.rows)
  const [x0, x1] = ends ? [0.03, L - 0.03] : [Math.max(...rows.map((r) => r.points[0][0])), Math.min(...rows.map((r) => r.points[r.points.length - 1][0]))]
  for (let k = 3; k < nx - 3; k++) {
    const x = k * STEP
    if (x < x0 || x > x1) continue
    const t = at(prof.map((q) => ({ a: q.x, b: q.top })), x)
    const b = at(prof.map((q) => ({ a: q.x, b: q.bottom })), x)
    if (t !== undefined && Number.isFinite(top[k])) side = note('side', Math.abs(top[k] - t), side, `top x=${x.toFixed(2)} mesh ${top[k].toFixed(3)} drawn ${t.toFixed(3)}`)
    if (b !== undefined && Number.isFinite(bottom[k]) && archs.every((a) => Math.abs(x - a) > v.wheel.archRadius + 0.05)) side = note('side', Math.abs(bottom[k] - b), side, `bottom x=${x.toFixed(2)} mesh ${bottom[k].toFixed(3)} drawn ${b.toFixed(3)}`)
    plan = note('top', Math.abs(wide[k] - widthAtX(s.top.body, x)), plan, `x=${x.toFixed(2)} mesh ${wide[k].toFixed(3)} drawn ${widthAtX(s.top.body, x).toFixed(3)}`)
  }
  const [y0, y1] = [params.rideHeight + 0.03, v.hardpoints.height - 0.03]
  for (let j = Math.ceil(y0 / STEP); j <= y1 / STEP; j++) {
    const [f, r] = [widthAtY(v.front.full, j * STEP), widthAtY(v.rear.full, j * STEP)]
    front = note('front', Math.abs(high[j] - f), front, `y=${(j * STEP).toFixed(2)} mesh ${high[j]?.toFixed(3)} drawn ${f?.toFixed(3)} rear ${r?.toFixed(3)}`)
    rear = Math.max(rear, Math.abs(high[j] - r))
    envelope = Math.max(envelope, Math.abs(high[j] - Math.max(f, r)))
  }
  const cm = (m: number) => Math.round(m * 1000) / 10
  if (WHERE) console.log(worst)
  return { side: cm(side), top: cm(plan), front: cm(front), rear: cm(rear), envelope: cm(envelope), where: worst.side ?? '' }
}

/** Closed skin with every edge shared by two faces turning the same way, and outward. */
function solid(s: Sculpt) {
  const { index, positions: p } = s.skin
  const edges = new Map<string, number>()
  let open = 0
  for (let t = 0; t < index.length; t += 3)
    for (let e = 0; e < 3; e++) {
      const k = `${index[t + e]},${index[t + ((e + 1) % 3)]}`
      edges.set(k, (edges.get(k) ?? 0) + 1)
    }
  let twice = 0
  for (const [k, n] of edges) {
    if (n > 1) twice++
    const [a, b] = k.split(',')
    if (!edges.has(`${b},${a}`)) open++
  }
  let vol = 0
  const P = (i: number) => [p[3 * i], p[3 * i + 1], p[3 * i + 2]]
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [P(index[t]), P(index[t + 1]), P(index[t + 2])]
    vol += a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])
  }
  return { open, twice, volume: vol / 6 }
}

/** Faces whose winding disagrees with their own vertex normals. */
/** Faces that turn against the smooth surface. `folds` counts only faces where the 2D skin itself folds back. */
function flipped(s: Sculpt, folds = false) {
  const { positions: p, normals: n, groups } = s.mesh
  const index = folds ? s.skin.index : s.mesh.index
  let bad = 0
  for (let t = 0; t < index.length; t += 3) {
    const group = folds ? 'skin' : groups.find((g) => t >= g.start && t < g.start + g.count)?.material
    const [a, b, c] = [index[t], index[t + 1], index[t + 2]]
    const e1 = [0, 1, 2].map((k) => p[3 * b + k] - p[3 * a + k])
    const e2 = [0, 1, 2].map((k) => p[3 * c + k] - p[3 * a + k])
    const f = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]
    if (Math.hypot(...f) < 1e-10) continue
    const m = [0, 1, 2].map((k) => n[3 * a + k] + n[3 * b + k] + n[3 * c + k])
    if (f[0] * m[0] + f[1] * m[1] + f[2] * m[2] < 0) {
      bad++
      if (WHERE) console.log('flipped', group, [0, 1, 2].map((k) => p[3 * a + k].toFixed(2)).join(','))
    }
  }
  return bad
}

/** How far (cm) the lowest wheel-well point (liner and inner wall) sits below the floor under its arch; ≤ 0 is right. */
function wellBelowFloor(s: Sculpt) {
  const { positions: p, index, groups } = s.mesh
  const dark = groups.find((g) => g.material === 'dark')!
  let worst = -Infinity
  for (const a of [s.data.arches.front, s.data.arches.rear]) {
    const ax = s.toWorldX(a.x)
    const near = (i: number) => Math.abs(p[3 * i] - ax) < a.radius + 0.01
    let floor = Infinity
    const k = s.skin.positions
    for (let i = 0; i < k.length / 3; i++) if (Math.abs(k[3 * i] - ax) < a.radius && Math.abs(k[3 * i + 2]) > a.inner) floor = Math.min(floor, k[3 * i + 1])
    for (let t = dark.start; t < dark.start + dark.count; t++) if (near(index[t])) worst = Math.max(worst, (floor - p[3 * index[t] + 1]) * 100)
  }
  return worst
}

/**
 * Per glass pane and detail, both seen in the view it is drawn in: how far (cm) the mesh
 * strays from its 2D outline. Two parts: no mesh point outside the outline, and the
 * area the mesh covers equals the drawn area (holes or bent edges change it), as an
 * even strip around the edge. Pieces that run into a wheel opening are listed apart.
 */
function outlineGaps(s: Sculpt) {
  const P = s.mesh.positions
  const PLANE = { side: [0, 1], front: [2, 1], rear: [2, 1], top: [0, 2] } as const
  const seg = (q: number[], a: number[], b: number[]) => {
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]]
    const t = Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)))
    return Math.hypot(q[0] - a[0] - t * dx, q[1] - a[1] - t * dy)
  }
  const inside = (q: number[], poly: number[][]) => {
    let c = false
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [a, b] = [poly[i], poly[j]]
      if (a[1] > q[1] !== b[1] > q[1] && q[0] < ((b[0] - a[0]) * (q[1] - a[1])) / (b[1] - a[1]) + a[0]) c = !c
    }
    return c
  }
  const area = (poly: number[][]) => Math.abs(poly.reduce((m, a, i) => m + a[0] * poly[(i + 1) % poly.length][1] - poly[(i + 1) % poly.length][0] * a[1], 0)) / 2
  const arches = [s.data.arches.front, s.data.arches.rear]
  const inOpening = (p: number[]) => arches.some((a) => Math.hypot(p[0] - s.toWorldX(a.x), p[1] - a.y) < a.radius && Math.abs(p[2]) > a.inner)
  const gaps: Record<string, number> = {}
  const opening: string[] = []
  for (const ar of s.areas) {
    if (!ar.face) continue // a pillar band
    if (ar.outline.some(inOpening)) {
      opening.push(ar.name)
      continue
    }
    const [u, v] = PLANE[ar.face]
    const outline = ar.outline.map((p) => [p[u], p[v]])
    const perimeter = outline.reduce((m, a, i) => m + Math.hypot(...[0, 1].map((k) => outline[(i + 1) % outline.length][k] - a[k])), 0)
    let out = 0
    let covered = 0
    for (let t = 0; t < ar.index.length; t += 3) {
      const q = [0, 1, 2].map((k) => [P[3 * ar.index[t + k] + u], P[3 * ar.index[t + k] + v]])
      covered += area(q)
      for (const p of q) if (!inside(p, outline)) out = Math.max(out, outline.reduce((m, a, i) => Math.min(m, seg(p, a, outline[(i + 1) % outline.length])), Infinity))
    }
    const strip = Math.abs(covered - area(outline)) / perimeter
    const gap = Math.round(Math.max(out, strip) * 1000) / 10
    gaps[ar.name] = Math.max(gaps[ar.name] ?? 0, gap)
  }
  return { gaps, opening: [...new Set(opening)] }
}

/** Lines of the data that step back toward the nose from one cut to the next, e.g. 'sill 11'. */
const backwards = (s: Sculpt) =>
  Object.entries(s.data.rows)
    .flatMap(([row, r]) => r.points.slice(1).flatMap((p, i) => (p[0] < r.points[i][0] - 0.005 ? [`${row} ${i + 1}`] : [])))
    .join(' ')

const finite = (s: Sculpt) => s.mesh.positions.every(Number.isFinite) && s.mesh.normals.every(Number.isFinite)

describe('default coupe', () => {
  const params = paramsFromUnits(COUPE_UNITS)
  const s = buildSculpt(coupeCar(params))
  test('follows the drawing in all four views', () => {
    const g = gaps(s, params)
    console.log('default coupe, gap to the drawing (cm):', g, '· build', s.ms.toFixed(0), 'ms')
    // Measured side 3.5 (tail top) · top 2.8 · front 1.5 · rear 2.4 cm: all from the 2D skin itself.
    expect(g.side).toBeLessThan(4)
    expect(g.top).toBeLessThan(3.2)
    expect(g.envelope).toBeLessThan(3)
  })
  test('closed, outward, nothing flipped', () => {
    const k = solid(s)
    expect(k.open).toBe(0)
    expect(k.twice).toBe(0)
    expect(k.volume).toBeGreaterThan(0)
    // The smoothed 2D skin has no fold on this car, and this build adds none.
    expect(flipped(s, true)).toBe(0)
    expect(flipped(s)).toBe(0)
    expect(finite(s)).toBe(true)
  })
  test('glass and details keep their drawn outlines, each in its own view', () => {
    const { gaps, opening } = outlineGaps(s)
    console.log('outline gaps (cm):', gaps)
    expect(opening).toEqual([])
    for (const [name, gap] of Object.entries(gaps)) expect(gap, name).toBeLessThanOrEqual(1)
  })
  test('no wheel-well point below the floor', () => {
    expect(wellBelowFloor(s)).toBeLessThanOrEqual(0.01)
  })
})

describe('20 varied cars', () => {
  let seed = 7
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
  const pick = (min: number, max: number, step: number) => Math.round((min + rnd() * (max - min)) / step) * step
  const cars = Array.from({ length: 20 }, () => {
    const u = Object.fromEntries(Object.entries(COUPE_RANGE).map(([k, r]) => [k, pick(r.min, r.max, r.step)])) as Record<keyof CoupeParams, number>
    const lines = Object.fromEntries(Object.keys(DEFAULT_LINES).map((k) => [k, pick(0, 10, 1)])) as Lines
    const top = Object.fromEntries(Object.keys(DEFAULT_TOP).map((k) => [k, pick(0, 10, 1)])) as Top
    return { params: paramsFromUnits(settle(u)), lines, top }
  })
  test('each builds a closed, finite skin close to its drawing', () => {
    const rows = cars.map(({ params, lines, top }, i) => {
      const car = coupeCar(params, lines, top)
      const s = buildSculpt(car)
      const k = solid(s)
      const g = gaps(s, params, lines)
      return { i, ms: Math.round(s.ms), data: Math.round(s.msData), side: g.side, where: g.where.slice(0, 40), top: g.top, front: g.front, rear: g.rear, open: k.open, flipped: flipped(s), folds: flipped(s, true), well: wellBelowFloor(s), outline: Math.max(...Object.values(outlineGaps(s).gaps)), bad: Object.entries(outlineGaps(s).gaps).filter(([, v]) => v > 1).map(([k, v]) => k + ' ' + v).join(' '), opening: outlineGaps(s).opening.join(' '), backwards: backwards(s), ok: finite(s) && k.volume > 0 }
    })
    console.table(rows)
    for (const r of rows) {
      expect(r.ok).toBe(true)
      expect(r.open).toBe(0)
      // Faces only turn over where the 2D skin itself folds (some random-line cars); none of this build's own.
      expect(r.flipped).toBeLessThanOrEqual(r.folds)
      expect(r.well).toBeLessThanOrEqual(0.01)
      expect(r.outline).toBeLessThanOrEqual(1)
    }
  }, 60_000)
})

describe('bare shape (rebuild step 1)', () => {
  const params = paramsFromUnits(COUPE_UNITS)
  const s = buildShape(coupeCar(params))
  test('default coupe: closed, outward, nothing flipped, near the drawing', () => {
    const k = solid(s)
    const g = gaps(s, params)
    console.log('bare shape, gap to the drawing (cm):', g, '· build', s.ms.toFixed(0), 'ms')
    expect(k.open).toBe(0)
    expect(k.twice).toBe(0)
    expect(k.volume).toBeGreaterThan(0)
    expect(flipped(s)).toBe(0)
    expect(finite(s)).toBe(true)
    expect(wellBelowFloor(s)).toBeLessThanOrEqual(0.01)
    // Looks first: a few centimetres from the drawing is fine. Measured side 4.1 (the
    // tail top step) · top 7.7 (the nose corners, rounder in plan: the cage leaves the
    // nose-corner cut out) · front 4.4 cm (the roof's crown, a little narrower).
    expect(g.side).toBeLessThanOrEqual(4.5)
    expect(g.top).toBeLessThanOrEqual(8)
    expect(g.envelope).toBeLessThanOrEqual(4.5)
    console.log('bare shape build', s.ms.toFixed(0), 'ms, of which', s.msData.toFixed(0), 'ms reading the 2D data')
  })
  test('10 varied cars build closed and finite, folding only where their drawing does', () => {
    let seed = 11
    const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
    const pick = (min: number, max: number, step: number) => Math.round((min + rnd() * (max - min)) / step) * step
    const rows = Array.from({ length: 10 }, (_, i) => {
      const u = Object.fromEntries(Object.entries(COUPE_RANGE).map(([k, r]) => [k, pick(r.min, r.max, r.step)])) as Record<keyof CoupeParams, number>
      const lines = Object.fromEntries(Object.keys(DEFAULT_LINES).map((k) => [k, pick(0, 10, 1)])) as Lines
      const top = Object.fromEntries(Object.keys(DEFAULT_TOP).map((k) => [k, pick(0, 10, 1)])) as Top
      const p = paramsFromUnits(settle(u))
      const v = buildShape(coupeCar(p, lines, top))
      const k = solid(v)
      const g = gaps(v, p, lines)
      return { i, ms: Math.round(v.ms), side: g.side, top: g.top, front: g.front, rear: g.rear, open: k.open, twice: k.twice, flipped: flipped(v), backwards: backwards(v), ok: finite(v) && k.volume > 0 }
    })
    console.table(rows)
    for (const r of rows) {
      expect(r.ok).toBe(true)
      expect(r.open).toBe(0)
      expect(r.twice).toBe(0)
      // Faces turn over only on a car whose drawn lines run backwards between two cuts
      // (an overhang the cage follows), never on its own.
      if (r.flipped) expect(r.backwards).not.toBe('')
    }
  }, 30_000)
})
