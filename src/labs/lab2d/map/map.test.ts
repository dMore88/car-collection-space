import { describe, expect, it } from 'vitest'
import { DEFAULT_LINES, buildCoupe, paramsFromUnits } from '../coupe'
import { COUPE } from '../drawings/coupe'
import { curvesOf, endPath, flatten, pt } from '../views'
import { COUPE_MAP as MAP } from './coupe'
import { BOX, WHEEL_PX, add, faceGrid, faceMesh, linesBetween, minus, outward, size, stretches, trace, type XYZ } from './map'
import { VIEWS, reach, see, viewOf, type XY } from './views'

const faces = Object.entries(MAP.panels).flatMap(([name, { faces }]) => faces.map((face, i) => ({ name, i, face })))
/** Where a line is at one place, the farthest if it passes more than once. */
const readAt = (line: XY[], v: number) =>
  Math.max(...line.slice(1).flatMap((b, i) => { const a = line[i]; return Math.min(a[0], b[0]) <= v && v <= Math.max(a[0], b[0]) ? [a[1] + ((b[1] - a[1]) * (v - a[0])) / (b[0] - a[0] || 1)] : [] }))
const steps = (from: number, to: number, by: number) => Array.from({ length: Math.floor((to - from) / by) + 1 }, (_, k) => from + k * by)

describe('the coupe map', () => {
  it('fits the box', () => {
    for (const [x, y, z] of Object.values(MAP.points)) {
      expect(x >= 0 && x <= BOX.length).toBe(true)
      expect(y >= 0 && y <= BOX.height).toBe(true)
      expect(z >= 0 && z <= BOX.width / 2).toBe(true)
    }
    expect(MAP.wheels.front.radius * 2).toBe(WHEEL_PX)
  })

  it('uses every point, and every line joins known ones', () => {
    const used = new Set(Object.values(MAP.lines).flatMap((l) => l.points))
    expect([...used].sort()).toEqual(Object.keys(MAP.points).sort())
    for (const { points, corners = {} } of Object.values(MAP.lines)) for (const k of Object.keys(corners)) expect(points).toContain(k)
  })

  it('goes through its points exactly', () => {
    for (const [name, { points }] of Object.entries(MAP.lines))
      stretches(MAP, name).forEach((s, i) => {
        expect(s[0]).toEqual(MAP.points[points[i]])
        expect(s[s.length - 1]).toEqual(MAP.points[points[i + 1]])
      })
  })

  it('closes every face with exactly one line per step', () => {
    for (const { face } of faces)
      face.forEach((walk, k) => {
        expect(walk[walk.length - 1]).toBe(face[(k + 1) % face.length][0])
        walk.slice(1).forEach((b, i) => expect(linesBetween(MAP, walk[i], b), `${walk[i]} – ${b}`).toHaveLength(1))
      })
  })

  it('leaves no hole: every edge has a panel on both sides, except the center and the arches', () => {
    const count = new Map<string, number>()
    for (const { face } of faces)
      for (const walk of face)
        walk.slice(1).forEach((to, i) => {
          const [line] = linesBetween(MAP, walk[i], to)
          const { points } = MAP.lines[line]
          const [a, b] = [points.indexOf(walk[i]), points.indexOf(to)].sort((p, q) => p - q)
          for (let k = a; k < b; k++) count.set(`${line} ${points[k]}`, (count.get(`${line} ${points[k]}`) ?? 0) + 1)
        })
    const single = [...count].filter(([, n]) => n !== 2).map(([k]) => k.split(' ')[0])
    expect(new Set(single)).toEqual(new Set(['center', 'archFront', 'archRear', 'floor', 'floorSide', 'floorSideRear', 'floorAcrossFront', 'floorAcrossBehindFront', 'floorAcrossRear', 'floorAcrossBehindRear']))
  })

  it('paints without gaps: only the wheel openings stay open', () => {
    const edges = new Set<string>()
    const name = (p: XYZ) => p.map((v) => v.toFixed(6)).join()
    for (const { name: panel, face } of faces) {
      const { points, triangles } = faceMesh(MAP, panel, face)
      for (const t of triangles)
        t.forEach((a, k) => {
          const edge = `${name(points[a])}|${name(points[t[(k + 1) % 3]])}`
          expect(edges.has(edge), edge).toBe(false)
          edges.add(edge)
        })
    }
    const open = [...edges].map((e) => e.split('|')).filter(([a, b]) => !edges.has(`${b}|${a}`)).map((e) => e.map((p) => p.split(',').map(Number)))
    const onArch = ([x, y]: number[]) => Object.entries(MAP.wheels).some(([w, { x: cx, y: cy }]) => Math.abs(Math.hypot(x - cx, y - cy) - MAP.arches[w as 'front'].radius) < 0.001)
    const onWell = ([, y, z]: number[]) => y === MAP.points.wellFront[1] && z === MAP.points.wellFront[2]
    const atCenter = ([, , z]: number[]) => z === 0
    expect(open.filter((e) => ![onArch, onWell, atCenter].some((is) => e.every(is)))).toEqual([])
  })

  it('folds no panel over itself', () => {
    for (const { name, i, face } of faces) {
      const { points, triangles } = faceMesh(MAP, name, face)
      const ways = triangles.map(([a, b, c]) => {
        const [u, v] = [minus(points[b], points[a]), minus(points[c], points[a])]
        return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
      })
      const all = [0, 1, 2].map((k) => ways.reduce((s, w) => s + w[k], 0))
      for (const w of ways) expect(w[0] * all[0] + w[1] * all[1] + w[2] * all[2], `${name} ${i}`).toBeGreaterThan(0)
    }
  })

  it('turns every face to the outside', () => {
    for (const { name, i, face } of faces) {
      const grid = faceGrid(MAP, name, face)
      const [x, y, z] = outward(grid)
      const middle = grid[4][4]
      const out = name === 'floor' ? -y : z + (middle[1] > 100 ? y : 0) + (middle[0] < 200 ? -x / 2 : middle[0] > 560 ? x / 2 : 0)
      expect(out, `${name} ${i}`).toBeGreaterThan(0.15)
    }
  })

  it('keeps the arches round', () => {
    for (const [wheel, name] of [['front', 'archFront'], ['rear', 'archRear']] as const)
      for (const [x, y] of trace(MAP, name)) expect(Math.hypot(x - MAP.wheels[wheel].x, y - MAP.wheels[wheel].y)).toBeCloseTo(MAP.arches[wheel].radius, 6)
  })

  it('covers the tires', () => {
    for (const { x, radius, outer } of Object.values(MAP.wheels)) for (const [at, z] of reach(MAP, 0)) if (Math.abs(at - x) <= radius) expect(z).toBeGreaterThan(outer)
  })

  it('puts the lamps, the grille and the handle on their panels', () => {
    const off = (p: XYZ, [a, b, c]: [XYZ, XYZ, XYZ]) => {
      // Closest point of a small triangle, by trying a fine net of it.
      let best = Infinity
      for (let i = 0; i <= 12; i++) for (let j = 0; j <= 12 - i; j++) best = Math.min(best, size(minus(p, add(add(a, minus(b, a), i / 12), minus(c, a), j / 12))))
      return best
    }
    for (const [name, { panels, points }] of Object.entries(MAP.openings))
      for (const p of points) {
        const near = faces.filter((f) => panels.includes(f.name)).flatMap(({ name: panel, face }) => {
          const g = faceGrid(MAP, panel, face)
          return g.slice(1).flatMap((row, i) => row.slice(1).flatMap((q, j): [XYZ, XYZ, XYZ][] => [[g[i][j], g[i + 1][j], q], [g[i][j], q, g[i][j + 1]]]))
        }).filter((t) => t.some((q) => size(minus(p, q)) < 25))
        expect(Math.min(...near.map((t) => off(p, t))), name).toBeLessThan(1)
      }
  })

  it('keeps the window frame one width beside the front window', () => {
    const flat = (name: string) => trace(MAP, name).map(([x, y]): XY => [x, y])
    const inner = flat('windowLine')
    const near = ([x, y]: XY) =>
      Math.min(...inner.slice(1).map((b, i) => {
        const a = inner[i]
        const [dx, dy] = [b[0] - a[0], b[1] - a[1]]
        const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy)))
        return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy)
      }))
    // From just above the hood to where the rear window starts to open the frame.
    const outer = [...flat('windshieldEdge'), ...flat('roofEdge')].filter(([x]) => x > 240 && x < 440)
    for (const p of outer) expect(Math.abs(near(p) - 7.3), `x ${p[0]}`).toBeLessThan(1)
  })

  it('draws the windshield and the rear window from the side', () => {
    const { outline, lines } = viewOf(MAP, 'side')
    for (const name of ['windshieldEdge', 'rearWindowEdge']) {
      const edge = lines.find((l) => l.name === name)!.points
      // The glass is round, so a strip of it stays between the outline and the frame.
      for (const [x, y] of edge) expect(readAt(outline, x) - y, `${name} x ${x}`).toBeGreaterThan(2.5)
    }
  })

  it('names places that exist', () => {
    for (const place of Object.values(MAP.places)) if ('panel' in place) expect(MAP.panels).toHaveProperty(place.panel)
  })
})

describe('the four views', () => {
  it('show every point at the same place', () => {
    for (const p of Object.values(MAP.points)) {
      const [s, t, f, r] = (['side', 'top', 'front', 'rear'] as const).map((v) => see(v, p))
      expect([s[0], s[1], t[1]]).toEqual([...p])
      expect([t[0], f[1], f[0]]).toEqual([...p])
      expect(r).toEqual(f)
    }
    for (const v of VIEWS) expect(viewOf(MAP, v).lines.length).toBeGreaterThan(0)
  })

  it('have one outline from the front and the rear', () => {
    expect(viewOf(MAP, 'front').outline).toEqual(viewOf(MAP, 'rear').outline)
  })

  it('have no panel above the side outline', () => {
    const top = viewOf(MAP, 'side').outline
    for (const { name, face } of faces) for (const [x, y] of faceGrid(MAP, name, face).flat()) if (x > 12 && x < 634) expect(y).toBeLessThan(readAt(top, x) + 1)
  })
})

describe('against the approved drawing', () => {
  const PX = 0.0063
  const g = buildCoupe(paramsFromUnits(COUPE.units), DEFAULT_LINES, COUPE.top)
  const px = (d: string) => flatten(d).map((p): XY => [p.x / PX, p.y / PX])
  const turned = (l: XY[]) => l.map(([a, b]): XY => [b, a])

  it('keeps the side view', () => {
    const before = px(`M ${pt(g.outline[0].p0)} ${curvesOf(g)}`)
    const now = viewOf(MAP, 'side').outline
    for (const x of steps(20, 635, 5)) expect(Math.abs(readAt(now, x) - readAt(before, x)), `x ${x}`).toBeLessThan(1)
  })

  it('moves the outline of the other views by less than 4 px', () => {
    const now = turned(viewOf(MAP, 'front').outline)
    for (const end of [COUPE.ends.front, COUPE.ends.rear]) {
      const before = turned(px(endPath(g, end)))
      for (const y of steps(30, 192, 4)) expect(Math.abs(readAt(now, y) - readAt(before, y)), `y ${y}`).toBeLessThan(4)
    }
    const above = g.top.body.map(({ x, z }): XY => [x / PX, z / PX])
    const top = viewOf(MAP, 'top').outline
    for (const x of steps(20, 650, 5)) expect(Math.abs(readAt(top, x) - readAt(above, x)), `x ${x}`).toBeLessThan(4)
  })
})
