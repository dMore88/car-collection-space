import { useMemo, useState } from 'react'
import { BOX_MAX_M, SCALE, UNIT_M, mToScaleCm, mToUnits, unitsToM } from '../../core'
import { CoupeDrawing, type Layers } from './CoupeDrawing'
import {
  COUPE_RANGE,
  COUPE_UNITS,
  DEFAULT_LINES,
  LINE_PARTS,
  LINE_STYLES,
  buildCoupe,
  coupeChecks,
  paramsFromUnits,
  type Corners,
  type Lines,
  type Mark,
} from './coupe'
import { formatUnits } from './format'
import { ARCHETYPE_IDS, ARCHETYPES, LAB_LIMITS_UNITS, PRESETS, labRanges, sweep, toCoreHardpoints, uniqueness, type Params } from './index'

// 2D Shape Lab: one base drawing per archetype. Sliders stretch it in wheel
// steps, line controls bend it, and any broken rule turns its part red.
// Coupe only for now: Muscle and SUV still need their own base drawing.

type Units = Record<keyof Params, number>

const SLIDERS: { key: keyof Params; label: string }[] = [
  { key: 'wheelbase', label: 'Wheelbase' },
  { key: 'frontOverhang', label: 'Front overhang' },
  { key: 'rearOverhang', label: 'Rear overhang' },
  { key: 'rideHeight', label: 'Ride height' },
  { key: 'bodyHeight', label: 'Body height' },
  { key: 'cabinHeight', label: 'Cabin height' },
  { key: 'width', label: 'Width' },
  { key: 'wheelDiameter', label: 'Wheel size' },
]
const LAYERS: { key: keyof Layers; label: string }[] = [
  { key: 'base', label: 'Default car (blue)' },
  { key: 'measures', label: 'Measures' },
  { key: 'hardpoints', label: 'Hardpoints' },
  { key: 'grid', label: 'Wheel grid' },
]
const KIND_LABEL = { signature: 'Is it still a coupe?', wheel: 'Do the wheels fit?', fit: 'Does it fit the display box?' } as const
const CORNERS: Corners[] = ['sharp', 'rounded']

const BASE = buildCoupe(PRESETS.coupe.params, DEFAULT_LINES)
const UNIQUE = uniqueness(ARCHETYPES.coupe, PRESETS.coupe.shape, PRESETS.coupe.params)

const round = (v: number, d = 4) => Math.round(v * 10 ** d) / 10 ** d
const roundDeep = (o: unknown): unknown =>
  typeof o === 'number' ? round(o) : Array.isArray(o) ? o.map(roundDeep) : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, roundDeep(v)])) : o

const checksFor = (units: Units, lines: Lines) => coupeChecks(buildCoupe(paramsFromUnits(units), lines), BOX_MAX_M)

function Stepper({ k, label, units, lines, onChange }: { k: keyof Params; label: string; units: Units; lines: Lines; onChange: (v: number) => void }) {
  const { min, max, step } = COUPE_RANGE[k]
  const value = units[k]
  const go = (v: number) => onChange(round(Math.min(max, Math.max(min, v)), 2))
  // Which steps break a rule. Rules this slider can't fix (broken at every step)
  // are left out, so red always points at the slider to move.
  const band = useMemo(() => {
    const steps = Array.from({ length: Math.round((max - min) / step) + 1 }, (_, i) => checksFor({ ...units, [k]: round(min + i * step, 2) }, lines))
    const fixable = steps[0].map((_, r) => steps.some((s) => s[r].pass))
    return steps.map((s) => s.every((c, r) => c.pass || !fixable[r]))
  }, [k, lines, max, min, step, units])
  const button = 'h-7 w-7 shrink-0 rounded border border-neutral-300 text-base leading-none hover:bg-neutral-100 disabled:opacity-30'
  return (
    <div>
      <div className="flex items-baseline justify-between text-xs">
        <label htmlFor={`s-${k}`} className="font-medium text-neutral-800">
          {label}
        </label>
        <output htmlFor={`s-${k}`} className="font-semibold tabular-nums">
          {formatUnits(value)}
        </output>
      </div>
      <div className="mt-1 flex items-center gap-2">
        <button type="button" className={button} aria-label={`${label}: less`} disabled={value <= min} onClick={() => go(value - step)}>
          −
        </button>
        <div className="min-w-0 flex-1">
          <input id={`s-${k}`} type="range" className="block w-full accent-neutral-900" min={min} max={max} step={step} value={value} onChange={(e) => go(Number(e.target.value))} />
          {/* One mark per step, centered under the thumb's travel */}
          <div className="mt-0.5 flex justify-between px-[7px]" aria-hidden="true">
            {band.map((ok, i) => (
              <span key={i} className={`h-1.5 w-0.5 ${ok ? 'bg-neutral-300' : 'bg-red-500'}`} />
            ))}
          </div>
        </div>
        <button type="button" className={button} aria-label={`${label}: more`} disabled={value >= max} onClick={() => go(value + step)}>
          +
        </button>
      </div>
    </div>
  )
}

function Choice<T extends string>({ label, options, value, onChange }: { label: string; options: readonly T[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="flex items-center justify-between gap-2" role="group" aria-label={label}>
      <span className="text-xs font-medium text-neutral-800">{label}</span>
      <div className="flex rounded bg-neutral-100 p-0.5">
        {options.map((o) => (
          <button key={o} type="button" aria-pressed={o === value} onClick={() => onChange(o)} className={`rounded px-2 py-1 text-xs capitalize ${o === value ? 'bg-neutral-900 text-white' : 'text-neutral-600 hover:text-neutral-900'}`}>
            {o}
          </button>
        ))}
      </div>
    </div>
  )
}

const heading = 'text-xs font-semibold text-neutral-900'

export function Lab2DPage() {
  const [units, setUnits] = useState<Units>(COUPE_UNITS)
  const [lines, setLines] = useState<Lines>(DEFAULT_LINES)
  const [show, setShow] = useState<Layers>({ base: true, measures: true, hardpoints: true, grid: true })
  const [swept, setSwept] = useState<{ lines: Lines; r: ReturnType<typeof sweep> } | null>(null)
  const [copied, setCopied] = useState(false)

  const g = useMemo(() => buildCoupe(paramsFromUnits(units), lines), [units, lines])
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
          wheels: units,
          lines,
          preset: { id: 'coupe', hardpoints: toCoreHardpoints(h), width: h.width },
          labLimitsM: Object.fromEntries(Object.entries(LAB_LIMITS_UNITS.coupe).map(([k, [a, b]]) => [k, [unitsToM(a), unitsToM(b)]])),
        }),
        null,
        2,
      ),
    [h, lines, units],
  )
  const sw = swept?.lines === lines ? swept.r : null
  const sizes: [string, number][] = [
    ['Length', h.length],
    ['Height', h.height],
    ['Width', h.width],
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

        <section className="space-y-3">
          <h2 className={heading}>
            Proportions <span className="font-normal text-neutral-500">in wheels, red steps break a rule</span>
          </h2>
          {SLIDERS.map((s) => (
            <Stepper key={s.key} k={s.key} label={s.label} units={units} lines={lines} onChange={(v) => setUnits((u) => ({ ...u, [s.key]: v }))} />
          ))}
        </section>

        <section className="space-y-2">
          <h2 className={heading}>Lines</h2>
          {LINE_PARTS.map(({ key, label }) => (
            <Choice key={key} label={label} options={LINE_STYLES} value={lines[key]} onChange={(v) => setLines((l) => ({ ...l, [key]: v }))} />
          ))}
          <Choice label="Corners" options={CORNERS} value={lines.corners} onChange={(v) => setLines((l) => ({ ...l, corners: v }))} />
        </section>

        <section className="space-y-1.5 text-xs">
          <h2 className={heading}>Show</h2>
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
          }}
          className="rounded border border-neutral-300 px-2 py-1.5 text-xs hover:bg-neutral-50"
        >
          Back to the default car
        </button>
      </aside>

      <section className="min-h-0 overflow-y-auto bg-white">
        <CoupeDrawing g={g} base={BASE} marks={marks} show={show} />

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
