import { describe, expect, test } from 'vitest'
import { buildBase, PANELS, SIZE } from './base'

describe('base coupe cage', () => {
  const car = buildBase()
  test('stays a low-poly cage: about 200 points per half', () => {
    expect(car.halfPoints).toBeGreaterThan(150)
    expect(car.halfPoints).toBeLessThan(260)
  })
  test('no edge is shared by more than two faces, every panel is used', () => {
    const edges = new Map<string, number>()
    for (const { quad } of car.faces)
      for (let i = 0; i < 4; i++) {
        const [a, b] = [quad[i], quad[(i + 1) % 4]].sort((p, q) => p - q)
        edges.set(`${a},${b}`, (edges.get(`${a},${b}`) ?? 0) + 1)
      }
    expect([...edges.values()].every((n) => n <= 2)).toBe(true)
    for (const p of PANELS) expect(car.faces.some((f) => f.panel === p)).toBe(true)
  })
  test('matches the real sizes within 3 cm', () => {
    const xs = car.points.map((p) => p[0])
    const zs = car.points.map((p) => p[2])
    const ys = car.points.map((p) => p[1])
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(SIZE.length, 1)
    expect(Math.abs(Math.max(...zs) - Math.min(...zs) - SIZE.width)).toBeLessThan(0.03)
    expect(Math.abs(Math.max(...ys) - SIZE.height)).toBeLessThan(0.03)
  })
})
