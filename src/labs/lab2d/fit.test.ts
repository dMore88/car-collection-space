import { describe, expect, it } from 'vitest'
import { CUTS, ROWS, type XYZ } from './body'
import { COUPE_RANGE, COUPE_UNITS, DEFAULT_LINES, LINE_MAX, buildCoupe, paramsFromUnits, settle, type CoupeGeometry } from './coupe'
import { END_STEPS, fittedSkin } from './fit'
import { DEFAULT_TOP } from './plan'
import { bodyForLab3D } from './surface'
import { DRAWINGS, drawingOf, type DrawnType } from './drawings'
import { curvesOf, endPath, flatten, pt, sidePath } from './views'

type Flat = [number, number]
const STEP = 0.01
/** Comparing five cars takes seconds, more on a busy machine. */
const COMPARE_MS = 20_000

/** The farthest the skin reaches at every centimeter: along `axis`, measured on `out`. */
function reach(skin: XYZ[][], axis: number, out: number, sign: 1 | -1): Map<number, number> {
  const best = new Map<number, number>()
  const edge = (a: XYZ, b: XYZ) => {
    const [lo, hi] = [Math.min(a[axis], b[axis]), Math.max(a[axis], b[axis])]
    for (let k = Math.ceil(lo / STEP); k * STEP <= hi; k++) {
      const v = a[axis] === b[axis] ? a[out] : a[out] + ((b[out] - a[out]) * (k * STEP - a[axis])) / (b[axis] - a[axis])
      const old = best.get(k)
      if (old === undefined || v * sign > old * sign) best.set(k, v)
    }
  }
  skin.forEach((cut, i) => cut.forEach((p, j) => {
    if (j) edge(cut[j - 1], p)
    if (i) edge(skin[i - 1][j], p)
    if (i && j) edge(skin[i - 1][j - 1], p)
  }))
  return best
}
/** How far a point is from a line. */
const away = (line: Flat[], [a, b]: Flat) => {
  let near = Infinity
  for (let i = 1; i < line.length; i++) {
    const [p, q] = [line[i - 1], line[i]]
    if (Math.min(p[0], q[0]) - a > near || a - Math.max(p[0], q[0]) > near) continue
    const [u, v] = [q[0] - p[0], q[1] - p[1]]
    const t = Math.min(1, Math.max(0, ((a - p[0]) * u + (b - p[1]) * v) / (u * u + v * v || 1)))
    near = Math.min(near, Math.hypot(p[0] + u * t - a, p[1] + v * t - b))
  }
  return near
}
/** Both ways: from the skin's edge to the drawing, and from the drawing to the skin's edge. */
function gap(have: Map<number, number>, line: Flat[], from: number, to: number, also = line, walls?: Flat) {
  const mine = [...have].map(([k, v]): Flat => [k * STEP, v]).sort((p, q) => p[0] - q[0])
  if (walls) {
    mine.unshift([walls[0], 0])
    mine.push([walls[1], 0])
  }
  let [worst, where] = [0, 0]
  const look = (p: Flat, other: Flat[]) => {
    if (p[0] < from || p[0] > to) return
    const d = away(other, p)
    if (d > worst) [worst, where] = [d, p[0]]
  }
  for (const p of mine) look(p, line)
  for (const p of also) look(p, mine)
  return { cm: Math.round(worst * 1000) / 10, where: Math.round(where * 100) / 100 }
}

/** The side outline and the edge from above. The side without the wheel arches: on a low hood they cut through it. */
function drawn(g: CoupeGeometry) {
  const { first, last, at, dx } = sidePath(g)
  const h = g.hardpoints
  const over = flatten(`M ${pt(first)} ${curvesOf(g)}`).map((p): Flat => [p.x, p.y])
  const under: Flat[] = [first, at(h.frontAxleX - dx), at(h.rearAxleX + dx), last].map((p) => [p.x, p.y])
  return { over, side: [...over, ...under.slice(0, -1).reverse()], top: g.top.body.map((p): Flat => [p.x, p.z]) }
}

/** Largest gap between the skin and each drawing, in centimeters. */
function gaps(g: CoupeGeometry, skin = fittedSkin(g)) {
  const h = g.hardpoints
  const { side, top } = drawn(g)
  // The center line of the skin, all the way around.
  const center = [...skin.map((c) => c[0]), ...skin.map((c) => c[c.length - 1]).reverse()].map((p): Flat => [p[0], p[1]])
  const [f, r] = Object.values(drawingOf(g.car.archetype).ends).map((art) => flatten(endPath(g, art)).map((p): Flat => [p.y, p.x]))
  // Seen from an end, a solid car shows the wider of the two drawings.
  const wide: Flat[] = []
  const widest = (line: Flat[], y: number) => Math.max(0, ...line.slice(1).map((q, i) => ((line[i][0] - y) * (q[0] - y) > 0 ? 0 : line[i][0] === q[0] ? Math.max(line[i][1], q[1]) : line[i][1] + ((q[1] - line[i][1]) * (y - line[i][0])) / (q[0] - line[i][0]))))
  for (let y = g.params.rideHeight; y <= h.height; y += STEP) wide.push([y, Math.max(widest(f, y), widest(r, y))])
  return {
    over: gap(reach(skin, 0, 1, 1), side, 0.01, h.length - 0.01, []),
    under: gap(reach(skin, 0, 1, -1), side, 0.01, h.length - 0.01, []),
    missed: { cm: Math.round(Math.max(...side.map((p) => away(center, p))) * 1000) / 10, where: 0 },
    top: gap(reach(skin, 0, 2, 1), top, 0, h.length, top, [Math.min(...skin.flat().map((p) => p[0])), Math.max(...skin.flat().map((p) => p[0]))]),
    ends: gap(reach(skin, 1, 2, 1), wide, g.params.rideHeight + 0.03, h.height - 0.01),
  }
}

/** The deepest any line of the skin runs backward along the car, in centimeters. Center to window base step back at the tail cut: it leans. */
function folds(g: CoupeGeometry) {
  const skin = fittedSkin(g)
  let worst = 0
  for (let j = 40; j <= 70; j++) for (let i = 13; i < 143; i++) worst = Math.max(worst, skin[i - 1][j][0] - skin[i][j][0])
  return Math.round(worst * 1000) / 10
}

let seed = 7
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const pick = ({ min, max, step }: { min: number; max: number; step: number }) => min + Math.round((rnd() * (max - min)) / step) * step
const steps = (keys: object) => Object.fromEntries(Object.keys(keys).map((k) => [k, Math.round(rnd() * LINE_MAX)]))
const anyCar = (type: DrawnType = 'coupe') => buildCoupe(paramsFromUnits(settle(Object.fromEntries(Object.entries(COUPE_RANGE).map(([k, r]) => [k, pick(r)])) as typeof COUPE_UNITS)), steps(DEFAULT_LINES) as typeof DEFAULT_LINES, steps(DEFAULT_TOP) as typeof DEFAULT_TOP, {}, type)

/** The biggest jump between two steps along, outside the lip itself: a crumple shows up here and not in any outline. */
function crumple(g: CoupeGeometry) {
  const skin = fittedSkin(g).slice(END_STEPS, -END_STEPS)
  let worst = 0
  for (let i = 1; i < skin.length - 1; i++)
    for (let j = 1; j < 40; j++) {
      const bend = (c: number) => skin[i - 1][c][1] - 2 * skin[i][c][1] + skin[i + 1][c][1]
      worst = Math.max(worst, Math.abs(bend(j) - (bend(j - 1) + bend(j + 1)) / 2))
    }
  return worst * 100
}

const less = (a: XYZ, b: XYZ) => a.map((v, k) => v - b[k])
/** Which way each face of the skin points, one per quad; its size counts too. */
const facing = (skin: XYZ[][]) =>
  skin.slice(1).map((cut, i) =>
    cut.slice(1).map((p, j) => {
      const [a, b] = [less(p, skin[i][j]), less(skin[i][j + 1], cut[j])]
      return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
    }),
  )
/** Degrees between two faces. */
const turn = (a: number[], b: number[]) => {
  const size = Math.hypot(...a) * Math.hypot(...b)
  return size < 1e-14 ? 0 : (Math.acos(Math.min(1, Math.max(-1, (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / size))) * 180) / Math.PI
}
/** Neighbors that turn away from each other by more than a right angle and a bit: the skin folds there. */
const turned = (skin: XYZ[][]) => {
  const n = facing(skin)
  return n.flatMap((row, i) => row.flatMap((a, j) => [n[i + 1]?.[j], row[j + 1]].filter((b) => b && turn(a, b) > 95))).length
}
/** How far the nose and the tail are from the shape both drawings give them, in centimeters: at least as far back as each view puts it, at most both together. */
const offFace = (g: CoupeGeometry) => {
  const skin = fittedSkin(g)
  const { side, top } = drawn(g)
  const loop = [...side, side[0]]
  const middle = g.hardpoints.length / 2
  return Math.max(
    ...[true, false].map((front) => {
      const half = (line: Flat[]) => line.filter(([x]) => x < middle === front)
      const at = (line: Flat[], v: number) => {
        const xs = line.slice(1).flatMap((q, i) => ((line[i][1] - v) * (q[1] - v) > 0 || q[1] === line[i][1] ? [] : [line[i][0] + ((q[0] - line[i][0]) * (v - line[i][1])) / (q[1] - line[i][1])]))
        return front ? Math.min(...xs) : Math.max(...xs)
      }
      const [down, across] = [half(loop), half(top)]
      const ends = front ? skin.slice(4, END_STEPS) : skin.slice(-END_STEPS, -4)
      const start = at(across, 0.001)
      return Math.max(...ends.flat().filter((p) => p[2] > 0.01 && p[1] > g.params.rideHeight + 0.06).map(([x, y, z]) => {
        const [by, bySide, byTop] = [x, at(down, y), at(across, z)].map((v) => Math.abs(v - start))
        return Math.max(Math.max(bySide, byTop) - by, by - bySide - byTop)
      })) * 100
    }),
  )
}

const base = buildCoupe(paramsFromUnits(COUPE_UNITS))
const cars = Array.from({ length: 40 }, () => anyCar())
const most = (g: CoupeGeometry) => Math.max(...Object.values(gaps(g)).map((v) => v.cm))

describe('The skin the 3D Lab builds', () => {
  it('matches the drawing of the default car within 1 cm, in every view', () => {
    expect(most(base)).toBeLessThan(1)
  })
  it.each([0, 1, 2, 3, 4, 5, 6, 7])('matches the drawing of unusual cars within 3 cm, group %i', (n) => {
    for (const g of cars.slice(n * 5, n * 5 + 5)) expect(most(g)).toBeLessThan(3)
  }, COMPARE_MS)
  it('never runs backward along the car, and has no broken numbers', () => {
    for (const g of [base, ...cars]) {
      expect(folds(g)).toBe(0)
      expect(fittedSkin(g).flat(2).every(Number.isFinite)).toBe(true)
    }
  })
  it('has no face turned over on the default car, under the sill included', () => expect(turned(fittedSkin(base))).toBe(0))
  it('gives the nose and the tail the shape of the drawings, with nothing fanning into the middle', () => {
    for (const g of [base, ...cars]) expect(offFace(g)).toBeLessThan(0.5)
  })
  it('has no crumples', () => expect(crumple(base)).toBeLessThan(1))
  it('is closed: both ends are one point on the center line, and so are the roof and the floor', () => {
    for (const g of [base, ...cars.slice(0, 10)]) {
      const skin = fittedSkin(g)
      for (const end of [skin[0], skin[skin.length - 1]]) for (const p of end) expect(Math.hypot(...p.map((v, k) => v - end[0][k]))).toBeLessThan(1e-6)
      for (const cut of skin) expect([cut[0][2], cut[cut.length - 1][2]]).toEqual([0, 0])
    }
  })
})

describe('The fourteen cuts', () => {
  it('keep every lower line running to the back, on any car', () => {
    for (const g of [base, ...Array.from({ length: 200 }, anyCar)])
      for (const row of ['shoulder', 'widest', 'tuck', 'sill', 'bottom'] as const) {
        const line = g.body.grid.map((cut) => cut[ROWS.indexOf(row)][0])
        expect(line.every((x, i) => i === 0 || x >= line[i - 1] - 1e-9), row).toBe(true)
      }
  })
})

describe('What goes with the skin', () => {
  const data = bodyForLab3D(base)
  it('says where each named cut and line is', () => {
    expect(data.skin.cuts).toHaveLength(data.cuts.length)
    const at = data.skin.points[data.skin.cuts[data.cuts.indexOf('roofStart')]][data.skin.rows.center]
    expect(at[0]).toBeCloseTo(base.car.points.roofStart.x, 1)
    expect(at[1]).toBeCloseTo(base.car.points.roofStart.y, 1)
  })
  it('puts the glass where the side and top views draw it', () => {
    const { windshield, sideWindow, rearWindow, pillar } = data.glass
    expect(sideWindow.map(([x, y]) => ({ x, y }))).toEqual(base.window)
    expect(windshield.slice(0, base.top.windshield.base.length).map(([x, , z]) => ({ x, z }))).toEqual(base.top.windshield.base)
    for (const line of [windshield, rearWindow]) expect([line[0][2], line[line.length - 1][2]]).toEqual([0, 0])
    expect(windshield[0][1]).toBeLessThan(windshield[windshield.length - 1][1])
    expect(pillar[0][1]).toBeGreaterThan(pillar[pillar.length - 1][1])
    for (const g of cars.slice(0, 10)) for (const p of Object.values(bodyForLab3D(g).glass).flat()) expect(p.every(Number.isFinite) && p[2] >= 0).toBe(true)
  })
  it('keeps each tire inside the body, in front of the wall of its opening', () => {
    for (const g of [base, ...cars.slice(0, 10)]) {
      const { wheels, arches } = bodyForLab3D(g)
      for (const k of ['front', 'rear'] as const) {
        const [, y, z] = wheels[k].center
        expect(y).toBe(wheels[k].radius)
        expect(z + wheels[k].width / 2).toBeLessThan(g.params.width / 2)
        expect(z - wheels[k].width / 2).toBeGreaterThan(arches[k].inner)
        expect(arches[k].inner).toBeGreaterThan(0)
      }
    }
  })
  it('tells the side of the car each detail is on', () => {
    expect(Object.fromEntries(Object.entries(data.details).map(([k, d]) => [k, d.face]))).toEqual({ headlight: 'front', grille: 'front', intake: 'front', taillight: 'rear', plate: 'rear', diffuser: 'rear', exhaust: 'rear', handle: 'side' })
  })
})

describe('The skin of the muscle car', () => {
  const { units, top } = DRAWINGS.muscle
  const muscle = buildCoupe(paramsFromUnits(units), DEFAULT_LINES, top, {}, 'muscle')
  const others = Array.from({ length: 40 }, () => anyCar('muscle'))
  it('matches its drawing within 1 cm, in every view', () => {
    expect(most(muscle)).toBeLessThan(1)
  })
  it.each([0, 1, 2, 3, 4, 5, 6, 7])('matches the drawing of unusual cars within 3 cm, group %i', (n) => {
    for (const g of others.slice(n * 5, n * 5 + 5)) expect(most(g)).toBeLessThan(3)
  }, COMPARE_MS)
  it('never runs backward along the car, and has no broken numbers', () => {
    for (const g of [muscle, ...others]) {
      expect(folds(g)).toBe(0)
      expect(fittedSkin(g).flat(2).every(Number.isFinite)).toBe(true)
    }
  })
  it('has no crumples and no folded faces', () => {
    expect(crumple(muscle)).toBeLessThan(1)
    // The lip at the end of the trunk is a true sharp edge: there the skin does turn back.
    const lip = END_STEPS + CUTS.indexOf('tailTop') * 10
    const skin = fittedSkin(muscle)
    expect([turned(skin.slice(0, lip - 1)), turned(skin.slice(lip + 1))]).toEqual([0, 0])
  })
})
