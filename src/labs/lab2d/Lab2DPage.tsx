import { useEffect, useMemo, useState } from 'react'
import { BOX_MAX_M, SCALE, UNIT_M, mToScaleCm, mToUnits, unitsToM } from '../../core'
import { DEFAULT_LIMITS, exportLimits, loadLimits, rangeOf, saveLimits, type AppLimits, type ControlKey, type Limit } from './appLimits'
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
} from './coupe'
import { formatUnits } from './format'
import { ARCHETYPE_IDS, ARCHETYPES, PRESETS, labRanges, sweep, toCoreHardpoints, uniqueness } from './index'

// 2D Shape Lab: one base drawing per archetype. Sliders stretch it in wheel
// steps, line controls bend it, and any broken rule turns its part red.
// Coupe only for now: Muscle and SUV still need their own base drawing.

type Units = Record<keyof CoupeParams, number>

const SLIDERS: { key: keyof CoupeParams; label: string }[] = [
  { key: 'wheelbase', label: 'Wheelbase' },
  { key: 'frontOverhang', label: 'Front overhang' },
  { key: 'rearOverhang', label: 'Rear overhang' },
  { key: 'rideHeight', label: 'Ride height' },
  { key: 'bodyHeight', label: 'Body height' },
  { key: 'cabinHeight', label: 'Cabin height' },
  { key: 'width', label: 'Body width' },
  { key: 'cabinWidth', label: 'Cabin width' },
  { key: 'wheelDiameter', label: 'Wheel size' },
]
const LAYERS: { key: keyof Layers; label: string }[] = [
  { key: 'base', label: 'Default car (blue)' },
  { key: 'limits', label: 'App limits (min and max)' },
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

const BASE = buildCoupe(PRESETS.coupe.params, DEFAULT_LINES)
const UNIQUE = uniqueness(ARCHETYPES.coupe, PRESETS.coupe.shape, PRESETS.coupe.params)

const round = (v: number, d = 4) => Math.round(v * 10 ** d) / 10 ** d
const roundDeep = (o: unknown): unknown =>
  typeof o === 'number' ? round(o) : Array.isArray(o) ? o.map(roundDeep) : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, roundDeep(v)])) : o

const checksFor = (units: Units, lines: Lines) => coupeChecks(buildCoupe(paramsFromUnits(units), lines), BOX_MAX_M)

interface StepperProps {
  id: ControlKey
  label: string
  /** Names for the two ends of the slider. */
  ends?: [string, string]
  value: number
  format: (v: number) => string
  /** The rules at a given value of this control. */
  checksAt: (v: number) => CoupeCheck[]
  /** App limits, or null when hidden. */
  limit: Limit | null
  onChange: (v: number) => void
  onLimit: (l: Limit) => void
  /** Show the car at this value while a limit moves; null ends it. */
  onPreview: (v: number | null) => void
  onActive: () => void
}

// Two native sliders share one row: only their handles catch the pointer.
const LIMIT_HANDLE =
  'pointer-events-none absolute inset-0 h-full w-full appearance-none bg-transparent ' +
  '[&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:w-2.5 [&::-webkit-slider-thumb]:cursor-ew-resize [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-sm [&::-webkit-slider-thumb]:bg-blue-600 ' +
  '[&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:w-2.5 [&::-moz-range-thumb]:cursor-ew-resize [&::-moz-range-thumb]:rounded-sm [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-blue-600'

function Stepper({ id, label, ends, value, format, checksAt, limit, onChange, onLimit, onPreview, onActive }: StepperProps) {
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
    if (!limit) return
    const v = end === 0 ? Math.min(snap(raw), limit[1]) : Math.max(snap(raw), limit[0])
    onLimit(end === 0 ? [v, limit[1]] : [limit[0], v])
    onPreview(v)
  }

  return (
    <div onPointerDownCapture={onActive} onFocusCapture={onActive}>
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
          {limit && (
            <>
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
                    onPointerUp={() => onPreview(null)}
                    onPointerCancel={() => onPreview(null)}
                    onKeyUp={() => onPreview(null)}
                    onBlur={() => onPreview(null)}
                  />
                ))}
              </div>
              <div className="flex justify-between text-[11px] leading-4 tabular-nums text-blue-700">
                <span>min {format(limit[0])}</span>
                <span>max {format(limit[1])}</span>
              </div>
            </>
          )}
        </div>
        <button type="button" className={button} aria-label={`${label}: more`} disabled={value >= max} onClick={() => onChange(snap(value + step))}>
          +
        </button>
      </div>
    </div>
  )
}

const heading = 'text-xs font-semibold text-neutral-900'

export function Lab2DPage() {
  const [units, setUnits] = useState<Units>(COUPE_UNITS)
  const [lines, setLines] = useState<Lines>(DEFAULT_LINES)
  const [show, setShow] = useState<Layers>({ base: true, limits: true, measures: true, hardpoints: true, grid: true })
  const [swept, setSwept] = useState<{ lines: Lines; r: ReturnType<typeof sweep> } | null>(null)
  const [copied, setCopied] = useState(false)
  const [limits, setLimits] = useState<AppLimits>(loadLimits)
  const [active, setActive] = useState<ControlKey | null>(null)
  const [preview, setPreview] = useState<{ key: ControlKey; v: number } | null>(null)
  useEffect(() => saveLimits(limits), [limits])

  // The car on screen: the sliders, or the limit being dragged.
  const shownUnits = useMemo(() => (preview && preview.key in units ? settle({ ...units, [preview.key]: preview.v }) : units), [preview, units])
  const shownLines = useMemo(() => (preview && preview.key in lines ? { ...lines, [preview.key]: preview.v } : lines), [preview, lines])
  const shared = (key: ControlKey) => ({
    id: key,
    limit: show.limits ? limits[key] : null,
    onLimit: ([lo, hi]: Limit) => {
      // An overhang limit can't go below what the wheel needs either.
      const fit = (v: number) => (key === 'frontOverhang' || key === 'rearOverhang' ? settle({ ...units, [key]: v })[key] : v)
      setLimits((all) => ({ ...all, [key]: [fit(lo), fit(hi)] }))
    },
    onPreview: (v: number | null) => setPreview(v === null ? null : { key, v }),
    onActive: () => setActive(key),
  })

  const g = useMemo(() => buildCoupe(paramsFromUnits(shownUnits), shownLines), [shownUnits, shownLines])
  const checks = useMemo(() => coupeChecks(g, BOX_MAX_M), [g])
  const marks = useMemo(() => new Set<Mark>(checks.filter((c) => !c.pass).flatMap((c) => c.marks)), [checks])
  const failed = checks.filter((c) => !c.pass).length
  const h = g.hardpoints

  const json = useMemo(
    () =>
      JSON.stringify(
        roundDeep({
          archetype: 'coupe',
          signature: ARCHETYPES.coupe.signature,
          units: { meters: true, wheelUnitM: UNIT_M, scale: `1:${SCALE}` },
          wheels: shownUnits,
          lines: shownLines,
          preset: { id: 'coupe', hardpoints: toCoreHardpoints(h), width: h.width },
          cabinWidthM: g.params.cabinWidth,
          appLimits: exportLimits(limits),
        }),
        null,
        2,
      ),
    [g, h, limits, shownLines, shownUnits],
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
      <aside className="flex min-h-0 flex-col gap-5 overflow-y-auto border-r border-neutral-200 bg-white p-4">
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

        <section className="space-y-1.5 text-xs">
          <h2 className={heading}>Show</h2>
          {LAYERS.map(({ key, label }) => (
            <label key={key} className="flex items-center gap-2">
              <input type="checkbox" className="accent-neutral-900" checked={show[key]} onChange={(e) => setShow((s) => ({ ...s, [key]: e.target.checked }))} /> {label}
            </label>
          ))}
        </section>

        <section className="space-y-3">
          <h2 className={heading}>
            Proportions <span className="font-normal text-neutral-500">in wheels. Red breaks a rule, blue is the app's min and max</span>
          </h2>
          {SLIDERS.map((s) => (
            <Stepper
              key={s.key}
              {...shared(s.key)}
              label={s.label}
              value={units[s.key]}
              format={formatUnits}
              checksAt={(v) => checksFor(s.key === 'wheelDiameter' ? settle({ ...units, [s.key]: v }) : { ...units, [s.key]: v }, lines)}
              onChange={(v) => setUnits((u) => settle({ ...u, [s.key]: v }))}
            />
          ))}
        </section>

        <section className="space-y-3">
          <h2 className={heading}>
            Lines <span className="font-normal text-neutral-500">0 to {LINE_MAX}</span>
          </h2>
          {LINE_CONTROLS.map(({ key, label, ends }) => (
            <Stepper
              key={key}
              {...shared(key)}
              label={label}
              value={lines[key]}
              format={String}
              checksAt={(v) => checksFor(units, { ...lines, [key]: v })}
              ends={ends}
              onChange={(v) => setLines((l) => ({ ...l, [key]: v }))}
            />
          ))}
        </section>

        <button
          type="button"
          onClick={() => {
            setUnits(COUPE_UNITS)
            setLines(DEFAULT_LINES)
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
        <CoupeDrawing g={g} base={BASE} marks={marks} show={show} limits={limits} active={active} />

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
