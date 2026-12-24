import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { BOX_MAX_M, SCALE, mToScaleCm, mToUnits, unitsToM } from '../../core'
import { isBody, isLine, isPoint, isSize, isTop, rangeOf, type ControlKey } from './controls'
import { BODY_ROUND, type BodyEdits } from './body'
import type { BodyKey, PlanKey } from './car'
import { CoupeDrawing, type Layers } from './CoupeDrawing'
import {
  COUPE_UNITS,
  DEFAULT_LINES,
  buildCoupe,
  moveAnchor,
  restingPoints,
  stopsOf,
  coupeChecks,
  paramsFromUnits,
  settle,
  type CoupeParams,
  type Lines,
  type CoupeCheck,
  type Mark,
  type PointEdits,
} from './coupe'
import { formatUnits } from './format'
import { ARCHETYPES, PRESETS, labRanges, sweep, uniqueness } from './index'
import { DEFAULT_TOP, coupePlan, type Top, type TopKey } from './plan'
import { ANCHOR_PARTS, MOVES, anchorControls, moveLabel, partOf, runsForward, type Anchor, type AnchorKey, type PartId } from './points'
import { bodyForLab3D } from './surface'

// 2D Shape Lab: one base drawing per archetype. Every control is an anchor on the
// drawing: it sets a size, bends a line or moves a point. A broken rule turns its part red.
// Coupe only for now: Muscle and SUV still need their own base drawing.

type Units = Record<keyof CoupeParams, number>

const LAYERS: { key: keyof Layers; label: string }[] = [
  { key: 'base', label: 'Default car (blue)' },
  { key: 'lines', label: 'Body lines' },
  { key: 'measures', label: 'Measures' },
  { key: 'hardpoints', label: 'Hardpoints' },
  { key: 'grid', label: 'Wheel grid' },
]
const KIND_LABEL = { signature: 'Is it still a coupe?', wheel: 'Do the wheels fit?', fit: 'Does it fit the display box?' } as const
const BASE = buildCoupe(PRESETS.coupe.params, DEFAULT_LINES)
const UNIQUE = uniqueness(ARCHETYPES.coupe, PRESETS.coupe.shape, PRESETS.coupe.params)

type Edits = PointEdits & BodyEdits

const round = (v: number, d = 4) => Math.round(v * 10 ** d) / 10 ** d
const roundDeep = (o: unknown): unknown =>
  typeof o === 'number' ? round(o) : Array.isArray(o) ? o.map(roundDeep) : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, roundDeep(v)])) : o

/** A part of the car. One is open at a time. */
function Group({ title, hint, open, onToggle, children }: { title: string; hint: string; open: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <section className="border-t border-neutral-200">
      <h2>
        <button type="button" aria-expanded={open} onClick={onToggle} className="flex w-full items-center gap-2 py-2.5 text-left text-xs hover:bg-neutral-50">
          <span aria-hidden="true" className={`text-neutral-500 transition-transform ${open ? 'rotate-90' : ''}`}>
            ›
          </span>
          <span className="font-semibold text-neutral-900">{title}</span>
          <span className="ml-auto text-neutral-500">{hint}</span>
        </button>
      </h2>
      {open && <div className="pb-3">{children}</div>}
    </section>
  )
}

/** One control in the list; its sliders open right below its name. */
function AnchorRow({ anchor: { key, name }, open, onToggle, children }: { anchor: Anchor; open: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <li>
      <button type="button" id={`anchor-${key}`} aria-expanded={open} onClick={onToggle} className="-mx-2 flex w-[calc(100%+1rem)] items-center gap-2 rounded px-2 py-1 text-left text-xs hover:bg-neutral-50">
        <span className={open ? 'font-semibold' : ''}>{name}</span>
        <span aria-hidden="true" className={`ml-auto text-neutral-500 transition-transform ${open ? 'rotate-90' : ''}`}>
          ›
        </span>
      </button>
      {open && <div className="space-y-2 pb-3 pt-1">{children}</div>}
    </li>
  )
}

interface StepperProps {
  id: ControlKey
  label: string
  /** The control it belongs to, for screen readers. */
  of: string
  range: { min: number; max: number; step: number }
  value: number
  format: (v: number) => string
  /** The rules at a given value of this control. */
  checksAt: (v: number) => CoupeCheck[]
  onChange: (v: number) => void
  onActive: () => void
  /** The control in use, marked in blue. */
  isActive: boolean
}

function Stepper({ id, label, of, range: { min, max, step }, value, format, checksAt, onChange, onActive, isActive }: StepperProps) {
  const snap = (v: number) => round(Math.min(max, Math.max(min, v)), 2)
  // Which steps break a rule. Rules this control can't fix (broken at every step)
  // are left out, so red always points at the control to move.
  const steps = Array.from({ length: Math.round((max - min) / step) + 1 }, (_, i) => checksAt(round(min + i * step, 2)))
  const fixable = steps[0].map((_, r) => steps.some((s) => s[r].pass))
  const band = steps.map((s) => s.every((c, r) => c.pass || !fixable[r]))
  const button = 'h-7 w-7 shrink-0 rounded border border-neutral-300 text-base leading-none hover:bg-neutral-100 disabled:opacity-30'

  return (
    <div onPointerDownCapture={onActive} onFocusCapture={onActive} className={`-mx-2 rounded px-2 py-1 ${isActive ? 'bg-blue-50' : ''}`}>
      <div className="flex items-baseline justify-between text-xs">
        <label htmlFor={id} className="font-medium text-neutral-800">
          <span className="sr-only">{of}: </span>
          {label}
        </label>
        <output htmlFor={id} className="font-semibold tabular-nums">
          {format(value)}
        </output>
      </div>
      <div className="mt-1 flex items-start gap-2">
        <button type="button" className={button} aria-label={`${of}, ${label}: less`} disabled={value <= min} onClick={() => onChange(snap(value - step))}>
          −
        </button>
        <div className="min-w-0 flex-1">
          <input id={id} type="range" className="block w-full accent-neutral-900" min={min} max={max} step={step} value={value} onChange={(e) => onChange(snap(Number(e.target.value)))} />
          {/* One mark per step, centered under the thumb's travel */}
          <div className="mx-[7px] mt-0.5 flex justify-between" aria-hidden="true">
            {band.map((ok, i) => (
              <span key={i} className={`h-1.5 w-0.5 ${ok ? 'bg-neutral-300' : 'bg-red-500'}`} />
            ))}
          </div>
        </div>
        <button type="button" className={button} aria-label={`${of}, ${label}: more`} disabled={value >= max} onClick={() => onChange(snap(value + step))}>
          +
        </button>
      </div>
    </div>
  )
}

const signedCm = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)} cm`

const heading = 'text-xs font-semibold text-neutral-900'

export function Lab2DPage() {
  const [units, setUnits] = useState<Units>(COUPE_UNITS)
  const [lines, setLines] = useState<Lines>(DEFAULT_LINES)
  const [top, setTop] = useState<Top>(DEFAULT_TOP)
  const [edits, setEdits] = useState<Edits>({})
  const [part, setPart] = useState<PartId | null>('wheels')
  const [anchor, setAnchor] = useState<AnchorKey | null>('wheelbase')
  const [picked, setPicked] = useState<{ key: AnchorKey } | null>(null)
  const [show, setShow] = useState<Layers>({ base: true, lines: true, measures: true, hardpoints: true, grid: true })
  const [swept, setSwept] = useState<{ lines: Lines; r: ReturnType<typeof sweep> } | null>(null)
  const [copied, setCopied] = useState(false)
  const [active, setActive] = useState<ControlKey | null>('wheelbase')

  const openAnchor = (key: AnchorKey | null, control?: ControlKey) => {
    setAnchor(key)
    setActive(key && (control ?? Object.values(anchorControls(key))[0]))
  }
  // A point clicked on the drawing: open its part and its sliders.
  // The focus stays on the point, so the arrow keys move it.
  const pick = (key: AnchorKey, control?: ControlKey) => {
    openAnchor(key, control)
    setPart(partOf(key))
    setPicked({ key })
  }
  useEffect(() => {
    if (picked) (document.getElementById(`anchor-${picked.key}`) ?? document.getElementById(picked.key))?.parentElement?.scrollIntoView({ block: 'nearest' })
  }, [picked])

  const g = useMemo(() => buildCoupe(paramsFromUnits(units), lines, top, edits), [units, lines, top, edits])
  const valueOf = (k: ControlKey): number => (isSize(k) ? units[k] : isTop(k) ? top[k] : isPoint(k) ? (edits[k] ?? (k.endsWith(':round') ? lines.corners : 0)) : isBody(k) ? (edits[k] ?? (k.endsWith(':round') ? BODY_ROUND[k.split(':')[0] as BodyKey] : 0)) : lines[k])
  /** The car with one control at another value. */
  const carAt = (k: ControlKey, v: number, l: Lines = lines, e: Edits = edits) =>
    buildCoupe(
      paramsFromUnits(isSize(k) ? (k === 'wheelDiameter' || k === 'width' ? settle({ ...units, [k]: v }) : { ...units, [k]: v }) : units),
      isSize(k) || isTop(k) || isPoint(k) || isBody(k) ? l : { ...l, [k]: v },
      isTop(k) ? { ...top, [k]: v } : top,
      isPoint(k) || isBody(k) ? { ...e, [k]: v } : e,
    )
  const checks = useMemo(() => coupeChecks(g, BOX_MAX_M), [g])
  // Rounding the side outline never affects a rule, so the checks skip that work.
  const sharp = Object.fromEntries(Object.entries(edits).filter(([k]) => !(isPoint(k as ControlKey) && k.endsWith(':round')))) as Edits
  const checksAt = (k: ControlKey) => (v: number) => {
    if (isBody(k)) return coupeChecks(moveAnchor(g, k, v), BOX_MAX_M)
    if (k === 'corners' || (isPoint(k) && k.endsWith(':round'))) return checks
    return coupeChecks(carAt(k, v, { ...lines, corners: DEFAULT_LINES.corners }, sharp), BOX_MAX_M)
  }
  const change = (k: ControlKey) => (v: number) => {
    if (isSize(k)) setUnits((u) => settle({ ...u, [k]: v }))
    else if (isTop(k)) setTop((t) => ({ ...t, [k]: v }))
    else if (isPoint(k) || isBody(k)) setEdits((e) => ({ ...e, [k]: v }))
    else setLines((l) => ({ ...l, [k]: v }))
  }

  // How far each slider goes on this car, and where it is. A point that a shorter or
  // narrower car would leave outside waits at the stop, and comes back with the room.
  const rest = useMemo(() => restingPoints(paramsFromUnits(units), lines), [units, lines])
  const boundsOf = (k: ControlKey) => (isPoint(k) || isBody(k) ? stopsOf(g, rest, k) : k === 'cabinWidth' ? { ...rangeOf(k), max: round(units.width - rangeOf(k).step, 2) } : rangeOf(k))
  const within = (k: ControlKey, v: number) => Math.min(boundsOf(k).max, Math.max(boundsOf(k).min, v))
  const nudge = (k: ControlKey, way: 1 | -1) => change(k)(round(within(k, within(k, valueOf(k)) + way * boundsOf(k).step), 2))
  // The two wheel sliders are always open together, so they reset together.
  const own = part === 'wheels' ? (['wheelbase', 'wheelDiameter'] as ControlKey[]) : anchor ? Object.values(anchorControls(anchor)) : []
  const moved = own.some((k) => (isSize(k) ? units[k] !== COUPE_UNITS[k] : isTop(k) ? top[k] !== DEFAULT_TOP[k] : isLine(k) ? lines[k] !== DEFAULT_LINES[k] : k in edits))
  const resetAnchor = () => {
    setLines((l) => ({ ...l, ...Object.fromEntries(own.filter(isLine).map((k) => [k, DEFAULT_LINES[k]])) }))
    setUnits((u) => settle({ ...u, ...Object.fromEntries(own.filter(isSize).map((k) => [k, COUPE_UNITS[k]])) }))
    setEdits((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !(own as string[]).includes(k))))
    setTop((t) => ({ ...t, ...Object.fromEntries(own.filter(isTop).map((k) => [k, DEFAULT_TOP[k]])) }))
  }

  /** Centimeters from where the default sizes put it, for the point that uses this slider. */
  const cmOf = (k: ControlKey, v: number) => {
    if (isSize(k)) return unitsToM(v - COUPE_UNITS[k]) * 100
    if (!isTop(k)) return v
    const at = (t: Top) => coupePlan(g.params, t)[k.slice(0, -1) as PlanKey].z
    return (at({ ...top, [k as TopKey]: v }) - at({ ...top, [k]: DEFAULT_TOP[k] })) * 100
  }
  /** One slider. It shows out as more: ahead of the center of the car that is against x. */
  const control = (key: ControlKey, own = false) => {
    const s = runsForward(key) ? -1 : 1
    const { min, max, step } = boundsOf(key)
    return {
      id: key,
      range: s < 0 ? { min: 0 - max, max: 0 - min, step } : { min, max, step },
      value: 0 + s * within(key, valueOf(key)),
      format: isSize(key) && own ? (v: number) => `${formatUnits(v)} wheels` : isLine(key) || key.toLowerCase().endsWith('round') ? String : (v: number) => signedCm(Math.round(cmOf(key, v))),
      checksAt: (v: number) => checksAt(key)(s * v),
      onChange: (v: number) => change(key)(s * v),
      onActive: () => setActive(key),
      isActive: active === key,
    }
  }
  const sliders = (a: Anchor) => {
    const c = anchorControls(a.key)
    return MOVES.map((move) => c[move] && <Stepper key={move} {...control(c[move], move === 'size')} of={a.name} label={moveLabel(a.key, move)} />)
  }
  const resetButton = (label: string) => (
    <button type="button" disabled={!moved} onClick={resetAnchor} className="w-full rounded border border-neutral-300 px-2 py-1.5 text-xs hover:bg-neutral-50 disabled:opacity-40">
      {label}
    </button>
  )

  const marks = useMemo(() => new Set<Mark>(checks.filter((c) => !c.pass).flatMap((c) => c.marks)), [checks])
  const failed = checks.filter((c) => !c.pass).length
  const h = g.hardpoints

  const json = useMemo(
    () =>
      JSON.stringify(
        roundDeep({ car: g.car, body: bodyForLab3D(g) }),
        null,
        2,
      ).replace(/\[[\s\d.,-]+\]/g, (list) => list.replace(/\s+/g, ' ')),
    [g],
  )
  const sw = swept?.lines === lines ? swept.r : null
  const sizes: [string, number][] = [
    ['Length', h.length],
    ['Height', h.height],
    ['Body width', h.width],
    ['Cabin width', g.params.cabinWidth],
    ['Wheelbase', h.wheelbase],
  ]

  return (
    <div className="grid h-full min-h-0 grid-cols-[300px_1fr] text-sm">
      <aside className="flex min-h-0 flex-col gap-4 overflow-y-auto border-r border-neutral-200 bg-white p-4">
        <div className="border-b border-neutral-200">
          {ANCHOR_PARTS.map(({ id, title, anchors }) => (
            <Group
              key={id}
              title={title}
              hint={`${anchors.length} controls`}
              open={part === id}
              onToggle={() => {
                setPart(part === id ? null : id)
                openAnchor(id === 'wheels' && part !== id ? 'wheelbase' : null)
              }}
            >
              {id === 'wheels' ? (
                <div className="space-y-2">
                  {anchors.map((a) => {
                    const key = a.key as keyof CoupeParams
                    return <Stepper key={key} {...control(key, true)} onActive={() => openAnchor(a.key)} of="Wheels" label={a.name} />
                  })}
                  {resetButton('Reset wheels')}
                </div>
              ) : (
                <ul>
                  {anchors.map((a) => (
                    <AnchorRow key={a.key} anchor={a} open={anchor === a.key} onToggle={() => openAnchor(anchor === a.key ? null : a.key)}>
                      {sliders(a)}
                      {resetButton('Reset this control')}
                    </AnchorRow>
                  ))}
                </ul>
              )}
            </Group>
          ))}
        </div>

        <section>
          <h2 className={`${heading} mb-1`}>Whole car</h2>
          <Stepper {...control('corners')} of="Whole car" label="Sharp to soft" />
        </section>

        <section className="grid grid-cols-2 gap-1.5 text-xs">
          <h2 className={`${heading} col-span-2`}>Show</h2>
          {LAYERS.map(({ key, label }) => (
            <label key={key} className="flex items-center gap-2">
              <input type="checkbox" className="accent-neutral-900" checked={show[key]} onChange={(e) => setShow((s) => ({ ...s, [key]: e.target.checked }))} /> {label}
            </label>
          ))}
        </section>

        <button
          type="button"
          onClick={() => {
            setUnits(COUPE_UNITS)
            setLines(DEFAULT_LINES)
            setTop(DEFAULT_TOP)
            setEdits({})
          }}
          className="rounded border border-neutral-300 px-2 py-1.5 text-xs hover:bg-neutral-50"
        >
          Back to the default car
        </button>
      </aside>

      <section className="min-h-0 overflow-y-auto bg-white">
        <CoupeDrawing
          g={g} base={BASE} marks={marks} show={show} anchor={anchor} onPick={pick} onNudge={nudge}
        />

        <div className="border-t border-neutral-200 p-4">
          <h2 className={`${heading} mb-3`} aria-live="polite">
            Checks: {failed === 0 ? 'all rules pass' : <span className="text-red-600">{failed} {failed === 1 ? 'rule is' : 'rules are'} broken</span>}
          </h2>
          <div className="grid gap-x-8 gap-y-4 lg:grid-cols-3">
            {(['signature', 'wheel', 'fit'] as const).map((kind) => (
              <div key={kind}>
                <h3 className="mb-2 text-xs font-medium text-neutral-500">{KIND_LABEL[kind]}</h3>
                <ul className="space-y-2.5 text-xs">
                  {checks
                    .filter((c) => c.kind === kind)
                    .map((c) => (
                      <li key={c.label}>
                        <div className={`flex justify-between gap-2 font-medium ${c.pass ? 'text-neutral-900' : 'text-red-600'}`}>
                          <span>
                            {c.pass ? '✓' : '✗'} {c.label}
                          </span>
                          <span className="shrink-0 tabular-nums">{c.value}</span>
                        </div>
                        <p className="text-neutral-500">{c.why}</p>
                      </li>
                    ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="grid gap-x-8 gap-y-4 border-t border-neutral-200 p-4 text-xs lg:grid-cols-3">
          <div>
            <h2 className={`${heading} mb-2`}>Size</h2>
            <table className="w-full tabular-nums">
              <tbody>
                {sizes.map(([label, m]) => (
                  <tr key={label} className="border-b border-neutral-100">
                    <th scope="row" className="py-1 text-left font-normal text-neutral-600">{label}</th>
                    <td className="py-1 text-right font-medium">{formatUnits(mToUnits(m))} wheels</td>
                    <td className="py-1 text-right text-neutral-500">{m.toFixed(2)} m</td>
                    <td className="py-1 text-right text-neutral-500">{mToScaleCm(m).toFixed(1)} cm at 1:{SCALE}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div>
            <h2 className={`${heading} mb-2`}>Test the limits</h2>
            <button type="button" onClick={() => setSwept({ lines, r: sweep('coupe', PRESETS.coupe.params, labRanges('coupe', unitsToM), 3, lines) })} className="rounded bg-neutral-900 px-3 py-1.5 font-medium text-white hover:bg-neutral-700">
              Test every combination
            </button>
            {sw && (
              <p className="mt-2 tabular-nums text-neutral-700">
                Still a coupe: {sw.signatureHolds} of {sw.total}. Wheels fit: {sw.wheelFits}. Fits the box: {sw.fits}.
              </p>
            )}
            <p className="mt-3 text-neutral-500">
              {UNIQUE.pass ? '✓ Not a copy' : '✗ Close to a real car'}: nearest of 8 real coupes is the {UNIQUE.nearest.name}. Their measurements are unverified estimates.
            </p>
          </div>
          <div className="min-w-0">
            <h2 className={`${heading} mb-2`}>Preset for the 3D Lab</h2>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard.writeText(json).then(() => {
                  setCopied(true)
                  setTimeout(() => setCopied(false), 1200)
                })
              }}
              className="rounded border border-neutral-300 px-3 py-1.5 hover:bg-neutral-50"
            >
              {copied ? 'Copied' : 'Copy JSON'}
            </button>
            <pre className="mt-2 max-h-40 overflow-auto rounded bg-neutral-100 p-2 text-[10px] leading-tight">{json}</pre>
          </div>
        </div>
      </section>
    </div>
  )
}
