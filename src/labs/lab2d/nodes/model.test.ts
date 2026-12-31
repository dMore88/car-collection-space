import { expect, it } from 'vitest'
import { BIGGEST, areasNow, reach, roomsOf, smallest, space, stoppedBy, stopsOf, withRooms } from './areas'
import { BOXY, COUPE, FLOOR, HANDLES, WINDOW_FIELDS, draw, floorOf, join, tidy, topOf, type Shape, type XY } from './model'
const turns = (l: XY[]) => { const q = l.filter((a, i) => !i || Math.hypot(a[0] - l[i - 1][0], a[1] - l[i - 1][1]) > 0.02); let [m, n] = [0, 0]; for (let i = 1; i < q.length - 1; i++) { const u = [q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]], v = [q[i + 1][0] - q[i][0], q[i + 1][1] - q[i][1]]; const t = (Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1]) * 180) / Math.PI; if (t > 0) m += t; else n -= t } return [m, n] }
const fields = [...HANDLES.flatMap((h) => h.fields), ...WINDOW_FIELDS]
const starts: [string, Shape][] = [['boxy', BOXY], ['coupe', COUPE]]
const all = (s: Shape) => (['side', 'front', 'rear', 'top'] as const).map((v) => draw(s, v))
it('starts are already tidy', () => { for (const s of [BOXY, COUPE]) { const t = tidy(s); for (const k of Object.keys(s)) expect([k, t[k]]).toEqual([k, s[k]]) } })
it('the boxy car has only straight lines', () => { for (const d of all(BOXY)) for (const l of [...Object.values(d.outline.sides), ...d.lines.map((x) => x.d)]) expect(l.length === 2 || !d.lines.some((x) => x.d === l) || turns(l).every((t) => t < 0.01 || Math.abs((t % 90)) < 0.01 || Math.abs((t % 90) - 90) < 0.01)).toBe(true) })
it.each(starts)('a round corner never turns the wrong way, and a line bends one way only: %s', (_, start) => {
  for (const f of fields) for (const v of [f.min, f.max]) {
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

const line = (s: Shape) => draw(s, 'side').outline.line
const gap = (s: Shape) => Math.min(...smallest(s).flatMap((a) => a.top.slice(1).flatMap((b, i) => Array.from({ length: 21 }, (_, k) => space(line(s), [a.top[i][0] + ((b[0] - a.top[i][0]) * k) / 20, a.top[i][1] + ((b[1] - a.top[i][1]) * k) / 20])))))
it('both starts leave room for the areas', () => { for (const s of [BOXY, COUPE]) expect(stopsOf(s)).toEqual([]) })
it('the areas now stay 2 px inside the car line, and hold the smallest ones', () => { for (const s of [BOXY, COUPE]) for (const a of areasNow(s)) for (const q of a.top) expect(space(line(s), q), a.id).toBeGreaterThan(1.99) })
it.each(starts)('no slider can enter an area, an arch or leave the box: %s', (_, start) => {
  for (const f of HANDLES.flatMap((h) => h.fields)) for (const v of [f.min, f.max]) expect(stopsOf(reach(start, { ...start, [f.key]: v })), `${f.key} ${v}`).toEqual([])
})
it.each(starts)('no drag can enter an area, an arch or leave the box: %s', (_, start) => {
  for (const h of HANDLES.filter((k) => k.at.side && k.kind !== 'line')) for (const to of [[0, 0], [800, 0], [0, 400], [800, 400], [400, 100]] as XY[]) {
    const s = reach(start, { ...start, ...h.move(start, 'side', to) }, h.id)
    expect(stopsOf(s), `${h.id} ${to}`).toEqual([])
  }
})
it('the hood goes down until something is there, and says what', () => {
  for (const [start, stop] of [[BOXY, ['motor']], [COUPE, ['motor']]] as [Shape, string[]][]) {
    const to = { ...start, 'cowl.y': 50 }, s = reach(start, to)
    expect(start['cowl.y'] - s['cowl.y']).toBeGreaterThan(4); expect(gap(s)).toBeGreaterThan(1.99)
    expect(stopsOf(tidy({ ...s, 'cowl.y': s['cowl.y'] - 0.5 }))).toEqual(stoppedBy(s, to)); expect(stoppedBy(s, to)).toEqual(stop)
  }
})
it('the wheels hold the motor and the trunk', () => {
  for (const s of [BOXY, COUPE]) {
    const [motor, , trunk] = smallest(s), [now, , back] = areasNow(s)
    expect((motor.foot[0][0] + motor.foot[1][0]) / 2).toBeCloseTo(s['wheel.front']); expect(trunk.foot[0][0]).toBe(s['wheel.rear'])
    expect(now.foot[0][0]).toBeLessThanOrEqual(motor.foot[0][0]); expect(back.foot[0][0]).toBe(s['wheel.rear'])
  }
})
type Move = [string, number, number]
const drive = (start: Shape, moves: Move[]) => moves.reduce((s, [id, x, y]) => reach(s, { ...s, ...HANDLES.find((h) => h.id === id)!.move(s, 'side', [x, y]) }, id), withRooms(start))
const long = (s: Shape) => s['rearBumper.x'] - s['frontBumper.x']
it.each(starts)('the biggest car is the one in the drawing, and the areas stop at their biggest size: %s', (_, start) => {
  const s = drive(start, [['frontBumper', -50, 200], ['rearBumper', 900, 200], ['hoodFront', -50, 400], ['frontChin', -50, 0], ['tailTop', 900, 400], ['tailCut', 900, 400], ['rearChin', 900, 0], ['cowl', 250, 400], ['glassEnd', 900, 400], ['roofStart', 300, 400], ['roofEnd', 900, 400], ['roofStart', 300, 400]])
  expect(long(s)).toBe(800); expect(s['wheel.front']).toBeLessThanOrEqual(135); expect(s['wheel.rear']).toBe(575)
  expect([s['roofStart.y'], s['roofEnd.y'], s['hoodFront.y'], s['tailTop.y']]).toEqual([285, 285, 207, 207]); expect(stopsOf(s)).toEqual([])
  for (const a of areasNow(s)) {
    expect(a.foot[1][0] - a.foot[0][0], a.id).toBeLessThanOrEqual(BIGGEST[a.id].long)
    for (const [, y] of a.top) expect(y - FLOOR, a.id).toBeLessThanOrEqual(BIGGEST[a.id].high)
  }
})
it.each(starts)('the smallest car is the one in the drawing: %s', (_, start) => {
  const s = drive(start, [['roofStart', 330, 100], ['roofEnd', 390, 100], ['frontBumper', 200, 90], ['rearBumper', 400, 90], ['tailTop', 400, 100], ['tailCut', 400, 90], ['rearChin', 400, 0], ['rearBumper', 400, 90]])
  expect(long(s)).toBeLessThan(520); expect(long(s)).toBeGreaterThan(510); expect([s['wheel.front'], s['wheel.rear']]).toEqual([180, 500]); expect(stopsOf(s)).toEqual([])
})
it.each(starts)('the roof is never taller than 40% of the length: %s', (_, start) => {
  const s = drive(start, [['roofStart', 330, 285], ['roofEnd', 480, 285], ['frontBumper', 200, 90], ['rearBumper', 400, 90]])
  expect(Math.max(...line(s).map((q) => q[1]))).toBeLessThanOrEqual(topOf(s) + 0.1); expect(topOf(s)).toBeLessThan(0.41 * long(s) + 20)
})
it.each(starts)('a chin goes up alone, and the floor stays: %s', (_, start) => {
  const s = drive(start, [['frontChin', start['frontChin.x'], 60]]), f = floorOf(s)
  expect(s['frontChin.y']).toBeGreaterThan(50); expect(s['rearChin.y']).toBe(start['rearChin.y']); expect([f[1][1], f[2][1]]).toEqual([FLOOR, FLOOR])
})
it('a room stays still until its node touches a side, and then goes with it', () => {
  const a = withRooms(COUPE), r = roomsOf(a).tailTop, inside = drive(COUPE, [['tailTop', r.x + 14, r.y + 14]]), out = drive(COUPE, [['tailTop', r.x + 10, r.y + 30]])
  expect(roomsOf(inside).tailTop).toEqual(r); expect(areasNow(inside)[2].top[1][1]).toBeCloseTo(areasNow(a)[2].top[1][1], 0)
  expect(roomsOf(out).tailTop.y).toBeCloseTo(r.y + 10, 0); expect(areasNow(out)[2].top[1][1]).toBeGreaterThan(areasNow(a)[2].top[1][1] + 5)
  for (const s of [inside, out]) for (const [id, q] of Object.entries(roomsOf(s))) { expect(s[`${id}.x`], id).toBeGreaterThanOrEqual(q.x - 0.1); expect(s[`${id}.x`], id).toBeLessThanOrEqual(q.x + q.w + 0.1) }
})
it.each(starts)('the rear window start goes up to the tallest roof from any roof: %s', (_, start) => {
  for (const y of [230, 260, 285]) for (const bow of [0, 20, 40]) { const a = drive({ ...start, 'roof.bow': bow }, [['roofStart', 330, y], ['roofEnd', 500, 400]]); expect(a['roofEnd.y'], `${y} ${bow}`).toBeGreaterThan(topOf(a) - 1) }
})
