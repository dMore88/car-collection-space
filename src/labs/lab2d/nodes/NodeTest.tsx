import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { DEFAULT_SETTINGS, buildCar } from '../map/shape'
import { drawnMap } from '../map/views'
import { AREA_NAMES, STOP_NAMES, WALL, areaEnd, areaPath, areaTop, changeSize, reach, smallest, stoppedBy, type AreaId, type Stop } from './areas'
import { ARCH_FOOT, BOX, BOXY, COUPE, FLOOR, HANDLES, OUTLINE, PUSHED, SMALL, WHEEL, WINDOW_FIELDS, boxOf, clamp, draw, endsOf, floorOf, limitsOf, maxWide, roomOf, sizeOf, widthsOf, type Field, type Handle, type Shape, type Size, type ViewId, type XY } from './model'

const BLUE = '#3b5bdb'
/** Where each view stands on the sheet: the middle of the car on the ground, or the center line for the top view. */
const VIEWS: { id: ViewId; title: string; x: number; y: number }[] = [
  { id: 'side', title: 'Side', x: 20, y: 430 }, { id: 'front', title: 'Front', x: 1030, y: 430 },
  { id: 'top', title: 'Top', x: 20, y: 650 }, { id: 'rear', title: 'Rear', x: 1030, y: 780 },
]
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
const KIND = { corner: 'Corner: sharp or round', sharp: 'Corner: always sharp', line: 'Line: straight or curved' }

function Mark({ kind, r = 4.2, on }: { kind: Handle['kind']; r?: number; on?: boolean }) {
  const look = { fill: on ? BLUE : kind === 'line' ? '#fff' : '#171717', stroke: on ? BLUE : kind === 'line' ? '#171717' : '#fff', strokeWidth: kind === 'line' ? 1.4 : 1 }
  if (kind === 'sharp') return <rect x={-r * 0.9} y={-r * 0.9} width={r * 1.8} height={r * 1.8} {...look} />
  if (kind === 'line') return <rect x={-r * 0.75} y={-r * 0.75} width={r * 1.5} height={r * 1.5} transform="rotate(45)" {...look} />
  return <circle r={r} {...look} />
}

function Row({ field, value, onChange }: { field: Field; value: number; onChange: (v: number) => void }) {
  const step = field.step ?? 1, line = field.key.endsWith('.bow')
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2 text-xs">
        <label htmlFor={field.key}>{field.label}</label>
        <span className="flex items-center gap-1 tabular-nums">
          <button type="button" aria-label={`${field.label}: less`} onClick={() => onChange(value - step)} className="size-6 rounded border border-neutral-300 hover:bg-neutral-50">−</button>
          <output className="w-14 text-center">{Math.round(value * 10) / 10}{field.unit ?? ' px'}</output>
          <button type="button" aria-label={`${field.label}: more`} onClick={() => onChange(value + step)} className="size-6 rounded border border-neutral-300 hover:bg-neutral-50">+</button>
        </span>
      </div>
      <input id={field.key} type="range" className="w-full accent-neutral-900" min={field.min} max={field.max} step={step} value={value} onChange={(e) => onChange(+e.target.value)} />
      {(line || field.key.endsWith('.round')) && <button type="button" disabled={value === 0} onClick={() => onChange(0)} className="text-xs text-blue-700 underline disabled:text-neutral-400 disabled:no-underline">{line ? 'Make it straight' : 'Make it sharp'}</button>}
    </div>
  )
}

export function NodeTest() {
  const [shape, setShape] = useState<Shape>(starts.boxy)
  const [past, setPast] = useState<Shape[]>([])
  const [picked, setPicked] = useState<{ id: string; view: ViewId; held?: boolean } | null>(null)
  const [over, setOver] = useState<string | null>(null)
  const [show, setShow] = useState({ ghost: false, nodes: true, areas: true, rooms: true })
  const [stops, setStops] = useState<Stop[]>([])
  const [snap, setSnap] = useState<{ view: ViewId; x?: number; y?: number } | null>(null)
  const [copied, setCopied] = useState('')
  const groups = useRef<Partial<Record<ViewId, SVGGElement | null>>>({}), drag = useRef<{ h: Handle; view: ViewId; from: Shape; now: Shape; off: XY; moved: boolean } | null>(null), last = useRef('')
  const ghost = useMemo(() => drawnMap(buildCar(DEFAULT_SETTINGS), DEFAULT_SETTINGS.sizes), [])
  const drawn = useMemo(() => Object.fromEntries(VIEWS.map(({ id }) => [id, draw(shape, id)])) as Record<ViewId, ReturnType<typeof draw>>, [shape])
  const least = useMemo(() => smallest(shape), [shape])
  const control = HANDLES.find((h) => h.id === picked?.id), lit = HANDLES.find((h) => h.id === (over ?? picked?.id))?.lights ?? []

  /** One undo step for each drag, or for each run of the same slider. */
  const save = (run: string) => { if (run !== last.current || !run) setPast((p) => [...p.slice(-60), shape]); last.current = run }
  const set = (key: string, v: number) => { save(key); const to = { ...shape, [key]: v }, next = reach(shape, to); setStops(stoppedBy(next, to)); setShape(next) }
  const undo = () => { last.current = ''; setStops([]); setPast((p) => { if (p.length) setShape(p[p.length - 1]); return p.slice(0, -1) }) }
  const start = (id: keyof typeof starts) => { save(''); setStops([]); setShape(id === 'boxy' ? boxes[sizeOf(shape)] : changeSize(starts[id], sizeOf(shape))); setPicked(null) }
  const setSize = (size: Size) => { save(''); setStops([]); setShape(shape === boxes[sizeOf(shape)] ? boxes[size] : changeSize(shape, size)) }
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
    if (d.h.kind !== 'line') {
      const others = HANDLES.filter((o) => o.id !== d.h.id && o.kind !== 'line' && o.at[d.view]).map((o) => o.at[d.view]!(d.from))
      for (const i of [0, 1] as const) { const near = others.map((o) => o[i]).sort((a, b) => Math.abs(a - to[i]) - Math.abs(b - to[i]))[0]; if (near !== undefined && Math.abs(near - to[i]) < 3) { to[i] = near; marks[i ? 'y' : 'x'] = near } }
    }
    const next: Record<string, number> = d.h.move(d.from, d.view, to)
    for (const k of Object.keys(next)) if (k.endsWith('.bow') && Math.abs(next[k]) < 2) next[k] = 0
    setSnap(marks.x !== undefined || marks.y !== undefined ? marks : null)
    // The car line stops at the areas. In the side view, the node slides along them.
    const ask: Shape = { ...d.from, ...Object.fromEntries(PUSHED.map((k) => [k, d.now[k]])), ...next }, held = `${d.h.id}.x` in next ? d.h.id : undefined
    d.now = reach(d.now, ask, held)
    setStops(stoppedBy(d.now, ask, held)); setShape(d.now)
  }
  // The picked node is drawn last, on top of its neighbors, and that drops its focus. Give it back, so the arrow keys work.
  const hold = (id: string, view: ViewId) => groups.current[view]?.querySelector<SVGGElement>(`[data-node="${view}:${id}"]`)?.focus({ preventScroll: true })
  const up = () => { if (drag.current) hold(drag.current.h.id, drag.current.view); drag.current = null; setSnap(null); setStops([]) }
  const key = (h: Handle, view: ViewId) => (e: KeyboardEvent) => {
    const way = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] } as Record<string, XY>)[e.key]
    if (!way) return
    e.preventDefault(); save(`${h.id}:keys`); setPicked({ id: h.id, view, held: true })
    const k = e.shiftKey ? 10 : 1
    const a = h.at[view]!(shape), to = { ...shape, ...h.move(shape, view, [a[0] + way[0] * k, a[1] + way[1] * k]) }
    const next = reach(shape, to)
    setStops(stoppedBy(next, to)); setShape(next)
  }
  useEffect(() => {
    const keys = (e: globalThis.KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key === 'z') { e.preventDefault(); undo() } }
    window.addEventListener('keydown', keys); return () => window.removeEventListener('keydown', keys)
  }, [])
  useEffect(() => { if (picked?.held) hold(picked.id, picked.view) }, [picked])
  const copy = async () => {
    const text = JSON.stringify({ format: 'car-nodes-test', version: 5, units: 'px', size: sizeOf(shape), nodes: shape }, null, 1)
    try { await navigator.clipboard.writeText(text); setCopied('Copied. Paste it in the chat.') } catch { setCopied('The browser blocked the copy. Select the text below.') }
  }
  const button = 'rounded border border-neutral-300 px-3 py-1.5 text-xs hover:bg-neutral-50 disabled:opacity-40'
  const size = [endsOf(shape)[1] - endsOf(shape)[0], Math.max(...drawn.side.outline.line.map((q) => q[1])), 2 * Math.max(shape['frontWheel.z'], shape['rearWheel.z'])].map(Math.round)

  return (
    <div className="grid h-full min-h-0 grid-cols-[300px_1fr] text-sm">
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
                <p className="mt-0.5 flex items-center gap-2 text-xs text-neutral-600"><svg width="12" height="12" viewBox="-6 -6 12 12" aria-hidden><Mark kind={control.kind} /></svg>{KIND[control.kind]}</p>
              </div>
              {control.fields.map((f) => limitsOf(shape, f)).map((f) => <Row key={f.key} field={f} value={shape[f.key] ?? 0} onChange={(v) => set(f.key, clamp(v, f.min, f.max))} />)}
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
          {(['corner', 'sharp', 'line'] as const).map((kind) => (
            <div key={kind} className="mb-3">
              <h3 className="mb-1 flex items-center gap-2 text-xs text-neutral-600"><svg width="12" height="12" viewBox="-6 -6 12 12" aria-hidden><Mark kind={kind} /></svg>{KIND[kind]}</h3>
              <ul>
                {HANDLES.filter((h) => h.kind === kind).map((h) => (
                  <li key={h.id}>
                    <button type="button" aria-pressed={picked?.id === h.id} onClick={() => setPicked({ id: h.id, view: Object.keys(h.at)[0] as ViewId })} onPointerEnter={() => setOver(h.id)} onPointerLeave={() => setOver(null)} className={`w-full rounded px-2 py-1 text-left text-xs ${picked?.id === h.id ? 'bg-blue-50 font-medium text-blue-800' : 'hover:bg-neutral-50'}`}>{h.name}</button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      </aside>

      <section className="flex min-h-0 min-w-0 flex-col">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 px-4 py-2 text-xs">
          <span className="tabular-nums">{size[0]} px long, {size[1]} px high, {size[2]} px wide{stops.length > 0 && <strong className="ml-4 font-medium text-red-700" role="status">Stopped by: {stops.map((k) => STOP_NAMES[k]).join(', ')}</strong>}</span>
          <span className="flex items-center gap-4">
            <label className="flex items-center gap-1.5"><input type="checkbox" className="accent-neutral-900" checked={show.areas} onChange={(e) => setShow((s) => ({ ...s, areas: e.target.checked }))} />Areas</label>
            <label className="flex items-center gap-1.5"><input type="checkbox" className="accent-neutral-900" checked={show.rooms} onChange={(e) => setShow((s) => ({ ...s, rooms: e.target.checked }))} />Node boxes</label>
            <label className="flex items-center gap-1.5"><input type="checkbox" className="accent-neutral-900" disabled={sizeOf(shape) === 'small'} checked={show.ghost && sizeOf(shape) === 'large'} onChange={(e) => setShow((s) => ({ ...s, ghost: e.target.checked }))} />My coupe (blue line)</label>
            <label className="flex items-center gap-1.5"><input type="checkbox" className="accent-neutral-900" checked={show.nodes} onChange={(e) => setShow((s) => ({ ...s, nodes: e.target.checked }))} />Nodes</label>
            <button type="button" className={button} onClick={copy}>Copy JSON</button>
          </span>
        </div>
        {copied && <div className="border-b border-neutral-200 px-4 py-2 text-xs" role="status">{copied} <button type="button" className="underline" onClick={() => setCopied('')}>Close</button>{copied.startsWith('The') && <textarea readOnly className="mt-2 h-24 w-full border border-neutral-300 p-2 font-mono" value={JSON.stringify({ format: 'car-nodes-test', version: 5, units: 'px', size: sizeOf(shape), nodes: shape })} />}</div>}
        <svg viewBox="0 0 1225 850" className="min-h-0 w-full flex-1 touch-none select-none" onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
          <rect width="1225" height="850" fill="#fff" onPointerDown={() => setPicked(null)} />
          {VIEWS.map(({ id, title, x, y }) => {
            const d = drawn[id], old = ghost.views[id], flat = id === 'top'
            const blue = (l: readonly XY[]) => (flat || id === 'front' || id === 'rear' ? path(l) + path(l.map(([a, b]) => (flat ? [a, -b] : [-a, b]))) : path(l))
            const parts = (names: string[]) => names.flatMap((n) => [d.outline.sides[n], d.outline.corners[n]]).filter(Boolean)
            const label = HANDLES.find((h) => h.id === (over ?? picked?.id) && h.at[id])
            const tag = label?.at[id]?.(shape)
            return (
              <g key={id} transform={`translate(${x} ${y})`} ref={(el) => { groups.current[id] = el }}>
                <text x={id === 'side' || flat ? 0 : -170} y={id === 'side' ? -408 : flat ? -184 : -300} fontSize="13" fill="#525252">{title}</text>
                {!flat && <line x1={id === 'side' ? 0 : -180} x2={id === 'side' ? BOX.long : 180} stroke="#a3a3a3" />}
                {flat && <line x1={0} x2={BOX.long} stroke="#d4d4d4" strokeDasharray="8 4 2 4" />}
                {(id === 'front' || id === 'rear') && [-1, 1].map((m) => <rect key={m} x={m * (maxWide(shape) - 32) - 15} y={-100} width={30} height={100} rx={5} fill="#fff" stroke="#525252" />)}
                <path d={path(id === 'side' ? [...d.outline.line, ...floorOf(shape)] : d.outline.line) + 'Z'} fill="#fff" />
                {d.glass.map((l, i) => <path key={i} d={path(l) + 'Z'} fill="#ececec" stroke="#171717" strokeWidth="1.1" strokeLinejoin="round" />)}
                {d.lines.map((l, i) => <path key={i} d={path(l.d)} fill="none" stroke={l.thin ? '#8a8a8a' : '#171717'} strokeWidth={l.thin ? 0.8 : 1.1} strokeLinejoin="round" />)}
                <path d={path(id === 'side' ? [...d.outline.line, ...floorOf(shape)] : d.outline.line) + 'Z'} fill="none" stroke="#171717" strokeWidth="2" strokeLinejoin="round" />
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
                    {[...new Set([0, ...widthsOf(shape).flatMap((w) => [w, -w])])].map((w) => <line key={w} {...(flat ? { x1: 0, x2: BOX.long, y1: w, y2: w } : { x1: w, x2: w, y1: -275, y2: 0 })} stroke="#e03131" strokeWidth="0.6" strokeDasharray="4 4" />)}
                    {least.filter((a) => flat || a.id === 'cockpit' || a.id === (id === 'front' ? 'motor' : 'trunk')).map((a) => <path key={a.id} d={path(flat ? areaTop(shape, a) : areaEnd(shape, a)) + 'Z'} fill={stops.includes(a.id) ? '#e03131' : COLORS[a.id]} fillOpacity={stops.includes(a.id) ? 0.4 : 0.22} stroke={stops.includes(a.id) ? '#e03131' : COLORS[a.id]} strokeWidth="1" />)}
                  </g>
                )}
                {id !== 'side' && show.rooms && <g pointerEvents="none">{HANDLES.map((h) => { const l = roomOf(shape, h, id), on = h.id === picked?.id; return l && <path key={h.id} d={path(l) + 'Z'} fill="#8a5a13" fillOpacity={on ? 0.4 : 0.14} stroke="#8a5a13" strokeOpacity={on ? 1 : 0.5} strokeWidth="0.8" /> })}</g>}
                {id === 'side' && show.rooms && <g pointerEvents="none">{OUTLINE.map((k) => { const [a, b, c, e] = boxOf(shape, k), on = k === picked?.id; return <rect key={k} x={a} y={-e} width={b - a} height={e - c} fill="#8a5a13" fillOpacity={on ? 0.4 : 0.14} stroke="#8a5a13" strokeOpacity={on ? 1 : 0.5} strokeWidth="0.8" /> })}</g>}
                <g fill="none" stroke={BLUE} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
                  {parts(lit).map((l, i) => <path key={i} d={path(l)} />)}
                  {d.lines.filter((l) => l.id && lit.includes(l.id)).map((l, i) => <path key={i} d={path(l.d)} />)}
                </g>
                {snap?.view === id && <g stroke="#e03131" strokeWidth="0.8" strokeDasharray="4 3">{snap.x !== undefined && <line x1={snap.x} x2={snap.x} y1={flat ? -200 : -400} y2={flat ? 200 : 10} />}{snap.y !== undefined && <line x1={id === 'side' || flat ? 0 : -180} x2={id === 'side' || flat ? BOX.long : 180} y1={-snap.y} y2={-snap.y} />}</g>}
                {id === 'side' && show.nodes && floorOf(shape).slice(1, 3).map(([a, b]) => <rect key={a} x={a - 3} y={-b - 3} width="6" height="6" fill="#fff" stroke="#171717" pointerEvents="none" />)}
                {show.nodes && [...HANDLES].sort((a, b) => +(a.id === picked?.id) - +(b.id === picked?.id)).filter((h) => h.at[id]).map((h) => {
                  const [a, b] = h.at[id]!(shape), on = h.id === picked?.id
                  return (
                    <g key={h.id} transform={`translate(${a} ${-b})`} data-node={`${id}:${h.id}`} role="button" tabIndex={0} aria-label={`${h.name}, ${title.toLowerCase()} view`} className="cursor-grab outline-none focus-visible:[&>circle:first-child]:stroke-blue-600" onPointerDown={down(h, id)} onPointerEnter={() => setOver(h.id)} onPointerLeave={() => setOver(null)} onKeyDown={key(h, id)}>
                      <circle r="9" fill="transparent" stroke="transparent" />
                      <Mark kind={h.kind} on={on} />
                    </g>
                  )
                })}
                {show.nodes && label && tag && <text x={tag[0]} y={-tag[1] - 13} textAnchor={tag[0] < (id === 'side' || flat ? 70 : -60) ? 'start' : tag[0] > (id === 'side' || flat ? 720 : 60) ? 'end' : 'middle'} fontSize="12" fontWeight="600" fill={BLUE} stroke="#fff" strokeWidth="3.5" paintOrder="stroke" pointerEvents="none">{label.name}</text>}
              </g>
            )
          })}
        </svg>
      </section>
    </div>
  )
}
