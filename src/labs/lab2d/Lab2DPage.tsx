import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { BOX_MAX_M, SCALE, mToScaleCm, mToUnits, unitsToM } from '../../core'
import { DEFAULT_LIMITS, exportLimits, isPoint, isSize, isTop, loadLimits, rangeOf, saveLimits, type AppLimits, type ControlKey, type Limit } from './appLimits'
import { PLAN_KEYS, POINT_KEYS, type PlanKey, type PointKey } from './car'
import { CoupeDrawing, type Layers } from './CoupeDrawing'
import {
  COUPE_UNITS,
  DEFAULT_LINES,
  LINE_MAX,
  LINE_PARTS,
  buildCoupe,
  coupeChecks,
  paramsFromUnits,
  settle,
  type CoupeParams,
  type LineKey,
  type Lines,
  type CoupeCheck,
  type Mark,
  type PointEdits,
} from './coupe'
import { formatUnits } from './format'
import { ARCHETYPE_IDS, ARCHETYPES, PRESETS, labRanges, sweep, uniqueness } from './index'
import { DEFAULT_TOP, type Top } from './plan'
import { POINT_NAME, pointControls } from './points'

// 2D Shape Lab: one base drawing per archetype. Sliders stretch it in wheel
// steps, line controls bend it, and any broken rule turns its part red.
// Coupe only for now: Muscle and SUV still need their own base drawing.

type Units = Record<keyof CoupeParams, number>

// The panel, one group open at a time.
type GroupId = 'wheels' | 'body' | 'ends' | 'lines' | 'side' | 'top'
const SIZE_GROUPS: { id: GroupId; title: string; keys: (keyof CoupeParams)[] }[] = [
  { id: 'wheels', title: 'Wheels', keys: ['wheelDiameter', 'wheelbase', 'rideHeight'] },
  { id: 'body', title: 'Body and cabin', keys: ['bodyHeight', 'width', 'cabinHeight', 'cabinWidth'] },
  { id: 'ends', title: 'Front and rear', keys: ['frontOverhang', 'rearOverhang'] },
]
const groupOf = (k: ControlKey): GroupId => (isTop(k) ? 'top' : isPoint(k) ? 'side' : (SIZE_GROUPS.find((s) => (s.keys as string[]).includes(k))?.id ?? 'lines'))

const SIZE_LABEL: Record<keyof CoupeParams, string> = {
  wheelbase: 'Wheelbase',
  frontOverhang: 'Front overhang',
  rearOverhang: 'Rear overhang',
  rideHeight: 'Ride height',
  bodyHeight: 'Body height',
  cabinHeight: 'Cabin height',
  width: 'Body width',
  cabinWidth: 'Cabin width',
  wheelDiameter: 'Wheel size',
}
const LAYERS: { key: keyof Layers; label: string }[] = [
  { key: 'base', label: 'Default car (blue)' },
  { key: 'measures', label: 'Measures' },
  { key: 'hardpoints', label: 'Hardpoints' },
  { key: 'grid', label: 'Wheel grid' },
]
const KIND_LABEL = { signature: 'Is it still a coupe?', wheel: 'Do the wheels fit?', fit: 'Does it fit the display box?' } as const
const LINE_CONTROLS: { key: LineKey; label: string; ends: [string, string] }[] = [
  ...LINE_PARTS.map((p) => ({ ...p, ends: ['straight', 'curved'] as [string, string] })),
  { key: 'cut', label: 'Tail cut', ends: ['none', 'deep'] },
  { key: 'corners', label: 'Corners', ends: ['sharp', 'rounded'] },
]

const ANCHOR_LABEL: Record<PlanKey, string> = { front: 'Front', middle: 'Middle', rear: 'Rear' }
const ANCHOR_CONTROLS = [
  { part: 'Z', label: 'In / out', ends: ['narrow', 'wide'] },
  { part: 'X', label: 'Forward / back', ends: ['forward', 'back'] },
  { part: 'Round', label: 'Round', ends: ['sharp', 'soft'] },
] as const

const BASE = buildCoupe(PRESETS.coupe.params, DEFAULT_LINES)
const UNIQUE = uniqueness(ARCHETYPES.coupe, PRESETS.coupe.shape, PRESETS.coupe.params)

const round = (v: number, d = 4) => Math.round(v * 10 ** d) / 10 ** d
const roundDeep = (o: unknown): unknown =>
  typeof o === 'number' ? round(o) : Array.isArray(o) ? o.map(roundDeep) : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, roundDeep(v)])) : o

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
      {open && <div className="space-y-3 pb-4">{children}</div>}
    </section>
  )
}

interface StepperProps {
  id: ControlKey
  label: string
  /** Names for the two ends of the slider. */
  ends?: readonly [string, string]
  value: number
  format: (v: number) => string
  /** The rules at a given value of this control. */
  checksAt: (v: number) => CoupeCheck[]
  /** The app's min and max. They never change the car, only the blue marks. */
  limit: Limit
  onChange: (v: number) => void
  onLimit: (l: Limit) => void
  onActive: () => void
  /** The control in use, marked in blue. */
  isActive: boolean
}

// Two native sliders share one row: only their handles catch the pointer.
const LIMIT_HANDLE =
  'pointer-events-none absolute inset-0 h-full w-full appearance-none bg-transparent ' +
  '[&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:w-2.5 [&::-webkit-slider-thumb]:cursor-ew-resize [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-sm [&::-webkit-slider-thumb]:bg-blue-600 ' +
  '[&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:w-2.5 [&::-moz-range-thumb]:cursor-ew-resize [&::-moz-range-thumb]:rounded-sm [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-blue-600'

function Stepper({ id, label, ends, value, format, checksAt, limit, onChange, onLimit, onActive, isActive }: StepperProps) {
  const { min, max, step } = rangeOf(id)
  const snap = (v: number) => round(Math.min(max, Math.max(min, v)), 2)
  // Which steps break a rule. Rules this control can't fix (broken at every step)
  // are left out, so red always points at the control to move.
  const steps = Array.from({ length: Math.round((max - min) / step) + 1 }, (_, i) => checksAt(round(min + i * step, 2)))
  const fixable = steps[0].map((_, r) => steps.some((s) => s[r].pass))
  const band = steps.map((s) => s.every((c, r) => c.pass || !fixable[r]))
  const pos = (v: number) => `${((v - min) / (max - min)) * 100}%`
  const button = 'h-7 w-7 shrink-0 rounded border border-neutral-300 text-base leading-none hover:bg-neutral-100 disabled:opacity-30'

  const moveLimit = (end: 0 | 1, raw: number) => {
    const v = end === 0 ? Math.min(snap(raw), limit[1]) : Math.max(snap(raw), limit[0])
    onLimit(end === 0 ? [v, limit[1]] : [limit[0], v])
  }

  return (
    <div onPointerDownCapture={onActive} onFocusCapture={onActive} className={`-mx-2 rounded px-2 py-1 ${isActive ? 'bg-blue-50' : ''}`}>
      <div className="flex items-baseline justify-between text-xs">
        <label htmlFor={id} className="font-medium text-neutral-800">
          {label}
          {ends && <span className="font-normal text-neutral-500"> {ends[0]} to {ends[1]}</span>}
        </label>
        <output htmlFor={id} className="font-semibold tabular-nums">
          {format(value)}
        </output>
      </div>
      <div className="mt-1 flex items-start gap-2">
        <button type="button" className={button} aria-label={`${label}: less`} disabled={value <= min} onClick={() => onChange(snap(value - step))}>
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
          <div className="relative mx-0.5 mt-1 h-4">
            <div className="absolute inset-x-[5px] top-1/2 h-0.5 -translate-y-1/2 bg-blue-100" />
            <div className="absolute inset-x-[5px] top-1/2 h-0.5 -translate-y-1/2">
              <div className="absolute inset-y-0 bg-blue-600" style={{ left: pos(limit[0]), right: `calc(100% - ${pos(limit[1])})` }} />
            </div>
            {([0, 1] as const).map((end) => (
              <input
                key={end}
                type="range"
                aria-label={`${label}: app ${end === 0 ? 'minimum' : 'maximum'}`}
                className={LIMIT_HANDLE}
                // When both handles meet at the far right, the minimum must stay reachable.
                style={{ zIndex: end === 0 && limit[0] > (min + max) / 2 ? 2 : 1 }}
                min={min}
                max={max}
                step={step}
                value={limit[end]}
                onChange={(e) => moveLimit(end, Number(e.target.value))}
              />
            ))}
          </div>
          <div className="flex justify-between text-[11px] leading-4 tabular-nums text-blue-700">
            <span>min {format(limit[0])}</span>
            <span>max {format(limit[1])}</span>
          </div>
        </div>
        <button type="button" className={button} aria-label={`${label}: more`} disabled={value >= max} onClick={() => onChange(snap(value + step))}>
          +
        </button>
      </div>
    </div>
  )
}

const POINT_LABELS = ['Left / right', 'Up / down', 'Round'] as const
const signedCm = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)} cm`

const heading = 'text-xs font-semibold text-neutral-900'

export function Lab2DPage() {
  const [units, setUnits] = useState<Units>(COUPE_UNITS)
  const [lines, setLines] = useState<Lines>(DEFAULT_LINES)
  const [top, setTop] = useState<Top>(DEFAULT_TOP)
  const [edits, setEdits] = useState<PointEdits>({})
  const [point, setPoint] = useState<PointKey>('frontChin')
  const [anchor, setAnchor] = useState<PlanKey>('front')
  const [open, setOpen] = useState<GroupId | null>('wheels')
  const [picked, setPicked] = useState<{ key: ControlKey } | null>(null)
  const [show, setShow] = useState<Layers>({ base: true, measures: true, hardpoints: true, grid: true })
  const [swept, setSwept] = useState<{ lines: Lines; r: ReturnType<typeof sweep> } | null>(null)
  const [copied, setCopied] = useState(false)
  const [limits, setLimits] = useState<AppLimits>(loadLimits)
  const [active, setActive] = useState<ControlKey>('wheelbase')
  useEffect(() => saveLimits(limits), [limits])

  // A point clicked on the drawing: open its group, then move to its slider.
  const pick = (key: ControlKey, at?: PointKey) => {
    setActive(key)
    setOpen(at ? 'side' : groupOf(key))
    if (at) setPoint(at)
    if (isTop(key)) setAnchor(PLAN_KEYS.find((k) => key.startsWith(k))!)
    setPicked({ key })
  }
  useEffect(() => {
    const slider = picked && document.getElementById(picked.key)
    slider?.focus({ preventScroll: true })
    slider?.parentElement?.scrollIntoView({ block: 'nearest' })
  }, [picked])
  const group = (id: GroupId) => ({ open: open === id, onToggle: () => setOpen((o) => (o === id ? null : id)) })

  const valueOf = (k: ControlKey): number => (isSize(k) ? units[k] : isTop(k) ? top[k] : isPoint(k) ? (edits[k] ?? (k.endsWith(':round') ? lines.corners : 0)) : lines[k])
  /** The car with one control at another value. */
  const carAt = (k: ControlKey, v: number, l: Lines = lines, e: PointEdits = edits) =>
    buildCoupe(
      paramsFromUnits(isSize(k) ? (k === 'wheelDiameter' ? settle({ ...units, [k]: v }) : { ...units, [k]: v }) : units),
      isSize(k) || isTop(k) || isPoint(k) ? l : { ...l, [k]: v },
      isTop(k) ? { ...top, [k]: v } : top,
      isPoint(k) ? { ...e, [k]: v } : e,
    )
  // Rounding never affects a rule, so the checks skip that work.
  const sharp = Object.fromEntries(Object.entries(edits).filter(([k]) => !k.endsWith(':round'))) as PointEdits
  const checksAt = (k: ControlKey) => (v: number) => {
    const rounding = k === 'corners' || k.endsWith(':round')
    return coupeChecks(rounding ? carAt('nose', lines.nose, { ...lines, corners: DEFAULT_LINES.corners }, sharp) : carAt(k, v, { ...lines, corners: DEFAULT_LINES.corners }, sharp), BOX_MAX_M)
  }
  const change = (k: ControlKey) => (v: number) => {
    if (isSize(k)) setUnits((u) => settle({ ...u, [k]: v }))
    else if (isTop(k)) setTop((t) => ({ ...t, [k]: v }))
    else if (isPoint(k)) setEdits((e) => ({ ...e, [k]: v }))
    else setLines((l) => ({ ...l, [k]: v }))
  }

  const control = (key: ControlKey) => ({
    id: key,
    value: valueOf(key),
    format: isSize(key) ? formatUnits : isPoint(key) && !key.endsWith(':round') ? signedCm : String,
    checksAt: checksAt(key),
    onChange: change(key),
    limit: limits[key],
    onLimit: ([lo, hi]: Limit) => {
      // An overhang limit can't go below what the wheel needs either.
      const fit = (v: number) => (key === 'frontOverhang' || key === 'rearOverhang' ? settle({ ...units, [key]: v })[key] : v)
      setLimits((all) => ({ ...all, [key]: [fit(lo), fit(hi)] }))
    },
    onActive: () => setActive(key),
    isActive: active === key,
  })

  const g = useMemo(() => buildCoupe(paramsFromUnits(units), lines, top, edits), [units, lines, top, edits])
  const checks = useMemo(() => coupeChecks(g, BOX_MAX_M), [g])
  const marks = useMemo(() => new Set<Mark>(checks.filter((c) => !c.pass).flatMap((c) => c.marks)), [checks])
  const failed = checks.filter((c) => !c.pass).length
  const h = g.hardpoints

  const json = useMemo(
    () =>
      JSON.stringify(
        roundDeep({ car: g.car, appLimits: exportLimits(limits) }),
        null,
        2,
      ),
    [g, limits],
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
        <div className="flex gap-1">
          {ARCHETYPE_IDS.map((a) => (
            <button
              key={a}
              type="button"
              disabled={a !== 'coupe'}
              title={a === 'coupe' ? undefined : 'Needs its own base drawing first'}
              className={`flex-1 rounded px-2 py-1.5 font-medium ${a === 'coupe' ? 'bg-neutral-900 text-white' : 'bg-neutral-100 text-neutral-400'}`}
            >
              {ARCHETYPES[a].name}
            </button>
          ))}
        </div>

        <section className="grid grid-cols-2 gap-1.5 text-xs">
          <h2 className={`${heading} col-span-2`}>Show</h2>
          {LAYERS.map(({ key, label }) => (
            <label key={key} className="flex items-center gap-2">
              <input type="checkbox" className="accent-neutral-900" checked={show[key]} onChange={(e) => setShow((s) => ({ ...s, [key]: e.target.checked }))} /> {label}
            </label>
          ))}
        </section>

        <p className="text-xs text-neutral-500">Click a point on the drawing to get its slider. Red breaks a rule, blue is the app's min and max.</p>

        <div className="border-b border-neutral-200">
          {SIZE_GROUPS.map(({ id, title, keys }) => (
            <Group key={id} title={title} hint="in wheels" {...group(id)}>
              {keys.map((key) => (
                <Stepper key={key} {...control(key)} label={SIZE_LABEL[key]} />
              ))}
            </Group>
          ))}

          <Group title="Lines" hint={`0 to ${LINE_MAX}`} {...group('lines')}>
            {LINE_CONTROLS.map(({ key, label, ends }) => (
              <Stepper key={key} {...control(key)} label={label} ends={ends} />
            ))}
          </Group>

          <Group title="Side view points" hint="eleven points" {...group('side')}>
            <select
              aria-label="Point"
              value={point}
              onChange={(e) => {
                const k = e.target.value as PointKey
                setPoint(k)
                setActive(pointControls(k)[0])
              }}
              className="w-full rounded border border-neutral-300 bg-white px-2 py-1.5 text-xs font-medium"
            >
              {POINT_KEYS.map((k) => (
                <option key={k} value={k}>
                  {POINT_NAME[k]}
                </option>
              ))}
            </select>
            {pointControls(point).map((key, i) => (
              <Stepper key={key} {...control(key)} label={isSize(key) ? `${POINT_LABELS[i]}: ${SIZE_LABEL[key].toLowerCase()}` : POINT_LABELS[i]} ends={i === 2 ? ['sharp', 'soft'] : undefined} />
            ))}
            <button
              type="button"
              disabled={!Object.keys(edits).some((k) => k.startsWith(`${point}:`))}
              onClick={() => setEdits((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !k.startsWith(`${point}:`))) as PointEdits)}
              className="w-full rounded border border-neutral-300 px-2 py-1.5 text-xs hover:bg-neutral-50 disabled:opacity-40"
            >
              Reset this point
            </button>
          </Group>

          <Group title="Top view points" hint="three anchors" {...group('top')}>
          <div className="flex gap-1">
            {PLAN_KEYS.map((k) => (
              <button
                key={k}
                type="button"
                aria-pressed={k === anchor}
                onClick={() => {
                  setAnchor(k)
                  setActive(`${k}Z`)
                }}
                className={`flex-1 rounded px-2 py-1 text-xs font-medium ${k === anchor ? 'bg-blue-600 text-white' : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'}`}
              >
                {ANCHOR_LABEL[k]}
              </button>
            ))}
          </div>
          {ANCHOR_CONTROLS.map(({ part, label, ends }) => {
            const key = `${anchor}${part}` as const
            return <Stepper key={key} {...control(key)} label={label} ends={ends} />
          })}
          </Group>
        </div>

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
        <button type="button" onClick={() => setLimits(DEFAULT_LIMITS)} className="-mt-3 rounded border border-neutral-300 px-2 py-1.5 text-xs hover:bg-neutral-50">
          Reset app limits
        </button>
      </aside>

      <section className="min-h-0 overflow-y-auto bg-white">
        <CoupeDrawing
          g={g} base={BASE} marks={marks} show={show} limits={limits} active={active} preview={carAt} onPick={pick}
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
