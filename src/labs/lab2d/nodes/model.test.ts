import { expect, it } from 'vitest'
import { areaEnd, areaTop, WALL, WINDOW, changeSize, reach, smallest, stoppedBy, stopsOf } from './areas'
import { beside, BOXY, COUPE, FLOOR, HANDLES, OUTLINE, PUSHED, SIZES, SMALL, WINDOW_FIELDS, boxOf, draw, floorOf, isRound, join, limitsOf, maxWide, measureOf, roomOf, sizeOf, tidy, topOf, radiusOf, roofLow, ROUND, touching, windowLine, windowOf, zoneOf, type Shape, type XY } from './model'
const turns = (l: XY[]) => { const q = l.filter((a, i) => !i || Math.hypot(a[0] - l[i - 1][0], a[1] - l[i - 1][1]) > 0.02); let [m, n] = [0, 0]; for (let i = 1; i < q.length - 1; i++) { const u = [q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]], v = [q[i + 1][0] - q[i][0], q[i + 1][1] - q[i][1]]; const t = (Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1]) * 180) / Math.PI; if (t > 0) m += t; else n -= t } return [m, n] }
const fields = [...HANDLES.flatMap((h) => h.fields), ...WINDOW_FIELDS]
const starts: [string, Shape][] = [['boxy', BOXY], ['coupe', COUPE], ['small boxy', changeSize(BOXY, 'small')], ['small coupe', changeSize(COUPE, 'small')], ['my small car', SMALL]]
/** The same car without roundness: the tests of the sharp lines use it. */
const sharp = (s: Shape): Shape => Object.fromEntries(Object.entries(s).filter(([k]) => !isRound(k))), flats = starts.map(([n, s]): [string, Shape] => [n, sharp(s)])
const all = (s: Shape) => (['side', 'front', 'rear', 'top'] as const).map((v) => draw(s, v))
it('starts are already tidy', () => { for (const s of [BOXY, COUPE, SMALL]) { const t = tidy(s); for (const k of Object.keys(s)) expect([k, t[k]]).toEqual([k, s[k]]) } })
it('the boxy cars have only sharp corners', () => { for (const c of [BOXY, SMALL]) expect(draw(c, 'side').outline.line.filter((a, i, l) => !i || Math.hypot(a[0] - l[i - 1][0], a[1] - l[i - 1][1]) > 0.02)).toEqual(OUTLINE.map((k) => [c[`${k}.x`], c[`${k}.y`]])) })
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
it('both starts leave room for the areas', () => { for (const [n, s] of starts) expect(stopsOf(s), n).toEqual([]) })
it.each(starts)('no slider can enter an area, an arch or leave the box: %s', (_, start) => {
  for (const f of HANDLES.flatMap((h) => h.fields)) for (const v of [f.min, f.max]) expect(stopsOf(reach(start, { ...start, [f.key]: v })), `${f.key} ${v}`).toEqual([])
})
it.each(starts)('no drag can enter an area, an arch or leave the box: %s', (_, start) => {
  for (const h of HANDLES.filter((k) => k.at.side)) for (const to of [[0, 0], [800, 0], [0, 400], [800, 400], [400, 100]] as XY[]) {
    const s = reach(start, { ...start, ...h.move(start, 'side', to) }, h.id)
    expect(stopsOf(s), `${h.id} ${to}`).toEqual([])
  }
})
it('both starts have every node in its box, and the lines in the side view are straight', () => {
  for (const [, s] of starts) for (const id of OUTLINE) { const [a, b, c, d] = boxOf(s, id); expect(s[`${id}.x`], id).toBeGreaterThanOrEqual(a - 0.1); expect(s[`${id}.x`], id).toBeLessThanOrEqual(b + 0.1); expect(s[`${id}.y`], id).toBeGreaterThanOrEqual(c); expect(s[`${id}.y`], id).toBeLessThanOrEqual(d) }
  for (const l of Object.values(draw(COUPE, 'side').outline.sides)) expect(Math.max(...turns(l))).toBeLessThan(0.01)
})
it('the areas never change their shape, and no drag moves them or the wheels', () => {
  const shapeOf = (s: Shape) => smallest(s).map((a) => [...a.top, ...a.foot].map(([x, y]) => [Math.round((x - a.foot[0][0]) * 10) / 10, y]))
  for (const [n, start] of starts) {
    const far = drive(start, [['frontBumper', 0, 90], ['rearBumper', 800, 90], ['frontChin', 0, 75], ['rearChin', 800, 60], ['rearBumper', 0, 90]])
    expect(smallest(far), n).toEqual(smallest(start)); expect(shapeOf(far), n).toEqual(shapeOf(start)); expect(OUTLINE.map((k) => boxOf(far, k)), n).toEqual(OUTLINE.map((k) => boxOf(start, k)))
  }
})
it('a change of size keeps the style: straight stays straight, and the big coupe comes back', () => {
  const square = { ...BOXY, 'hoodFront.x': 19, 'hoodFront.y': 176, 'roofStart.x': 250, 'roofStart.y': 226, 'roof.y': 226, 'roofEnd.x': 600, 'roofEnd.y': 226 }
  expect(stopsOf(square)).toEqual([])
  const small = changeSize(square, 'small'), t = (k: string) => small[`${k}.y`], x = (k: string) => small[`${k}.x`]
  expect(sizeOf(small)).toBe('small'); expect([t('roof'), t('roofEnd')]).toEqual([t('roofStart'), t('roofStart')]); expect(x('roofEnd')).toBe(x('glassEnd')); expect([x('nose'), x('hoodFront'), x('frontChin')]).toEqual(Array(3).fill(x('frontBumper')))
  const back = changeSize(changeSize(COUPE, 'small'), 'large'); for (const k of OUTLINE) expect(Math.abs(back[`${k}.x`] - COUPE[`${k}.x`]), k).toBeLessThan(0.5)
  // In the large car the rear boxes are as long as the front ones.
  const deep = (id: string) => { const [a, b] = boxOf(BOXY, id); return b - a }; expect(['tailTop', 'tailCut', 'rearBumper', 'rearChin'].map(deep)).toEqual(['hoodFront', 'nose', 'frontBumper', 'frontChin'].map(deep))
  expect([SIZES.small.rear, SIZES.large.rear].map((x) => x - WALL)).toEqual([250, 350])
  expect([SIZES.small.to - SIZES.small.from, SIZES.large.to - SIZES.large.from]).toEqual([550, 759])
})
type Move = [string, number, number]
/** The same as a drag: what the hood pushed up stays up. */
const drive = (start: Shape, moves: Move[]) => moves.reduce((s, [id, x, y]) => reach(s, { ...s, ...HANDLES.find((h) => h.id === id)!.move(s, 'side', [x, y]) }, id), start)
const long = (s: Shape) => s['rearBumper.x'] - s['frontBumper.x']
it.each(starts)('the hood front takes the hood and the windshield base up, and leaves them there: %s', (_, start) => {
  start = drive(start, [['roof', start['roof.x'], 240], ['roofStart', start['roofStart.x'], 240], ['roofEnd', start['roofEnd.x'], 240]])
  const x = start['hoodFront.x'], H = SIZES[sizeOf(start)].high.hood, up = drive(start, [['hoodFront', x, 200]]), down = drive(up, [['hoodFront', x, 140]])
  expect([up['hoodFront.y'], up['hood.y'], up['cowl.y']]).toEqual([H, H, H]); expect([down['hoodFront.y'], down['hood.y'], down['cowl.y']]).toEqual([140, H, H])
  expect(PUSHED.filter((k) => k !== 'roof.y').every((k) => up[k] === H)).toBe(true)
  const low = { ...up, 'cowl.y': 150 }, s = reach(up, low, 'cowl'); expect(s['cowl.y']).toBe(H); expect(stoppedBy(s, low, 'cowl')).toEqual(['hood'])
})
it.each(starts)('the hood never goes down to the windshield, for any drag: %s', (_, start) => {
  for (const h of OUTLINE) for (const to of [[0, 0], [800, 0], [0, 400], [800, 400], [200, 150]] as XY[]) { const s = drive(start, [[h, ...to]]); expect(s['hood.y'], h).toBeGreaterThanOrEqual(s['hoodFront.y']); expect(s['cowl.y'], h).toBeGreaterThanOrEqual(s['hood.y']) }
})
it.each(starts)('every node moves alone in its box, except the hood and the ends of the roof: %s', (_, start) => {
  const pushed: Record<string, string[]> = { hoodFront: ['hood', 'cowl'], hood: ['cowl'], cowl: ['hood'], roofStart: ['roof'], roofEnd: ['roof'] }
  for (const h of OUTLINE) for (const to of [[0, 0], [800, 0], [0, 400], [800, 400]] as XY[]) {
    const s = drive(start, [[h, ...to]])
    for (const k of OUTLINE) if (k !== h && !pushed[h]?.includes(k)) expect([s[`${k}.x`], s[`${k}.y`]], `${h} moved ${k}`).toEqual([start[`${k}.x`], start[`${k}.y`]])
  }
})
it.each(starts)('the longest car of each size: %s', (_, start) => {
  const { from, to, top, high } = SIZES[sizeOf(start)], s = drive(start, [['frontBumper', -50, 200], ['rearBumper', 900, 200], ['roof', 400, 400], ['roofStart', 250, 400], ['roofEnd', 500, 400], ['nose', -50, 200], ['hoodFront', -50, 400], ['frontChin', -50, 0], ['tailTop', 900, 400], ['rearChin', 900, 0], ['cowl', 250, 400], ['glassEnd', 590, 400], ['roofStart', 250, 400], ['roof', 400, 400], ['roofEnd', 900, 400], ['roofStart', 250, 400]])
  expect(long(s)).toBe(to - from); for (const k of ['roofStart', 'roof', 'roofEnd']) expect(s[`${k}.y`]).toBeGreaterThan(top - 1); expect(s['hoodFront.y']).toBe(high.hood); expect(s['tailTop.y']).toBe(high.trunk); expect(stopsOf(s)).toEqual([])
})
it.each(starts)('the shortest car of each size: %s', (_, start) => {
  const { front, rear, trunk } = SIZES[sizeOf(start)], s = drive(start, [['hoodFront', start['hoodFront.x'], 127], ['hood', 150, 100], ['cowl', 250, 100], ['glassEnd', 510, 100], ['roof', 380, 100], ['roofStart', 330, 100], ['roofEnd', 430, 200], ['roof', 380, 100], ['frontBumper', 200, 90], ['rearBumper', 400, 90]])
  expect(long(s)).toBe(rear - front + trunk + 74); expect(stopsOf(s)).toEqual([])
})
it.each(starts)('the roof is never taller than 40% of the length: %s', (_, start) => {
  const s = drive(start, [['roof', 380, 285], ['roofStart', 330, 285], ['roofEnd', 480, 285], ['frontBumper', 200, 90], ['rearBumper', 400, 90]])
  expect(Math.max(...line(s).map((q) => q[1]))).toBeLessThanOrEqual(topOf(s) + 0.1); expect(topOf(s)).toBeLessThan(0.41 * long(s) + 20)
})
it.each(starts)('a chin goes up alone, and the floor and the areas stay: %s', (_, start) => {
  const s = drive(start, [['frontChin', start['frontChin.x'], 65]]), f = floorOf(s), [motor, , trunk] = smallest(s)
  expect(s['frontChin.y']).toBeGreaterThan(60); expect(s['rearChin.y']).toBe(start['rearChin.y'])
  expect(f[1]).toEqual([trunk.foot[1][0] + 2, FLOOR]); expect(f[2]).toEqual([motor.foot[0][0] - 2, FLOOR]); expect(smallest(s)).toEqual(smallest(start))
})
it('the areas of a large car are bigger than the ones of a small car', () => {
  const size = (s: Shape) => smallest(s).map((a) => [Math.max(...a.top.map((q) => q[0])) - a.foot[0][0], Math.max(...a.top.map((q) => q[1])) - FLOOR])
  expect(size(changeSize(COUPE, 'small'))).toEqual([[140, 110], [140, 160], [109, 115]]); expect(size(COUPE)).toEqual([[200, 120], [260, 177], [109, 137]])
})
it.each(starts)('the window keeps 30 px in a small car and 40 px in a large one, and its nodes stop there: %s', (_, start) => {
  const least = WINDOW[sizeOf(start)] - 1, low = drive(start, [['roof', 380, 0], ['roofStart', 300, 0], ['roofEnd', 576, 0], ['glassEnd', 576, 400], ['cowl', 250, 400], ['roofEnd', 576, 0]])
  // The height over the bottom of the window, right under each roof node.
  const under = (x: number) => low['cowl.y'] + (low['glassEnd.y'] - low['cowl.y']) * Math.min(1, (x - low['cowl.x']) / (low['glassEnd.x'] - low['cowl.x']))
  for (const k of ['roofStart', 'roof', 'roofEnd']) expect(low[`${k}.y`] - under(low[`${k}.x`]), k).toBeGreaterThan(least)
  const to = { ...low, 'cowl.y': 200 }, at = reach(low, to, 'cowl')
  // The small car can reach the top of the hood box first.
  expect(stoppedBy(at, to, 'cowl')).toEqual([at['cowl.y'] === SIZES[sizeOf(at)].high.hood ? 'end' : 'window'])
})
it('any car fits in the other size', () => {
  let s: Shape = COUPE
  for (let i = 0; i < 40; i++) {
    const id = OUTLINE[(i * 7) % OUTLINE.length], [a, b, c, d] = boxOf(s, id)
    s = drive(s, [[id, a + (b - a) * ((i * 37) % 11) / 10, c + (d - c) * ((i * 53) % 11) / 10]])
    expect(stopsOf(s)).toEqual([])
    const other = changeSize(s, sizeOf(s) === 'small' ? 'large' : 'small'); expect(stopsOf(other), `${i} ${id}`).toEqual([])
    if (i % 5 === 4) s = other
  }
})
const hold = (s: Shape, id: string, v: 'top' | 'front' | 'rear', at: XY) => { const to = { ...s, ...HANDLES.find((h) => h.id === id)!.move(s, v, at) }, q = reach(s, to); return [q, stoppedBy(q, to)] as const }
/** The nodes that each one can push, and nothing else moves. */
const ROOF = ['roofStart', 'roof', 'roofEnd'], UP = ['hood', 'cowl', 'glassEnd', 'trunk', ...ROOF], FACE = ['frontChin', 'frontBumper', 'nose', 'hoodFront'], TAIL = ['rearChin', 'rearBumper', 'tailCut', 'tailTop']
const PUSHES: Record<string, string[]> = { frontWheel: [...FACE, ...UP], rearWheel: [...TAIL, ...UP], edge: [...UP, 'hoodFront'], shoulder: [...UP, 'hoodFront', 'tailTop'], cowl: ROOF, glassEnd: ROOF, roofStart: ['roof', 'roofEnd'], roofEnd: ['roof', 'roofStart'], ...Object.fromEntries(FACE.map((k) => [k, ['hood']])), ...Object.fromEntries(TAIL.map((k) => [k, UP])) }
const own = (id: string) => (['top', 'front', 'rear'] as const).find((v) => HANDLES.find((h) => h.id === id)!.at[v])!
const zTo = (s: Shape, id: string, z: number) => { const v = own(id), at = HANDLES.find((h) => h.id === id)!.at[v]!(s); return hold(s, id, v, v === 'top' ? [at[0], z] : [z, at[1]])[0] }
it.each(starts)('the front view moves only the height of the body edge, and the body at each wheel makes the car wider: %s', (_, start) => {
  const [a, b] = sizeOf(start) === 'small' ? [125, 150] : [150, 175], [low] = hold(start, 'edge', 'front', [-50, 0]), [high] = hold(start, 'edge', 'front', [-300, 300])
  for (const [s, y] of [[low, 85], [high, 125]] as const) for (const k of Object.keys(start)) if ([...FACE, ...TAIL].includes(k.slice(0, -2)) && k.endsWith('.z')) { expect(s[k], k).toBeLessThanOrEqual(start[k]); expect(s[k], k).toBeGreaterThan(start[k] - 1.5) } else expect(s[k], k).toBe(k === 'edge.y' ? y : start[k])
  const thin = zTo(zTo(start, 'frontWheel', 0), 'rearWheel', 0); expect([thin['frontWheel.z'], thin['rearWheel.z'], maxWide(zTo(thin, 'frontWheel', 300))]).toEqual([a, a, b]); expect(stopsOf(thin)).toEqual([])
})
it.each(flats)('the top view bends the body at the body edge, between the wheels: %s', (_, start) => {
  const small = sizeOf(start) === 'small', [least, a, b] = small ? [115, 240, 440] : [140, 180, 540], bend = (s: Shape, x: number, z: number) => hold(s, 'edge', 'top', [x, z])[0]
  const left = bend(start, 0, 0), right = bend(start, 800, 0); expect([left['edge.x'], left['edge.z'], right['edge.x'], right['edge.z']]).toEqual([a, least, b, least])
  // The wheels, the height of the edge and the design stay. It only pushes the windows and the shoulder, and they stay there.
  for (const s of [left, right]) { for (const k of Object.keys(start)) if (!['edge.x', 'edge.z', 'shoulder.in', ...PUSHES.edge.map((q) => `${q}.z`)].includes(k)) expect(s[k], k).toBe(start[k]); expect(stopsOf(s)).toEqual([]) }
  const out = bend(left, a, 300); expect(out['edge.z']).toBe(maxWide(start)); expect(touching(out, 'edge').length > 0).toBe(maxWide(start) < limitsOf(start, { key: 'edge.z', label: '', min: 0, max: 0 }).max); for (const k of PUSHES.edge) expect(out[`${k}.z`], k).toBe(left[`${k}.z`])
  // The same point in every view, and the shoulder follows the bend.
  for (const s of [left, right]) { expect(draw(s, 'top').outline.corners.edge).toEqual([[s['edge.x'], least]]); expect(draw(s, 'side').lines.find((l) => l.id === 'edge.line')!.d.map((q) => q[1])).toEqual([s['edge.y'], s['edge.y']]); for (const v of ['front', 'rear'] as const) expect(draw(s, v).lines.filter((l) => l.id === 'edge.line').map((l) => Math.abs(l.d[1][0]))).toEqual([least, least]) }
  // With the shoulder all the way in, the body can still bend: the shoulder makes space for the windows.
  const sh = hold(start, 'shoulder', 'front', [0, 170])[0], both = bend(sh, a, 0); expect(both['edge.z']).toBe(least); expect(both['shoulder.in']).toBeLessThanOrEqual(sh['shoulder.in']); expect(stopsOf(both)).toEqual([])
})
it('a main node pushes in the ones it touches, and they stay there when it goes out again', () => {
  for (const [s, low, base] of [[BOXY, 150, 130], [SMALL, 125, 105]] as const) {
    const wide = s['roof.z'], face = zTo(s, 'frontWheel', 0), back = zTo(face, 'frontWheel', 300)
    for (const k of FACE) { expect(face[`${k}.z`], k).toBe(low); expect(back[`${k}.z`], k).toBe(low) }
    for (const k of TAIL) expect(face[`${k}.z`], k).toBe(wide); expect(back['frontWheel.z']).toBe(wide)
    const sh = hold(s, 'shoulder', 'front', [0, 170])[0]; expect(sh['shoulder.in']).toBe(20); for (const k of PUSHES.shoulder) expect(sh[`${k}.z`], k).toBe(wide - 20)
    const cowl = zTo(s, 'cowl', 0); expect([cowl['cowl.z'], cowl['roofStart.z'], cowl['roofEnd.z'], cowl['glassEnd.z']]).toEqual([base, base, base + 25, wide]); expect(zTo(cowl, 'cowl', 300)['roofStart.z']).toBe(base)
    // The roof start goes out as far as it can, and the roof end comes with it.
    const thin = ['roofEnd', 'roofStart'].reduce((q, k) => zTo(q, k, 0), s as Shape), out = zTo(thin, 'roofStart', 300); expect([out['roofStart.z'], out['roofEnd.z']]).toEqual([wide, wide - 25])
    expect(zTo(out, 'roof', 300)['roof.z']).toBeGreaterThan(wide - 25)
  }
})
it('in any order, nothing goes out of the body and every main node can move in', () => {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, all = [...OUTLINE, 'frontWheel', 'rearWheel', 'edge', 'edge'] as string[]
  for (let r = 0; r < 24; r++) {
    let s = starts[r % starts.length][1]
    for (let m = 0; m < 10; m++) {
      s = zTo(s, all[Math.floor(rnd() * all.length)], rnd() < 0.6 ? Math.round(rnd()) * 300 : 60 + rnd() * 120)
      if (rnd() < 0.3) s = hold(s, 'edge', 'top', [rnd() * 800, rnd() * 300])[0]; if (rnd() < 0.2) s = hold(s, 'shoulder', 'front', [rnd() * -200, 170])[0]
    }
    const l = draw(s, 'top').outline.line, n = `${r}`
    for (const k of UP) { const x = s[`${k}.x`], out = Math.max(...l.slice(1).map((b, i) => { const a = l[i]; return (a[0] - x) * (b[0] - x) > 0 ? 0 : a[0] === b[0] ? Math.max(a[1], b[1]) : a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]) })); expect(s[`${k}.z`], `${n} ${k}`).toBeLessThanOrEqual(out + 0.2) }
    // Not only the nodes: the lines between them stay inside the bend too.
    for (const line of [['hoodFront', 'hood', 'cowl', 'glassEnd'], ['cowl', ...ROOF, 'glassEnd']]) for (let i = 1; i < line.length; i++) { const [a, b] = [line[i - 1], line[i]].map((k) => [s[`${k}.x`], s[`${k}.z`]]), x = s['edge.x']; if (a[0] < x && b[0] > x) expect(a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]), `${n} ${line[i]} line`).toBeLessThanOrEqual(s['edge.z'] - s['shoulder.in'] + 0.25) }
    expect(Math.abs(s['roofStart.z'] - s['roofEnd.z']), n).toBeLessThanOrEqual(25.1); expect(stopsOf(s), n).toEqual([])
    for (const k of ['frontWheel', 'rearWheel', 'edge', 'cowl', 'glassEnd', 'roofStart', 'roofEnd', 'roof']) expect(zTo(s, k, 0)[`${k}.z`], `${n} ${k} in`).toBe(limitsOf(s, { key: `${k}.z`, label: '', min: 0, max: 0 }).min)
    // Only a very narrow tail or a deep bend stops the shoulder before its limit: the windows need the space.
    const [sh, why] = hold(s, 'shoulder', 'front', [0, 170]); if (sh['shoulder.in'] < 20) expect(why, n).toEqual(['body']); expect(sh['shoulder.in'], n).toBeGreaterThanOrEqual(9.5)
  }
})
it('each part has its color: the front up to the windshield, the cabin and the tail', () => {
  expect(['nose', 'hood.across', 'hoodHigh', 'fender.nose', 'cowl', 'windshield', "cabin.1'", 'glassEnd', 'rearGlass', 'trunkFront', 'trunk', 'quarter.rearChin', 'shoulder', 'doors.front', 'edge.line'].map(zoneOf)).toEqual(['front', 'front', 'front', 'front', 'cabin', 'cabin', 'cabin', 'cabin', 'cabin', 'tail', 'tail', 'tail', 'body', 'body', 'body'])
})
it.each(starts)('in the other views, every node stays in its box, and the roof, the cabin and the body keep their order: %s', (_, start) => {
  for (const h of HANDLES.filter((k) => !k.curve)) for (const v of ['top', 'front', 'rear'] as const) if (h.at[v]) for (const to of [[0, 0], [800, 0], [0, 300], [800, 300], [-800, 300]] as XY[]) {
    const [s] = hold(start, h.id, v, to), [x, y] = h.at[v]!(s), room = roomOf(s, h, v)!, [xs, ys] = [room.map((q) => q[0]), room.map((q) => q[1])], n = `${h.id} ${v} ${to}`
    expect(x, n).toBeGreaterThan(Math.min(...xs) - 1); expect(x, n).toBeLessThan(Math.max(...xs) + 1); expect(y, n).toBeGreaterThan(Math.min(...ys) - 1); expect(y, n).toBeLessThan(Math.max(...ys) + 1)
    expect(s['roofStart.z'], n).toBeLessThanOrEqual(s['cowl.z']); expect(s['roofEnd.z'], n).toBeLessThanOrEqual(s['glassEnd.z'])
    expect(s['roof.z'], n).toBeLessThanOrEqual(Math.max(s['roofStart.z'], s['roofEnd.z']))
    expect(Math.max(...['cowl', 'glassEnd', 'hoodFront', 'hood', 'trunk', 'tailTop'].map((k) => s[`${k}.z`])), n).toBeLessThanOrEqual(maxWide(s) - s['shoulder.in'] + 0.1); expect(Math.max(s['frontBumper.z'], s['rearBumper.z']), n).toBeLessThanOrEqual(maxWide(s)); expect(stopsOf(s), n).toEqual([])
  }
})
it('the sliders of the width follow the size', () => {
  const f = HANDLES.find((h) => h.id === 'frontWheel')!.fields[0]; expect([SMALL, BOXY].map((s) => { const l = limitsOf(s, f); return [l.min, l.max] })).toEqual([[125, 150], [150, 175]])
})
it('without roundness, every line is straight and every corner is sharp, in every view', () => {
  for (const c of [BOXY, SMALL]) expect(Object.keys(c).filter(isRound)).toEqual([])
  for (const [n, s] of flats) {
    for (const d of all(s)) { for (const l of Object.values(d.outline.sides)) expect(Math.max(...turns(l)), n).toBeLessThan(0.01); for (const l of Object.values(d.outline.corners)) expect(l.length, n).toBe(1) }
  }
})
const ends = ['front', 'rear'] as const, i = (id: string) => (OUTLINE as readonly string[]).indexOf(id)
it.each(starts)('a node is the same point in every view, and only the side view moves its length and height: %s', (_, start) => {
  for (const id of OUTLINE) {
    const h = HANDLES.find((k) => k.id === id)!, faces = ends.filter((v) => h.seen[v]), mine = (['top', ...ends] as const).filter((v) => h.at[v])
    // You can see it in every view, and you move its width in only one.
    expect(h.at.side && faces.length, id).toBeTruthy(); expect(mine, id).toEqual([i(id) < 4 ? 'front' : i(id) < 11 ? 'top' : 'rear'])
    expect(h.seen.top!(start)[0], id).toBe(h.at.side!(start)[0]); for (const v of faces) expect(h.seen[v]!(start), id).toEqual([h.seen.top!(start)[1], h.at.side!(start)[1]])
    for (const v of mine) for (const d of [-300, -6, 6, 300]) {
      const at = h.at[v]!(start), s = reach(start, { ...start, ...h.move(start, v, [at[0] + d, at[1] + d]) }, id, false)
      // Nothing else moves: not the design, and not the width of a main node. It can only push the lower ones.
      for (const k of Object.keys(start)) if (k !== `${id}.z` && !(k.endsWith('.z') && PUSHES[id]?.includes(k.slice(0, -2)))) expect(s[k], `${id} ${v} ${d} moved ${k}`).toBe(start[k])
      expect(stopsOf(s), id).toEqual([])
    }
    const wide = reach(start, { ...start, ...h.move(start, 'side', h.at.side!(start).map((n) => n + 4) as [number, number]) }, id); expect(Math.abs(wide[`${id}.z`] - start[`${id}.z`]), id).toBeLessThan(1)
  }
})
it.each(flats)('every node has its own line from above and from its end, and a line under another part is hidden: %s', (_, start) => {
  const lines = (v: 'top' | 'front' | 'rear') => Object.fromEntries(draw(start, v).lines.filter((l) => l.id && !/^(shoulder|edge)\.line$/.test(l.id)).map((l) => [l.id!.split('.')[0], l]))
  expect(Object.keys(lines('top')).sort()).toEqual([...OUTLINE].sort()); expect(lines('top').frontChin.hidden).toBe(true); for (const k of ['hoodFront', 'hood', 'cowl', 'roof', 'glassEnd', 'trunk', 'tailTop']) expect(lines('top')[k].hidden, k).toBe(false)
  expect(Object.keys(lines('front')).sort()).toEqual(OUTLINE.slice(0, 8).sort()); expect(Object.keys(lines('rear')).sort()).toEqual(OUTLINE.slice(7).sort())
  for (const v of ['top', ...ends] as const) for (const [k, l] of Object.entries(lines(v))) expect(l.d, `${v} ${k}`).toEqual(v === 'top' ? [[start[`${k}.x`], -start[`${k}.z`]], [start[`${k}.x`], start[`${k}.z`]]] : [[-start[`${k}.z`], start[`${k}.y`]], [start[`${k}.z`], start[`${k}.y`]]])
})
it.each(starts)('from above, the areas are as wide as the cockpit next to it and narrow at the bumpers, and they stand inside the body in every view: %s', (_, start) => {
  const [motor, cockpit, trunk] = smallest(start), w = (a: typeof motor) => areaTop(start, a).filter((q) => q[1] > 0).map((q) => q[1] / 50)
  expect([w(motor), w(cockpit), w(trunk)]).toEqual(sizeOf(start) === 'small' ? [[1.2, 1.8, 2], [2, 2], [2, 1.8, 1.2]] : [[1.4, 2.2, 2.5], [2.5, 2.5], [2.5, 2.2, 1.4]])
  const inside = (l: readonly XY[], [x, y]: XY) => l.reduce((c, a, i) => { const b = l[(i + 1) % l.length]; return (a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0] ? !c : c }, false)
  for (const [v, a, l] of [...[motor, cockpit, trunk].map((q) => ['top', q, areaTop(start, q)] as const), ...([['front', motor], ['front', cockpit], ['rear', cockpit], ['rear', trunk]] as const).map(([v, q]) => [v, q, areaEnd(start, q)] as const)]) for (const q of l) expect(inside(draw(start, v).outline.line, [q[0], q[1] + (v === 'top' ? 0 : 0.5)]), `${a.id} ${v} ${q}`).toBe(true)
})
it('every part of the front and the rear stands inside the body line from above', () => {
  for (const [n, start] of flats) for (const s of [start, drive(start, [['frontBumper', 800, 95], ['rearBumper', 0, 95]]), drive(start, [['hoodFront', -50, 150], ['tailTop', 900, 170]])]) {
    const l = draw(s, 'top').outline.line
    for (const k of ['frontChin', 'frontBumper', 'nose', 'hoodFront', 'tailTop', 'tailCut', 'rearBumper', 'rearChin']) {
      const [x, z] = [s[`${k}.x`], s[`${k}.z`]], out = Math.max(...l.slice(1).map((b, i) => { const a = l[i]; return (a[0] - x) * (b[0] - x) <= 0 ? (a[0] === b[0] ? Math.max(a[1], b[1]) : a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0])) : 0 }))
      expect(z, `${n} ${k}`).toBeLessThanOrEqual(out + 0.1)
    }
  }
})
it.each(flats)('the shoulder is a line in the side view and from above, at its height and its width: %s', (_, start) => {
  const s = hold(start, 'shoulder', 'front', [8 - maxWide(start), 300])[0], of = (v: 'side' | 'top') => draw(s, v).lines.filter((l) => l.id === 'shoulder.line').map((l) => l.d), [[side], top] = [of('side'), of('top')]
  expect(side.map((q) => q[1])).toEqual([s['shoulder.y'], s['shoulder.y']]); expect(top.length).toBe(2)
  for (const l of top) { expect([l[0][0], l[l.length - 1][0]]).toEqual([side[0][0], side[1][0]]); expect(Math.max(...l.map((q) => Math.abs(q[1])))).toBeCloseTo(maxWide(s) - s['shoulder.in'], 1) }
})
it.each(starts)('from above, the windows keep a space from every node of the cabin: %s', (_, start) => {
  const narrow = ['roofEnd', 'roofStart', 'roof'].reduce((q, id) => hold(q, id, 'top', [q[`${id}.x`], 0])[0], start)
  for (const s of [start, narrow]) for (const [i, l] of draw(s, 'top').glass.entries()) for (const k of ['cowl', 'roofStart', 'roof', 'roofEnd', 'glassEnd']) expect(Math.min(...l.map((q) => Math.hypot(q[0] - s[`${k}.x`], Math.abs(q[1]) - s[`${k}.z`]))), `window ${i} ${k}`).toBeGreaterThan(1.5)
  expect(draw(narrow, 'top').glass.length).toBe(4)
})
it('the boxy cars are a block from above: every part is as wide as the car can be, and you can cut all of it to the limits', () => {
  const cut = ['roofStart', 'roofEnd', 'roof', 'cowl', 'glassEnd', 'hood', 'trunk', 'hoodFront', 'nose', 'frontBumper', 'frontChin', 'tailTop', 'tailCut', 'rearBumper', 'rearChin', 'frontWheel', 'rearWheel']
  for (const [s, wide, roof, base] of [[BOXY, 175, 100, 130], [SMALL, 150, 75, 105]] as const) {
    for (const k of cut) expect(s[`${k}.z`], k).toBe(wide)
    const q = cut.reduce((c, id) => { const v = (['top', 'front', 'rear'] as const).find((w) => HANDLES.find((h) => h.id === id)!.at[w])!; return hold(c, id, v, v === 'top' ? [0, 0] : [0, 100])[0] }, s as Shape)
    for (const k of cut) expect(q[`${k}.z`], k).toBe(limitsOf(s, { key: `${k}.z`, label: '', min: 0, max: 0 }).min)
    expect([q['roof.z'], q['cowl.z']]).toEqual([roof, base]); expect(stopsOf(q)).toEqual([])
  }
})
it('the page knows which main node stops a width', () => {
  expect(touching(BOXY, 'cowl')).toEqual([])
  expect(touching(zTo(COUPE, 'cowl', 300), 'cowl')).toEqual(['edge']); expect(touching(zTo(hold(BOXY, 'shoulder', 'front', [-160, 176])[0], 'trunk', 300), 'trunk')).toEqual(['shoulder']); expect(touching(zTo(COUPE, 'nose', 300), 'nose')).toEqual(['shoulder']); expect(touching(zTo(COUPE, 'frontChin', 300), 'frontChin')).toEqual(['sill']); expect(touching(zTo({ ...COUPE, 'sill.in': 0 }, 'frontChin', 300), 'frontChin')).toEqual(['frontWheel']); expect(touching(zTo(COUPE, 'tailTop', 300), 'tailTop')).toEqual(['shoulder']); expect(touching(zTo(COUPE, 'rearChin', 300), 'rearChin')).toEqual(['sill'])
  expect(touching(zTo(COUPE, 'roofEnd', 300), 'roofEnd')).toEqual(['glassEnd']); expect(touching(zTo(zTo(BOXY, 'cowl', 0), 'roof', 300), 'roof')).toEqual(['roofStart'])
})
it('the measures say how much space each node has', () => {
  const m = (s: Shape, id: string, v: 'side' | 'top' | 'front' | 'rear') => measureOf(s, HANDLES.find((h) => h.id === id)!, v)
  // The same number as the box on the page: one side, from its widest to its narrowest.
  expect([m(BOXY, 'roof', 'top'), m(SMALL, 'roof', 'top'), m(BOXY, 'cowl', 'top'), m(BOXY, 'nose', 'front'), m(BOXY, 'rearBumper', 'rear'), m(BOXY, 'frontWheel', 'top')].flat()).toEqual(['0.75x', '0.75x', '0.45x', '0.75x', '0.55x', '0.25x'])
  expect([m(BOXY, 'nose', 'side'), m(BOXY, 'edge', 'front'), m(BOXY, 'edge', 'top'), m(SMALL, 'edge', 'top'), m(BOXY, 'shoulder', 'front'), m(BOXY, 'sill', 'front'), m(BOXY, 'nose', 'top')].flat()).toEqual(['0.48 × 0.2x', '0.4x', '3.6 × 0.35x', '2 × 0.35x', '0.2 × 0.27x', '0.2x'])
})
it('from the front and the rear, every node of the hood, the cabin and the trunk stands inside the outline', () => {
  // The user's car: the roof start is wider than the roof end, and a part of it was missing in the rear view.
  const wide = ['glassEnd', 'cowl', 'roofEnd'].reduce((q, k) => zTo(q, k, k === 'roofEnd' ? 115 : 130), BOXY as Shape), sag = drive(BOXY, [['roof', 400, 0]])
  for (const [n, s] of [...flats, ['wide roof start', wide], ['low roof', sag], ['thin', ['cowl', 'shoulder'].reduce((q, k) => (k === 'cowl' ? zTo(q, k, 0) : hold(q, k, 'front', [0, 150])[0]), BOXY as Shape)]] as [string, Shape][]) for (const v of ends) {
    const l = draw(s, v).outline.line, tops = l.map((q) => q[1])
    expect(Math.max(...tops), n).toBeCloseTo(Math.max(s['roofStart.y'], s['roof.y'], s['roofEnd.y']), 1)
    for (const k of ['hoodFront', 'hood', 'cowl', 'roofStart', 'roof', 'roofEnd', 'glassEnd', 'trunk', 'tailTop']) {
      const y = s[`${k}.y`], out = Math.max(...l.slice(1).map((b, i) => { const a = l[i]; return y < Math.min(a[1], b[1]) - 0.02 || y > Math.max(a[1], b[1]) + 0.02 ? 0 : Math.abs(a[1] - b[1]) < 0.05 ? Math.max(a[0], b[0]) : a[0] + (b[0] - a[0]) * Math.min(1, Math.max(0, (y - a[1]) / (b[1] - a[1]))) }))
      expect(s[`${k}.z`], `${n} ${v} ${k}`).toBeLessThanOrEqual(out + 0.3)
    }
  }
  // And the rear of the user's car has no T: the cabin never gets wider on its way up.
  const right = draw(wide, 'rear').outline.line.filter((q) => q[0] > 0 && q[1] >= wide['glassEnd.y']).sort((a, b) => a[1] - b[1]); for (let i = 1; i < right.length; i++) expect(right[i][0]).toBeLessThanOrEqual(right[i - 1][0] + 0.1)
})
it('in any order, in every view: there is always a side window, no part sticks out of the body, and the lines never cross', () => {
  let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const turn = (a: XY, b: XY, c: XY) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), cross = (a: XY, b: XY, c: XY, d: XY) => turn(a, b, c) * turn(a, b, d) < -1e-3 && turn(c, d, a) * turn(c, d, b) < -1e-3
  for (let r = 0; r < 24; r++) {
    let s = starts[r % starts.length][1]
    for (const h of [...HANDLES].sort(() => rnd() - 0.5)) for (const v of Object.keys(h.at) as ('side' | 'top')[]) { const c = h.at[v]!(s), room = roomOf(s, h, v) ?? [[c[0] - 40, c[1] - 40], [c[0] + 40, c[1] + 40]], [xs, ys] = [0, 1].map((i) => room.map((q) => q[i])), pick = (l: number[]) => (rnd() < 0.5 ? Math.min(...l) : Math.max(...l)); s = reach(s, { ...s, ...h.move(s, v, [pick(xs), pick(ys)]) }, h.at.side ? h.id : undefined, v === 'side') }
    s = reach(s, { ...s, 'frontPillar.size': 50 }); s = reach(s, { ...s, 'rearPillar.size': 50 })
    for (const q of [s, changeSize(s, sizeOf(s) === 'small' ? 'large' : 'small')]) {
      expect(stopsOf(q), `${r}`).toEqual([]); expect(windowOf(q), `${r}`).not.toBeNull(); for (const [a, b] of [['roofStart', 'roof'], ['roof', 'roofEnd']]) expect(q[`${b}.x`] - q[`${a}.x`], `${r} ${a}`).toBeGreaterThan(29.8)
      for (const [v, ids] of [['front', FACE], ['rear', TAIL]] as const) { const l = draw(sharp(q), v).outline.line.filter((c) => c[0] > 0); for (const k of ids) { const y = q[`${k}.y`], out = Math.max(...l.slice(1).map((b, i) => { const a = l[i]; return y < Math.min(a[1], b[1]) - 0.05 || y > Math.max(a[1], b[1]) + 0.05 ? 0 : a[1] === b[1] ? Math.max(a[0], b[0]) : a[0] + (b[0] - a[0]) * Math.min(1, Math.max(0, (y - a[1]) / (b[1] - a[1]))) })); expect(q[`${k}.z`], `${r} ${v} ${k}`).toBeLessThanOrEqual(out + 0.3) } }
      const l = [...OUTLINE.map((k) => [q[`${k}.x`], q[`${k}.y`]] as XY), ...floorOf(q)]; for (let i = 1; i < l.length; i++) for (let j = i + 2; j < l.length; j++) expect(cross(l[i - 1], l[i], l[j - 1], l[j]), `${r} ${i} ${j}`).toBe(false)
    }
  }
})
it('the page knows which node is in the way, along the car', () => {
  const s = drive(BOXY, [['roofStart', 800, 250]]); expect(s['roofStart.x']).toBe(350); const t = drive(drive(BOXY, [['roof', 0, 250]]), [['roofStart', 800, 250]]); expect([t['roof.x'] - t['roofStart.x'], beside(t, 'roofStart', 1)]).toEqual([30, ['roof']])
  expect(beside(BOXY, 'roofStart', 1)).toEqual([]); expect(beside(drive(BOXY, [['glassEnd', 800, 180]]), 'glassEnd', 1)).toEqual(['trunk'])
})

// ---- Roundness ----
const rounds = [...new Set(HANDLES.flatMap((h) => h.fields).map((f) => f.key).filter(isRound))], withAll = (s: Shape, v: number): Shape => ({ ...s, ...Object.fromEntries(rounds.map((k) => [k, v])) })
it('every roundness goes from 0 to 10, and a 10 never passes its top in px', () => {
  for (const f of HANDLES.flatMap((h) => h.fields).filter((f) => isRound(f.key))) expect([f.min, f.max], f.key).toEqual([0, 10])
  expect(ROUND).toEqual({ line: 200, chin: 20, sill: 20, corner: 30, glass: 20, arch: 10, shoulder: 25 })
  const top = (k: string) => (/Chin/.test(k) ? 20 : k === 'sill.round' ? 20 : /Window|windshield/.test(k) ? 20 : k === 'roofMiddle.round' ? 10 : /roundZ|Wheel/.test(k) ? Infinity : 200)
  for (const [n, s] of starts) for (const k of rounds) for (const v of [0, 4, 10]) { const r = radiusOf({ ...s, [k]: v }, k); expect(r.most, `${n} ${k}`).toBeLessThanOrEqual(top(k) + 1e-6); expect(r.now, `${n} ${k} ${v}`).toBeCloseTo((r.most * v) / 10, 5) }
  for (const k of ['frontCorner.round', 'rearCorner.round']) expect(radiusOf(withAll(BOXY, 10), k).now).toBeCloseTo(30, 5)
})
it('a 10 is the same for a node, whatever the roundness of its neighbors', () => { for (const [n, s] of starts) for (const k of rounds) expect(radiusOf(withAll(sharp(s), 10), k).most, `${n} ${k}`).toBeCloseTo(radiusOf({ ...sharp(s), ...(k !== 'roofMiddle.round' && { 'roofMiddle.round': 10 }) }, k).most, 4) })
it('each roundness changes its own view, and never moves a node', () => {
  const seen = (s: Shape) => all(s).map((d) => JSON.stringify([d.outline.line, d.glass, d.lines.map((l) => l.d)]))
  for (const k of rounds) {
    // A car with a turn in every line.
    const s = sharp({ ...COUPE, 'edge.z': 145 }), t = tidy({ ...s, [k]: 10 }), [a, b] = [seen(s), seen(t)], id = k.split('.')[0], changed = a.map((q, i) => q !== b[i])
    for (const q of Object.keys(s)) expect(t[q], k).toBe(s[q])
    const top = k === 'edge.roundZ' || /Wheel|Corner|Window|windshield/.test(k) && id !== 'roofCorner', face = ['shoulder', 'edge', 'sill', 'roofMiddle', 'roofCorner'].includes(id) && !top
    expect(changed[0], `${k} side`).toBe(!top && !face); if (face) expect([changed[1], changed[2], changed[3]], k).toEqual([true, true, false]); // A round window also curves from its own end.
    if (top) expect([changed[1], changed[2], changed[3]], k).toEqual([id === 'windshield', id === 'rearWindow', true])
  }
})
it('the middle of the roof and of the windows stays still, and the sides move', () => {
  const s = withAll(sharp(COUPE), 0), t = { ...s, 'roofMiddle.round': 10, 'windshield.round': 10, 'rearWindow.round': 10 }, f = draw(t, 'front').outline.line, roof = Math.max(...f.map((q) => q[1]))
  expect(roof).toBeCloseTo(222, 3); expect(f.reduce((m, q) => (q[1] > m[1] ? q : m))[0]).toBeCloseTo(0, 3); expect(Math.max(...f.filter((q) => Math.abs(Math.abs(q[0]) - 100) < 0.01).map((q) => q[1]))).toBeCloseTo(212, 3)
  const line = (id: string) => draw(t, 'top').lines.find((l) => l.id === `${id}.across`)!.d, mid = (id: string) => line(id).reduce((m, q) => (Math.abs(q[1]) < Math.abs(m[1]) ? q : m))
  for (const [id, way] of [['cowl', 1], ['roofStart', 1], ['glassEnd', -1], ['roofEnd', -1]] as const) { expect(mid(id)[0], id).toBe(COUPE[`${id}.x`]); expect((line(id)[0][0] - COUPE[`${id}.x`]) * way, id).toBeGreaterThan(8) }
})
it('the side window keeps its space from a round roof', () => {
  for (const [n, s] of starts) { const q = withAll(s, 10), l = draw(q, 'side').outline.line; for (const [x, y] of windowLine(q)!) { const d = Math.min(...l.slice(1).map((b, i) => { const a = l[i], [u, v] = [b[0] - a[0], b[1] - a[1]], t = Math.min(1, Math.max(0, ((x - a[0]) * u + (y - a[1]) * v) / (u * u + v * v || 1))); return Math.hypot(x - a[0] - u * t, y - a[1] - v * t) })); expect(d, `${n} ${x}`).toBeGreaterThan(5) } }
})
it('the roundest car of any shape is smooth, and it stops at the areas', () => {
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let r = 0; r < 30; r++) {
    let s = sharp(starts[r % starts.length][1])
    for (const h of [...HANDLES].sort(() => rnd() - 0.5)) for (const v of Object.keys(h.at) as ('side' | 'top')[]) if (!h.curve) { const room = roomOf(s, h, v)!, at = (i: 0 | 1) => { const q = room.map((a) => a[i]); return Math.min(...q) + (Math.max(...q) - Math.min(...q)) * rnd() }; s = reach(s, { ...s, ...h.move(s, v, [at(0), at(1)]) }, h.at.side ? h.id : undefined, v === 'side') }
    for (const k of rounds) { const to = { ...s, [k]: 10 }; s = reach(s, to); if (s[k] < 9.9) expect(stoppedBy(s, to).length, `${r} ${k} says why`).toBeGreaterThan(0) }
    for (const q of [s, changeSize(s, sizeOf(s) === 'small' ? 'large' : 'small')]) {
      expect(stopsOf(q), `${r}`).toEqual([])
      for (const d of all(q)) { for (const [k, l] of Object.entries(d.outline.corners)) expect(Math.min(...turns(l)), `${r} ${k}`).toBeLessThan(2); for (const n of [...d.outline.line, ...d.lines.flatMap((x) => x.d), ...d.glass.flat()].flat()) expect(Number.isFinite(n), `${r}`).toBe(true) }
    }
  }
})

it.each(starts)('the roof never hangs under its two ends: they push it up, and it stays there: %s', (_, start) => {
  const low = drive(start, [['roof', start['roof.x'], 0]]); expect(low['roof.y']).toBeGreaterThanOrEqual(roofLow(low) - 0.01); expect(low['roof.y']).toBeLessThan(Math.max(roofLow(low), boxOf(low, 'roof')[2]) + 0.7)
  if (roofLow(low) > boxOf(low, 'roof')[2] + 1) expect(stoppedBy(low, { ...low, 'roof.y': 0 }, 'roof')).toEqual(['roof'])
  const up = drive(low, [['roofStart', low['roofStart.x'], 400], ['roofEnd', low['roofEnd.x'], 400]]); expect(up['roof.y']).toBeGreaterThanOrEqual(roofLow(up) - 0.01); expect(stopsOf(up)).toEqual([])
  const down = drive(up, [['roofStart', up['roofStart.x'], 0]]); expect(down['roof.y']).toBe(up['roof.y'])
})
it('the shoulder is round only around itself: the roof and the bottom stay, in any car', () => {
  const wide = (l: readonly XY[], y: number) => Math.max(0, ...l.slice(1).map((b, i) => { const a = l[i]; return (a[1] - y) * (b[1] - y) > 0 || a[1] === b[1] ? 0 : a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) }))
  for (const [n, start] of starts) for (const z of [0, 10, 20]) for (const corner of [0, 10]) {
    const s = reach(start, { ...start, 'shoulder.in': z, 'roofCorner.round': corner }), [a, b] = [0, 10].map((k) => draw({ ...s, 'shoulder.round': k }, 'front').outline.line), y = s['shoulder.y'], top = Math.max(s['roofStart.y'], s['roof.y'], s['roofEnd.y'])
    for (let h = 36; h < top - 1; h += 3) if (Math.abs(h - y) > 27) expect(Math.abs(wide(a, h) - wide(b, h)), `${n} ${z} ${corner} at ${h}`).toBeLessThan(0.3)
    // The roof corners keep their own roundness when the shoulder moves in.
    expect(radiusOf(s, 'roofCorner.round').most, `${n} ${z}`).toBeGreaterThan(15)
    expect(radiusOf({ ...s, 'shoulder.round': 10 }, 'roofCorner.round').most).toBeCloseTo(radiusOf({ ...s, 'shoulder.round': 0 }, 'roofCorner.round').most, 5)
  }
})
it('you can see the roundness of the body edge from above', () => {
  for (const [n, s, least] of [['coupe', sharp(COUPE), 2.5], ['deep bend', hold(BOXY, 'edge', 'top', [360, 0])[0], 10]] as const) { const l = draw({ ...s, 'edge.roundZ': 10 }, 'top').outline.line.filter((q) => q[1] > 0), at = Math.min(...l.filter((q) => Math.abs(q[0] - s['edge.x']) < 30).map((q) => q[1])); expect(at - s['edge.z'], n).toBeGreaterThan(least) }
})
it('a round window also curves from the front and the rear: the middle stays and the sides go down', () => {
  for (const [v, k, base] of [['front', 'windshield', 'cowl'], ['rear', 'rearWindow', 'glassEnd']] as const) for (const [n, c] of flats) {
    const line = (r: number) => draw({ ...c, [`${k}.round`]: r }, v).lines.find((l) => l.id === `${base}.across`)!.d, l = line(10), y = c[`${base}.y`]; expect(new Set(line(0).map((q) => q[1])).size, n).toBe(1)
    expect(Math.max(...l.map((q) => q[1])), n).toBeCloseTo(y, 3); expect(l[0][1], n).toBeCloseTo(y - 10, 3)
  }
})

it('the curve of the roof stays the same when the shoulder moves: in, out, up or down', () => {
  const far = (a: readonly XY[], b: readonly XY[]) => Math.max(0, ...a.map((p) => Math.min(...b.slice(1).map((w, i) => { const u = b[i], l = (w[0] - u[0]) ** 2 + (w[1] - u[1]) ** 2 || 1, k = Math.min(1, Math.max(0, ((p[0] - u[0]) * (w[0] - u[0]) + (p[1] - u[1]) * (w[1] - u[1])) / l)); return Math.hypot(u[0] + (w[0] - u[0]) * k - p[0], u[1] + (w[1] - u[1]) * k - p[1]) }))))
  for (const [n, start] of starts) for (const [corner, y] of [[10, 150], [7, 176]]) {
    const s = reach(start, { ...start, 'roofCorner.round': corner, 'shoulder.round': 10, 'shoulder.in': 0 }), own = radiusOf(s, 'roofCorner.round').most
    let last: XY[] | undefined
    for (let z = 0; z <= 20; z += 2) {
      const q = reach(s, { ...s, 'shoulder.in': z, 'shoulder.y': y }), l = draw(q, 'front').outline.line.filter((p) => p[1] > q['shoulder.y'] + 30)
      expect(radiusOf(q, 'roofCorner.round').most, `${n} ${z}`).toBeCloseTo(own, 5)
      // The roof goes in with the shoulder when there is no more room, so it moves 2 px at most. Its curve never jumps.
      if (last) expect(far(l.filter((p) => p[1] > q['shoulder.y'] + 32), last), `${n} ${corner} ${y} in ${z}`).toBeLessThan(3.5)
      last = draw(q, 'front').outline.line as XY[]
    }
  }
})
it('a tiny bend in the side of the cabin does not stop the curve of the roof', () => {
  const s: Shape = { ...BOXY, 'roofCorner.round': 10 }, bent: Shape = { ...s, 'roofStart.z': s['roofStart.z'] - 0.5, 'glassEnd.z': s['glassEnd.z'] - 0.3 }, [a, b] = [s, bent].map((c) => draw(c, 'front').outline.line.filter((q) => q[0] > 0 && q[1] > 200))
  expect(radiusOf(bent, 'roofCorner.round').most).toBeCloseTo(radiusOf(s, 'roofCorner.round').most, 0)
  const wide = (l: readonly XY[], y: number) => l.reduce((m, q) => (Math.abs(q[1] - y) < Math.abs(m[1] - y) ? q : m))[0]
  for (const y of [210, 230, 245]) expect(Math.abs(wide(a, y) - wide(b, y)), `${y}`).toBeLessThan(3)
})
