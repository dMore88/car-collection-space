import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { DEFAULT_SETTINGS, buildCar } from '../map/shape'
import { drawnMap } from '../map/views'
import { AREA_NAMES, STOP_NAMES, WALL, areaEnd, areaPath, areaTop, changeSize, reach, smallest, stoppedBy, type AreaId, type Stop } from './areas'
import { ARCH_FOOT, beside, BOX, BOXY, COUPE, FLOOR, HANDLES, PUSHED, SMALL, WHEEL, WINDOW_FIELDS, clamp, draw, endsOf, floorOf, bodyLine, isRound, limitsOf, radiusOf, measureOf, placeOf, roomOf, sizeOf, spanOf, touching, wheels, widthsOf, zoneOf, type Field, type Handle, type Radius, type Shape, type Size, type ViewId, type XY, type Zone } from './model'

const BLUE = '#3b5bdb'
/** The lines and the nodes of each part, darker than its area. The side of the body is black, and orange in the hand. */
const LINES: Record<Zone, string> = { front: '#1c36a8', cabin: '#196b2c', tail: '#6a1a80', body: '#171717' }
const colorOf = (id: string) => LINES[zoneOf(id)], litOf = (id: string) => (zoneOf(id) === 'body' ? '#c2410c' : colorOf(id))
/** Where each view stands on the sheet: the middle of the car on the ground, or the center line for the top view. */
const VIEWS: { id: ViewId; title: string; axes: string; note: string; x: number; y: number }[] = [
  { id: 'side', title: 'Side', axes: 'X, Y', note: 'length × height of each box', x: 98, y: 430 }, { id: 'front', title: 'Front', axes: 'Z, Y', note: 'how far each side moves', x: 1284, y: 430 },
  { id: 'top', title: 'Top', axes: 'X, Z', note: 'how far each side moves', x: 98, y: 718 }, { id: 'rear', title: 'Rear', axes: 'Z, Y', note: 'how far each side moves', x: 1284, y: 850 },
]
/** A wheel from the front: how wide it is, and how far it stands inside the body. */
const TIRE = { wide: 32, in: 4 } as const
const SHEET = { wide: 1565, high: 905 } as const
const spot = (v: ViewId) => VIEWS.find((q) => q.id === v)!
/** Moves numbers apart until each one has room for its label. */
const spread = (at: number[], gap: number) => { const o = [...at]; for (let k = 0; k < 200; k++) for (let i = 1; i < o.length; i++) { const d = gap - (o[i] - o[i - 1]); if (d > 0.01) { o[i - 1] -= d / 2; o[i] += d / 2 } } return o }
/** A long name takes two lines in a row of labels. */
const twoLines = (name: string) => (name.length < 12 ? [name] : [name.slice(0, name.lastIndexOf(' ')), name.slice(name.lastIndexOf(' ') + 1)])
interface Label { h: Handle; name: string[]; text: string[]; from: XY; to: XY; anchor: 'start' | 'middle' | 'end' }
/** The measure of every box, next to its view: in a column for the front and the rear, and in a row for the long parts. */
function labelsOf(s: Shape, v: ViewId): Label[] {
  const all = HANDLES.filter((h) => h.at[v] && !h.curve).map((h) => { const l = roomOf(s, h, v)!, xs = l.map((q) => q[0]), ys = l.map((q) => q[1]); return { h, text: measureOf(s, h, v), x: [Math.min(...xs), Math.max(...xs)], y: [Math.min(...ys), Math.max(...ys)] } })
  const mid = (q: number[]) => (q[0] + q[1]) / 2, ends = ['frontChin', 'frontBumper', 'nose', 'hoodFront', 'tailTop', 'tailCut', 'rearBumper', 'rearChin']
  const column = (l: typeof all, right: boolean, x: number): Label[] => { const q = [...l].sort((a, b) => mid(a.y) - mid(b.y)), at = spread(q.map((k) => mid(k.y)), 33); return q.map((k, i) => ({ h: k.h, name: [k.h.name], text: k.text, from: [k.x[right ? 1 : 0], mid(k.y)], to: [right ? x : -x, at[i]], anchor: right ? 'start' : 'end' })) }
  const row = (l: typeof all, y: number, gap: number): Label[] => { const q = [...l].sort((a, b) => mid(a.x) - mid(b.x)), at = spread(q.map((k) => mid(k.x)), gap); return q.map((k, i) => ({ h: k.h, name: twoLines(k.h.name), text: k.text, from: [mid(k.x), k.y[1]], to: [at[i], y], anchor: 'middle' })) }
  if (v === 'top') return row(all, 192, 90)
  if (v === 'side') return [...column(all.filter((k) => ends.slice(0, 4).includes(k.h.id)), false, 10), ...column(all.filter((k) => ends.slice(4).includes(k.h.id)), true, BOX.long + 10), ...row(all.filter((k) => !ends.includes(k.h.id)), 300, 92)]
  return [...column(all.filter((k) => k.h.at.side), true, 190), ...column(all.filter((k) => !k.h.at.side), false, 190)]
}
const path = (l: readonly XY[]) => (l.length ? 'M' + l.map(([a, b]) => `${a.toFixed(1)} ${(-b).toFixed(1)}`).join('L') : '')
/** The wheel opening, from the bottom edge of the car and back to it. */
const archPath = (w: number) => { const y = FLOOR, half = ARCH_FOOT; return `M${w - half} ${-y}A${WHEEL.arch} ${WHEEL.arch} 0 1 1 ${w + half} ${-y}` }
const COLORS: Record<AreaId, string> = { motor: '#3b5bdb', cockpit: '#2f9e44', trunk: '#9c36b5' }
/** The approved coupe is 640 px long. Here it is 700 px, with its windshield on the windshield line. */
const GROW = 700 / 640
const grow = (l: readonly XY[], kind: 'side' | 'top' | 'ends') => l.map(([a, b]) => [a * GROW + (kind === 'ends' ? 0 : 19), b * GROW + (kind === 'top' ? 0 : 5.5)] as const)
const starts = { boxy: BOXY, coupe: COUPE }
/** The boxy car of each size, from the user's drawings. A car that nobody changed goes to the start of the other size. */
const boxes = { small: SMALL, large: BOXY }
/** The nodes of the list, by the view that moves their width. */
const LISTS: [string, (h: Handle) => boolean][] = [['Front view: the face', (h) => !!h.at.side && !!h.at.front], ['Top view: the long parts', (h) => !!h.at.side && !!h.at.top], ['Rear view: the tail', (h) => !!h.at.rear], ['The side of the body', (h) => !h.at.side && !h.curve], ['Only roundness', (h) => !!h.curve]]
/** What you can move in the view where you picked the node. From the list, everything. */
const fieldsOf = (h: Handle, view?: ViewId) => (view && h.id === 'edge' ? h.fields.filter((f) => /\.(y|round)$/.test(f.key) === (view !== 'top')) : view && h.at.side ? h.fields.filter((f) => f.key.endsWith('.z') !== (view === 'side')) : h.fields)
/** Which way of the hand is rounder. */
const DRAG: Record<string, string> = { windshield: 'to the front', rearWindow: 'to the rear', roofMiddle: 'up', roofCorner: 'down and in', frontCorner: 'in', rearCorner: 'in' }
const titles = (h: Handle) => Object.keys(h.at).map((v) => spot(v as ViewId).title.toLowerCase()).join(' and ')

/** What the roundness does in px, in plain words. */
const roundWords = (key: string, r: Radius) => {
  const px = (n: number) => `${Math.round(n)} px`, [id] = key.split('.'), what = id === 'windshield' || id === 'rearWindow' ? 'the sides go back' : id === 'roofMiddle' ? 'the sides go down' : 'radius'
  // The side of the body has a very long radius, so here the px say how far the line moves.
  if (r.turn >= 0.5 && (key === 'edge.roundZ' || id === 'frontWheel' || id === 'rearWheel')) { const moves = (n: number) => `${(n * (1 / Math.cos((r.turn * Math.PI) / 360) - 1)).toFixed(1)} px`; return `Now: the line moves ${moves(r.now)}. A 10 is ${moves(r.most)}.` }
  return r.turn < 2 ? 'The line is almost straight here, so you see no change.' : `Now: ${what} ${px(r.now)}. A 10 is ${px(r.most)}${what === 'radius' && r.most < 19.5 && id !== 'shoulder' ? ', because the lines next to it are short' : ''}.`
}
function Row({ field, value, onChange, round }: { field: Field; value: number; onChange: (v: number) => void; round?: Radius }) {
  // A width is the whole car, from one side to the other, and the data keeps one half.
  const k = field.key.endsWith('.z') ? 2 : 1, step = (field.step ?? 1) / k
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2 text-xs">
        <label htmlFor={field.key}>{field.label}</label>
        <span className="flex items-center gap-1 tabular-nums">
          <button type="button" aria-label={`${field.label}: less`} onClick={() => onChange(value - step)} className="size-6 rounded border border-neutral-300 hover:bg-neutral-50">−</button>
          <output className="w-16 text-center">{Math.round(value * k * 10) / 10}{field.unit ?? ' px'}</output>
          <button type="button" aria-label={`${field.label}: more`} onClick={() => onChange(value + step)} className="size-6 rounded border border-neutral-300 hover:bg-neutral-50">+</button>
        </span>
      </div>
      <input id={field.key} type="range" className="w-full accent-neutral-900" min={field.min} max={field.max} step={step} value={value} onChange={(e) => onChange(+e.target.value)} />
      {round ? <p className="text-xs tabular-nums text-neutral-600">{roundWords(field.key, round)}</p> : <div className="flex justify-between text-xs tabular-nums text-neutral-600"><span>{wheels(field.min * k)}</span><span>{wheels(value * k)}</span><span>{wheels(field.max * k)}</span></div>}
    </div>
  )
}

export function NodeTest() {
  const [shape, setShape] = useState<Shape>(starts.boxy)
  const [past, setPast] = useState<Shape[]>([])
  const [picked, setPicked] = useState<{ id: string; view: ViewId; held?: boolean; listed?: boolean } | null>(null)
  const [over, setOver] = useState<string | null>(null)
  const [show, setShow] = useState({ ghost: false, nodes: true, areas: true, rooms: true, measures: true })
  const [stops, setStops] = useState<Stop[]>([])
  /** The main nodes that stop a width, so the page says which one to move first. */
  const [blocks, setBlocks] = useState('')
  /** Sheet units in one pixel of the screen: the measures have the same size in every window. */
  const [unit, setUnit] = useState(1), sheet = useRef<SVGSVGElement>(null), font = Math.min(13, 10 * unit)
  const [snap, setSnap] = useState<{ view: ViewId; x?: number; y?: number } | null>(null)
  const [copied, setCopied] = useState('')
  const groups = useRef<Partial<Record<ViewId, SVGGElement | null>>>({}), drag = useRef<{ h: Handle; view: ViewId; from: Shape; now: Shape; off: XY; moved: boolean } | null>(null), last = useRef('')
  const ghost = useMemo(() => drawnMap(buildCar(DEFAULT_SETTINGS), DEFAULT_SETTINGS.sizes), [])
  const drawn = useMemo(() => Object.fromEntries(VIEWS.map(({ id }) => [id, draw(shape, id)])) as Record<ViewId, ReturnType<typeof draw>>, [shape])
  const least = useMemo(() => smallest(shape), [shape])
  const control = HANDLES.find((h) => h.id === picked?.id), active = HANDLES.find((h) => h.id === (over ?? picked?.id)), lit = active?.lights ?? [], place = active && placeOf(shape, active)

  /** One undo step for each drag, or for each run of the same slider. */
  const save = (run: string) => { if (run !== last.current || !run) setPast((p) => [...p.slice(-60), shape]); last.current = run }
  /** Why this change stopped: an area, or a neighbor that is as wide, or the limit of the node. */
  const why = (next: Shape, to: Shape, id: string, held?: string) => {
    const hit = stoppedBy(next, to, held), end = hit[0] === 'end', far = (k: string) => (to[`${id}.${k}`] ?? 0) - (next[`${id}.${k}`] ?? 0)
    const out = end && far('z') > 0.1 ? touching(next, id) : [], by = out.length ? out : end && Math.abs(far('x')) > 0.1 ? beside(next, id, Math.sign(far('x'))) : []
    setBlocks(by.length ? `${by.map((k) => HANDLES.find((h) => h.id === k)?.name ?? 'the line of the body').join(' and ')}. Move it ${out.length ? 'out ' : ''}first.` : ''); setStops(by.length ? [] : hit)
  }
  const still = () => { setStops([]); setBlocks('') }
  const set = (key: string, v: number) => { save(key); const to = { ...shape, [key]: v }, next = reach(shape, to); why(next, to, key.split('.')[0]); setShape(next) }
  const undo = () => { last.current = ''; still(); setPast((p) => { if (p.length) setShape(p[p.length - 1]); return p.slice(0, -1) }) }
  const start = (id: keyof typeof starts) => { save(''); still(); setShape(id === 'boxy' ? boxes[sizeOf(shape)] : changeSize(starts[id], sizeOf(shape))); setPicked(null) }
  const setSize = (size: Size) => { save(''); still(); setShape(shape === boxes[sizeOf(shape)] ? boxes[size] : changeSize(shape, size)) }
  const where = (view: ViewId, e: PointerEvent): XY => { const m = groups.current[view]!.getScreenCTM()!.inverse(), q = new DOMPoint(e.clientX, e.clientY).matrixTransform(m); return [q.x, -q.y] }

  const down = (h: Handle, view: ViewId) => (e: PointerEvent<SVGGElement>) => {
    e.currentTarget.ownerSVGElement!.setPointerCapture(e.pointerId)
    const [a, b] = [h.at[view]!(shape), where(view, e)]
    drag.current = { h, view, from: shape, now: shape, off: [a[0] - b[0], a[1] - b[1]], moved: false }
    setPicked({ id: h.id, view, held: true })
  }
  const move = (e: PointerEvent) => {
    const d = drag.current
    if (!d) return
    const q = where(d.view, e), to: [number, number] = [q[0] + d.off[0], q[1] + d.off[1]], was = d.h.at[d.view]!(d.from)
    if (!d.moved && Math.hypot(to[0] - was[0], to[1] - was[1]) < 1.5) return
    if (!d.moved) { d.moved = true; save('') }
    // Near the same level as another node, it snaps there: this is how you get perfectly straight lines.
    const marks: typeof snap = { view: d.view }
    const others = HANDLES.filter((o) => o.id !== d.h.id && !o.curve && o.at[d.view]).map((o) => o.at[d.view]!(d.from))
    // Only in the way that this view moves it.
    const ways = d.h.curve ? [] : d.h.id === 'edge' ? [1] : d.view === 'side' || d.h.id === 'shoulder' ? [0, 1] : d.view === 'top' ? [1] : [0]
    for (const i of ways) { const near = others.map((o) => o[i]).sort((a, b) => Math.abs(a - to[i]) - Math.abs(b - to[i]))[0]; if (near !== undefined && Math.abs(near - to[i]) < 3) { to[i] = near; marks[i ? 'y' : 'x'] = near } }
    const next: Record<string, number> = d.h.move(d.from, d.view, to)
    setSnap(marks.x !== undefined || marks.y !== undefined ? marks : null)
    // The car line stops at the areas. In the side view, the node slides along them.
    // What a main node pushed stays there: the widths, and the hood in the side view.
    const ask: Shape = d.view === 'side' ? { ...d.from, ...Object.fromEntries(PUSHED.map((k) => [k, d.now[k]])), ...next } : { ...d.now, ...next }, held = d.h.at.side ? d.h.id : undefined
    d.now = reach(d.now, ask, held, d.view === 'side')
    why(d.now, ask, d.h.id, held); setShape(d.now)
  }
  // The picked node is drawn last, on top of its neighbors, and that drops its focus. Give it back, so the arrow keys work.
  const hold = (id: string, view: ViewId) => groups.current[view]?.querySelector<SVGGElement>(`[data-node="${view}:${id}"]`)?.focus({ preventScroll: true })
  const up = () => { if (drag.current) hold(drag.current.h.id, drag.current.view); drag.current = null; setSnap(null); still() }
  const key = (h: Handle, view: ViewId) => (e: KeyboardEvent) => {
    const way = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] } as Record<string, XY>)[e.key]
    if (!way) return
    e.preventDefault(); save(`${h.id}:keys`); setPicked({ id: h.id, view, held: true })
    // 2 px are half a step of roundness.
    const k = (e.shiftKey ? 10 : 1) * (h.curve ? 2 : 1)
    const a = h.at[view]!(shape), to = { ...shape, ...h.move(shape, view, [a[0] + way[0] * k, a[1] + way[1] * k]) }
    const next = reach(shape, to)
    why(next, to, h.id); setShape(next)
  }
  useEffect(() => {
    const keys = (e: globalThis.KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key === 'z') { e.preventDefault(); undo() } }
    window.addEventListener('keydown', keys); return () => window.removeEventListener('keydown', keys)
  }, [])
  useEffect(() => {
    const look = new ResizeObserver(([e]) => setUnit(1 / (Math.min(e.contentRect.width / SHEET.wide, e.contentRect.height / SHEET.high) || 1)))
    look.observe(sheet.current!); return () => look.disconnect()
  }, [])
  useEffect(() => { if (picked?.held) hold(picked.id, picked.view) }, [picked])
  const copy = async () => {
    const text = JSON.stringify({ format: 'car-nodes-test', version: 11, units: 'px', size: sizeOf(shape), nodes: shape }, null, 1)
    try { await navigator.clipboard.writeText(text); setCopied('Copied. Paste it in the chat.') } catch { setCopied('The browser blocked the copy. Select the text below.') }
  }
  const button = 'rounded border border-neutral-300 px-3 py-1.5 text-xs hover:bg-neutral-50 disabled:opacity-40'
  const size = [endsOf(shape)[1] - endsOf(shape)[0], Math.max(...drawn.side.outline.line.map((q) => q[1])), 2 * Math.max(shape['frontWheel.z'], shape['rearWheel.z'])].map(Math.round)

  return (
    <div className="grid h-full min-h-0 grid-cols-[264px_1fr] text-sm">
      <aside className="flex min-h-0 flex-col gap-5 overflow-y-auto border-r border-neutral-200 p-4">
        <section className="space-y-2">
          <h2 className="font-medium">Start from</h2>
          <div className="flex gap-2">
            <button type="button" className={button} onClick={() => start('boxy')}>Boxy car</button>
            <button type="button" className={button} onClick={() => start('coupe')}>My coupe</button>
            <button type="button" className={button} disabled={!past.length} onClick={undo}>Undo</button>
          </div>
        </section>
        <section className="space-y-2 border-t border-neutral-200 pt-4">
          <h2 className="font-medium">Size</h2>
          <div className="flex gap-2">
            {(['small', 'large'] as const).map((k) => <button key={k} type="button" aria-pressed={sizeOf(shape) === k} className={`flex-1 rounded border px-3 py-1.5 text-xs ${sizeOf(shape) === k ? 'border-neutral-900 bg-neutral-900 text-white' : 'border-neutral-300 hover:bg-neutral-50'}`} onClick={() => sizeOf(shape) !== k && setSize(k)}>{k === 'small' ? 'Small' : 'Large'}</button>)}
          </div>
          <p className="text-xs text-neutral-600">The size locks the wheels. Your car keeps its style.</p>
        </section>
        <section className="space-y-3 border-t border-neutral-200 pt-4">
          {control ? (
            <>
              <div>
                <h2 className="font-medium">{control.name}</h2>
                <p className="mt-0.5 text-xs text-neutral-600">{control.curve ? `It never moves. Drag it ${DRAG[control.id]} to make the car rounder, or use the slider.` : picked!.listed ? `You move it in the ${titles(control)} view.` : control.id === 'edge' ? (picked!.view === 'top' ? 'Here you bend the body: where, and how deep. Its height is in the front view.' : 'Here you move its height and its roundness. The bend is in the top view.') : !control.at.side ? `Only the ${titles(control)} view moves it.` : picked!.view === 'side' ? `Here you move its length, height and roundness. Its width is in the ${spot(Object.keys(control.at)[1] as ViewId).title.toLowerCase()} view.` : 'Here you move only its width.'}</p>
              </div>
              {fieldsOf(control, picked!.listed ? undefined : picked!.view).map((f) => limitsOf(shape, f)).map((f) => <Row key={f.key} field={f} value={shape[f.key] ?? 0} round={isRound(f.key) ? radiusOf(shape, f.key) : undefined} onChange={(v) => set(f.key, clamp(v, f.min, f.max))} />)}
            </>
          ) : (
            <p className="text-neutral-600">Drag a node in any view, or pick one from the list.</p>
          )}
        </section>
        <section className="space-y-3 border-t border-neutral-200 pt-4">
          <h2 className="font-medium">Side window</h2>
          {WINDOW_FIELDS.map((f) => <Row key={f.key} field={f} value={shape[f.key]} onChange={(v) => set(f.key, clamp(v, f.min, f.max))} />)}
        </section>
        <section className="border-t border-neutral-200 pt-4">
          <h2 className="mb-2 font-medium">All nodes</h2>
          {LISTS.map(([title, has]) => (
            <div key={title} className="mb-3">
              <h3 className="mb-1 text-xs text-neutral-600">{title}</h3>
              <ul>
                {HANDLES.filter(has).map((h) => (
                  <li key={h.id}>
                    <button type="button" aria-pressed={picked?.id === h.id} onClick={() => setPicked({ id: h.id, view: Object.keys(h.at)[0] as ViewId, listed: true })} onPointerEnter={() => setOver(h.id)} onPointerLeave={() => setOver(null)} className={`w-full rounded px-2 py-1 text-left text-xs ${picked?.id === h.id ? 'bg-blue-50 font-medium text-blue-800' : 'hover:bg-neutral-50'}`}><span aria-hidden className="mr-2 inline-block size-2 rounded-full border" style={{ borderColor: colorOf(h.id), background: h.at.side ? colorOf(h.id) : '#fff' }} />{h.name}</button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      </aside>

      <section className="flex min-h-0 min-w-0 flex-col">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 px-4 py-2 text-xs">
          <span className="tabular-nums">{wheels(size[0])} long, {wheels(size[1])} high, {wheels(size[2])} wide{blocks && <strong className="ml-4 font-medium text-red-700" role="status">Stopped by: {blocks}</strong>}{stops.length > 0 && <strong className="ml-4 font-medium text-red-700" role="status">Stopped by: {stops.map((k) => STOP_NAMES[k]).join(', ')}</strong>}</span>
          <span className="flex items-center gap-4">
            <label className="flex items-center gap-1.5"><input type="checkbox" className="accent-neutral-900" checked={show.areas} onChange={(e) => setShow((s) => ({ ...s, areas: e.target.checked }))} />Areas</label>
            <label className="flex items-center gap-1.5"><input type="checkbox" className="accent-neutral-900" checked={show.rooms} onChange={(e) => setShow((s) => ({ ...s, rooms: e.target.checked }))} />Node boxes</label>
            <label className="flex items-center gap-1.5"><input type="checkbox" className="accent-neutral-900" checked={show.measures} onChange={(e) => setShow((s) => ({ ...s, measures: e.target.checked }))} />Measures</label>
            <label className="flex items-center gap-1.5"><input type="checkbox" className="accent-neutral-900" disabled={sizeOf(shape) === 'small'} checked={show.ghost && sizeOf(shape) === 'large'} onChange={(e) => setShow((s) => ({ ...s, ghost: e.target.checked }))} />My coupe (blue line)</label>
            <label className="flex items-center gap-1.5"><input type="checkbox" className="accent-neutral-900" checked={show.nodes} onChange={(e) => setShow((s) => ({ ...s, nodes: e.target.checked }))} />Nodes</label>
            <button type="button" className={button} onClick={copy}>Copy JSON</button>
          </span>
        </div>
        {copied && <div className="border-b border-neutral-200 px-4 py-2 text-xs" role="status">{copied} <button type="button" className="underline" onClick={() => setCopied('')}>Close</button>{copied.startsWith('The') && <textarea readOnly className="mt-2 h-24 w-full border border-neutral-300 p-2 font-mono" value={JSON.stringify({ format: 'car-nodes-test', version: 11, units: 'px', size: sizeOf(shape), nodes: shape })} />}</div>}
        <svg ref={sheet} viewBox={`0 0 ${SHEET.wide} ${SHEET.high}`} className="min-h-0 w-full flex-1 touch-none select-none" onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
          <rect width={SHEET.wide} height={SHEET.high} fill="#fff" onPointerDown={() => setPicked(null)} />
          {VIEWS.map(({ id, title, axes, note, x, y }) => {
            const d = drawn[id], old = ghost.views[id], flat = id === 'top'
            const blue = (l: readonly XY[]) => (flat || id === 'front' || id === 'rear' ? path(l) + path(l.map(([a, b]) => (flat ? [a, -b] : [-a, b]))) : path(l))
            const parts = (names: string[]) => names.flatMap((n) => [d.outline.sides[n], d.outline.corners[n]]).filter(Boolean)
            const tag = active?.seen[id]?.(shape)
            return (
              <g key={id} transform={`translate(${x} ${y})`} ref={(el) => { groups.current[id] = el }}>
                <text x={id === 'side' || flat ? 0 : -180} y={id === 'side' ? -408 : flat ? -256 : id === 'front' ? -408 : -322} fontSize="14" fontWeight="600" fill="#171717">{title} ({axes})<tspan fontWeight="400" fill="#525252">: {note}</tspan></text>
                {!flat && <line x1={id === 'side' ? 0 : -180} x2={id === 'side' ? BOX.long : 180} stroke="#a3a3a3" />}
                {flat && <line x1={0} x2={BOX.long} stroke="#d4d4d4" strokeDasharray="8 4 2 4" />}
                {/* The wheels stand at the side of the body, and they move with its width. */}
                {(id === 'front' || id === 'rear') && [-1, 1].map((m) => <rect key={m} data-wheel={`${id}:${m}`} x={m * (shape[id === 'front' ? 'frontWheel.z' : 'rearWheel.z'] - TIRE.in - TIRE.wide / 2) - TIRE.wide / 2} y={-100} width={TIRE.wide} height={100} rx={5} fill="#fff" stroke="#525252" />)}
                <path d={path(id === 'side' ? bodyLine(shape, d.outline.line) : d.outline.line) + 'Z'} fill="#fff" />
                {d.glass.map((l, i) => <path key={i} d={path(l) + 'Z'} fill="#ececec" stroke={LINES.cabin} strokeWidth="1.1" strokeLinejoin="round" />)}
                {d.lines.map((l, i) => <path key={i} d={path(l.d)} fill="none" stroke={l.zone ? LINES[l.zone] : l.id ? colorOf(l.id) : '#171717'} strokeOpacity={l.thin || l.hidden ? 0.5 : 1} strokeWidth={l.thin || l.hidden ? 0.8 : 1.1} strokeDasharray={l.hidden ? '4 3' : undefined} strokeLinejoin="round" />)}
                <path d={path(id === 'side' ? bodyLine(shape, d.outline.line) : d.outline.line) + 'Z'} fill="none" stroke="#171717" strokeWidth="2" strokeLinejoin="round" />
                {Object.entries(d.outline.sides).filter(([k]) => zoneOf(k) !== 'body').map(([k, l]) => <path key={k} d={path(l)} fill="none" stroke={colorOf(k)} strokeWidth="2" strokeLinecap="round" />)}
                {show.ghost && sizeOf(shape) === 'large' && <g fill="none" stroke={BLUE} strokeOpacity="0.45" strokeWidth="1"><path d={blue(grow(old.outline, id === 'side' || id === 'top' ? id : 'ends'))} /></g>}
                {id === 'side' && [shape['wheel.front'], shape['wheel.rear']].map((w, i) => <g key={i}><path d={archPath(w)} fill="#fff" /><rect x={w - 57} y={-37} width={114} height={36} fill="#fff" /><path d={archPath(w)} fill="none" stroke="#171717" strokeWidth="1.8" /><circle cx={w} cy={-WHEEL.r} r={WHEEL.r} fill="#fff" stroke="#171717" strokeWidth="1.8" /><circle cx={w} cy={-WHEEL.r} r={34} fill="none" stroke="#525252" /></g>)}
                {id === 'side' && show.areas && (
                  <g pointerEvents="none">
                    <rect y={-BOX.high} width={BOX.long} height={BOX.high} fill="none" stroke="#737373" strokeDasharray="5 4" />
                    {[WALL, shape['wheel.rear']].map((w, i) => <line key={i} x1={w} x2={w} y1={-BOX.high} y2={0} stroke="#e03131" strokeWidth="0.8" />)}
                    {least.map((a) => <path key={a.id} d={path(areaPath(a))} fill={stops.includes(a.id) ? '#e03131' : COLORS[a.id]} fillOpacity={stops.includes(a.id) ? 0.4 : 0.26} stroke={stops.includes(a.id) ? '#e03131' : COLORS[a.id]} strokeWidth="1" />)}
                    {least.map((a) => <text key={a.id} x={a.foot[0][0] + 9} y={-a.foot[0][1] - 9} fontSize="12" fill="#171717">{AREA_NAMES[a.id]}</text>)}
                  </g>
                )}
                {id !== 'side' && show.areas && (
                  <g pointerEvents="none">
                    {[...new Set([0, ...[spanOf(shape, 'roof')[0], ...widthsOf(shape)].flatMap((w) => [w, -w])])].map((w) => <line key={w} {...(flat ? { x1: 0, x2: BOX.long, y1: w, y2: w } : { x1: w, x2: w, y1: -288, y2: 0 })} stroke="#e03131" strokeWidth="0.6" strokeDasharray="4 4" />)}
                    {least.filter((a) => flat || a.id === 'cockpit' || a.id === (id === 'front' ? 'motor' : 'trunk')).map((a) => <path key={a.id} d={path(flat ? areaTop(shape, a) : areaEnd(shape, a)) + 'Z'} fill={stops.includes(a.id) ? '#e03131' : COLORS[a.id]} fillOpacity={stops.includes(a.id) ? 0.4 : 0.22} stroke={stops.includes(a.id) ? '#e03131' : COLORS[a.id]} strokeWidth="1" />)}
                  </g>
                )}
                {show.areas && (id === 'front' || id === 'rear') && [spanOf(shape, 'roof')[0], ...widthsOf(shape)].map((w) => <text key={w} x={w} y={-294} textAnchor="middle" fontSize="11" fill="#c92a2a">{wheels(2 * w)}</text>)}
                {show.rooms && <g pointerEvents="none">{HANDLES.map((h) => { const l = roomOf(shape, h, id), on = h.id === active?.id; return l && <path key={h.id} d={path(l) + 'Z'} fill="#8a5a13" fillOpacity={on ? 0.4 : 0.14} stroke="#8a5a13" strokeOpacity={on ? 1 : 0.5} strokeWidth="0.8" /> })}</g>}
                {show.measures && <g pointerEvents="none" fontSize={font}>{labelsOf(shape, id).map((l) => {
                  const on = l.h.id === active?.id, up = l.anchor === 'middle', y = -l.to[1] - (up ? 4 + font * 1.1 * (l.name.length + l.text.length - 1) : 2)
                  return (
                    <g key={l.h.id} fill={on ? litOf(l.h.id) : '#171717'}>
                      <path d={path(up ? [l.from, [l.to[0], l.to[1] - 2]] : [l.from, [l.to[0] + (l.anchor === 'start' ? -4 : 4), l.to[1]]])} fill="none" stroke={on ? litOf(l.h.id) : '#8a5a13'} strokeWidth={on ? 1.4 : 0.6} />
                      <text x={l.to[0]} y={y} textAnchor={l.anchor} fontWeight="600">{[...l.name, ...l.text].map((t, i) => <tspan key={t} x={l.to[0]} dy={i ? font * 1.1 : 0} fontWeight={i < l.name.length ? 600 : 400} fill={i < l.name.length && !on ? colorOf(l.h.id) : undefined}>{t}</tspan>)}</text>
                    </g>
                  )
                })}</g>}
                <g fill="none" stroke={active && litOf(active.id)} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
                  {parts(lit).map((l, i) => <path key={i} d={path(l)} />)}
                  {d.lines.filter((l) => l.id && lit.includes(l.id)).map((l, i) => <path key={i} d={path(l.d)} />)}
                </g>
                {snap?.view === id && <g stroke="#e03131" strokeWidth="0.8" strokeDasharray="4 3">{snap.x !== undefined && <line x1={snap.x} x2={snap.x} y1={flat ? -200 : -400} y2={flat ? 200 : 10} />}{snap.y !== undefined && <line x1={id === 'side' || flat ? 0 : -180} x2={id === 'side' || flat ? BOX.long : 180} y1={-snap.y} y2={-snap.y} />}</g>}
                {id === 'side' && show.nodes && floorOf(shape).slice(1, 3).map(([a, b]) => <rect key={a} x={a - 3} y={-b - 3} width="6" height="6" fill="#fff" stroke="#171717" pointerEvents="none" />)}
                {/* The body edge in the side view: you see where the bend is, and you move it in the other views. */}
                {id === 'side' && show.nodes && <rect x={shape['edge.x'] - 3} y={-shape['edge.y'] - 3} width="6" height="6" fill={active?.id === 'edge' ? litOf('edge') : '#fff'} stroke="#171717" pointerEvents="none" />}
                {show.nodes && [...HANDLES].sort((a, b) => +(a.id === picked?.id) - +(b.id === picked?.id)).filter((h) => h.at[id]).map((h) => {
                  const [a, b] = h.at[id]!(shape), on = h.id === active?.id
                  return (
                    <g key={h.id} transform={`translate(${a} ${-b})`} data-node={`${id}:${h.id}`} role="button" tabIndex={0} aria-label={`${h.name}, ${title.toLowerCase()} view`} className="cursor-grab outline-none focus-visible:[&>circle:first-child]:stroke-blue-600" onPointerDown={down(h, id)} onPointerEnter={() => setOver(h.id)} onPointerLeave={() => setOver(null)} onKeyDown={key(h, id)}>
                      <circle r="9" fill="transparent" stroke="transparent" />
                      <circle r={on ? 6.2 : 4.2} fill={on ? litOf(h.id) : h.at.side ? colorOf(h.id) : '#fff'} stroke={on || h.at.side ? '#fff' : h.curve ? colorOf(h.id) : '#171717'} strokeWidth={h.at.side ? 1 : 1.5} />
                    </g>
                  )
                })}
                {show.nodes && active && tag && !(show.measures && active.at[id] && !active.curve) && <text x={tag[0]} y={-tag[1] - 13} textAnchor={tag[0] < (id === 'side' || flat ? 70 : -60) ? 'start' : tag[0] > (id === 'side' || flat ? 720 : 60) ? 'end' : 'middle'} fontSize="12" fontWeight="600" fill={litOf(active.id)} stroke="#fff" strokeWidth="3.5" paintOrder="stroke" pointerEvents="none">{active.name}</text>}
              </g>
            )
          })}
          {/* The same point in the other views: straight down to the top view, and straight across to the front view. */}
          {show.nodes && place && (
            <g stroke={litOf(active.id)} strokeWidth="1" strokeDasharray="2 4" pointerEvents="none">
              {place.x !== undefined && active.seen.side && <line x1={spot('top').x + place.x} x2={spot('top').x + place.x} y1={spot('side').y - (place.y ?? 0)} y2={spot('top').y - (active.seen.top?.(shape)[1] ?? 0)} />}
              {(['front', 'rear'] as const).map((v) => { const q = active.seen[v]?.(shape), from = v === 'front' ? spot('side').x + (place.x ?? 0) : spot('top').x + BOX.long + 20; return q && <line key={v} x1={from} x2={spot(v).x + q[0]} y1={spot(v).y - q[1]} y2={spot(v).y - q[1]} /> })}
            </g>
          )}
        </svg>
      </section>
    </div>
  )
}
