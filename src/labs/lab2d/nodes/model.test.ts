import { expect, it } from 'vitest'
import { BOXY, COUPE, HANDLES, WINDOW_FIELDS, draw, join, tidy, type Shape, type XY } from './model'
const turns = (l: XY[]) => { const q = l.filter((a, i) => !i || Math.hypot(a[0] - l[i - 1][0], a[1] - l[i - 1][1]) > 0.02); let [m, n] = [0, 0]; for (let i = 1; i < q.length - 1; i++) { const u = [q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]], v = [q[i + 1][0] - q[i][0], q[i + 1][1] - q[i][1]]; const t = (Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1]) * 180) / Math.PI; if (t > 0) m += t; else n -= t } return [m, n] }
const fields = [...HANDLES.flatMap((h) => h.fields), ...WINDOW_FIELDS]
const all = (s: Shape) => (['side', 'front', 'rear', 'top'] as const).map((v) => draw(s, v))
it('starts are already tidy', () => { for (const s of [BOXY, COUPE]) { const t = tidy(s); for (const k of Object.keys(s)) expect([k, t[k]]).toEqual([k, s[k]]) } })
it('the boxy car has only straight lines', () => { for (const d of all(BOXY)) for (const l of [...Object.values(d.outline.sides), ...d.lines.map((x) => x.d)]) expect(l.length === 2 || !d.lines.some((x) => x.d === l) || turns(l).every((t) => t < 0.01 || Math.abs((t % 90)) < 0.01 || Math.abs((t % 90) - 90) < 0.01)).toBe(true) })
it('a round corner never turns the wrong way, and a line bends one way only', () => {
  for (const start of [BOXY, COUPE]) for (const f of fields) for (const v of [f.min, f.max]) {
    const s = tidy({ ...start, [f.key]: v })
    for (const d of all(s)) {
      for (const [k, l] of Object.entries(d.outline.sides)) expect(Math.min(...turns(l)), `${f.key} ${v} line ${k}`).toBeLessThan(0.5)
      for (const [k, l] of Object.entries(d.outline.corners)) expect(Math.min(...turns(l)), `${f.key} ${v} corner ${k}`).toBeLessThan(2)
      for (const n of [...d.outline.line, ...d.lines.flatMap((x) => x.d), ...d.glass.flat()].flat()) expect(Number.isFinite(n), `${f.key} ${v}`).toBe(true)
    }
  }
})
it('rounding keeps the ends of the line direction', () => { const r = join([{ at: [0, 0] }, { at: [0, 100], round: 10, id: 'a' }, { at: [100, 100] }], [{}, {}]); expect(Math.min(...turns(r.line))).toBeLessThan(0.01); expect(Math.max(...turns(r.line))).toBeGreaterThan(75) })
it('dragging a node puts it where the hand is', () => { for (const h of HANDLES) for (const v of Object.keys(h.at) as (keyof typeof h.at)[]) { const a = h.at[v]!(COUPE); const s = tidy({ ...COUPE, ...h.move(COUPE, v, a) }); const b = h.at[v]!(s); expect(Math.hypot(a[0] - b[0], a[1] - b[1]), h.id + v).toBeLessThan(0.3) } })
