import { useDeferredValue, useMemo, useState } from 'react'
import {
  ARCHETYPE_IDS,
  ARCHETYPES,
  EXPLORE_UNITS,
  LAB_LIMITS_UNITS,
  PRESETS,
  build,
  geometry,
  holdBand,
  labRanges,
  runChecks,
  sweep,
  toCoreHardpoints,
  uniqueness,
  type ArchetypeId,
  type Params,
} from './index'
import { BOX_CM, SCALE, UNIT_M, WHEEL_PRESETS_M, mToScaleCm, mToUnits, unitsToM } from '../../core'
import { ProfileView, type RefMode } from './ProfileView'

// 2D Shape Lab: each archetype's signature line on the wheel grid, with free
// sliders, live checks, a full sweep, and the preset export for the 3D Lab.

const SLIDERS: { key: keyof Params; label: string }[] = [
  { key: 'wheelbase', label: 'Wheelbase' },
  { key: 'frontOverhang', label: 'Front overhang' },
  { key: 'rearOverhang', label: 'Rear overhang' },
  { key: 'rideHeight', label: 'Ride height' },
  { key: 'bodyHeight', label: 'Body height (sill → beltline)' },
  { key: 'cabinHeight', label: 'Cabin height (beltline → roof)' },
  { key: 'width', label: 'Width' },
  { key: 'wheelDiameter', label: 'Wheel (whole, rim + tire)' },
]

// Rim presets from core, plus a large off-road wheel to test (named by whole-wheel size).
const WHEEL_BUTTONS: [string, number][] = [
  ...Object.entries(WHEEL_PRESETS_M).map(([inch, m]): [string, number] => [`${inch}"`, m]),
  ['33" off-road', 0.84],
]

const fmt = (m: number) => `${mToUnits(m).toFixed(2)} u · ${m.toFixed(2)} m · ${mToScaleCm(m).toFixed(2)} cm`
const round = (n: number, d = 4) => Math.round(n * 10 ** d) / 10 ** d
const roundDeep = (o: unknown): unknown =>
  typeof o === 'number' ? round(o) : Array.isArray(o) ? o.map(roundDeep) : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, roundDeep(v)])) : o

function Slider({ id, k, label, params, onChange }: { id: ArchetypeId; k: keyof Params; label: string; params: Params; onChange: (v: number) => void }) {
  const [lo, hi] = EXPLORE_UNITS[k].map(unitsToM)
  const [limLo, limHi] = LAB_LIMITS_UNITS[id][k].map(unitsToM)
  const band = useMemo(() => (k === 'width' ? null : holdBand(id, params, k, lo, hi)), [id, params, k, lo, hi])
  const pos = (m: number) => `${((m - lo) / (hi - lo)) * 100}%`
  return (
    <label className="block">
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="font-medium text-neutral-800">{label}</span>
        <span className="tabular-nums text-neutral-500">{fmt(params[k])}</span>
      </div>
      <input type="range" className="w-full accent-neutral-900" min={lo} max={hi} step={(hi - lo) / 400} value={params[k]} onChange={(e) => onChange(Number(e.target.value))} />
      <div className="relative h-1.5 overflow-hidden rounded-sm" title="Green: the signature line holds here (other sliders as they are). Brackets: lab limits.">
        <div className="flex h-full">
          {band ? band.map((ok, i) => <div key={i} className={`h-full flex-1 ${ok ? 'bg-emerald-400' : 'bg-rose-400'}`} />) : <div className="h-full flex-1 bg-neutral-200" />}
        </div>
        <div className="absolute inset-y-0 border-x-2 border-neutral-900" style={{ left: pos(limLo), width: `calc(${pos(limHi)} - ${pos(limLo)})` }} />
      </div>
    </label>
  )
}

const KIND_LABEL = { signature: 'Signature line', wheel: 'Wheel vs body (limits)', fit: 'Box (limits)' } as const

export function Lab2DPage() {
  const [id, setId] = useState<ArchetypeId>('coupe')
  const [all, setAll] = useState<Record<ArchetypeId, Params>>(() => ({
    coupe: { ...PRESETS.coupe.params },
    muscle: { ...PRESETS.muscle.params },
    suv: { ...PRESETS.suv.params },
  }))
  const [showGrid, setShowGrid] = useState(true)
  const [showHardpoints, setShowHardpoints] = useState(true)
  const [showAverage, setShowAverage] = useState(false)
  const [refMode, setRefMode] = useState<RefMode>('off')
  const [sweepResult, setSweepResult] = useState<{ id: ArchetypeId; r: ReturnType<typeof sweep> } | null>(null)
  const [copied, setCopied] = useState(false)

  const params = all[id]
  const deferred = useDeferredValue(params)
  const def = ARCHETYPES[id]
  const g = useMemo(() => geometry(id, params), [id, params])
  const avg = useMemo(() => (showAverage ? build(def, PRESETS[id].average.shape, params) : null), [showAverage, def, id, params])
  const checks = useMemo(() => runChecks(id, g), [id, g])
  const unique = useMemo(() => uniqueness(def, PRESETS[id].shape, PRESETS[id].params), [def, id])

  const set = (k: keyof Params, v: number) => setAll((a) => ({ ...a, [id]: { ...a[id], [k]: v } }))
  const reset = () => setAll((a) => ({ ...a, [id]: { ...PRESETS[id].params } }))

  const exportJson = useMemo(
    () =>
      JSON.stringify(
        roundDeep({
          archetype: id,
          signature: def.signature,
          units: { meters: true, wheelUnitM: UNIT_M, scale: `1:${SCALE}` },
          params: g.params,
          preset: { id, hardpoints: toCoreHardpoints(g.hardpoints), width: g.params.width },
          labLimitsM: Object.fromEntries(Object.entries(LAB_LIMITS_UNITS[id]).map(([k, [a, b]]) => [k, [unitsToM(a), unitsToM(b)]])),
        }),
        null,
        2,
      ),
    [id, def, g],
  )

  const runSweep = () => setSweepResult({ id, r: sweep(id, PRESETS[id].params, labRanges(id, unitsToM)) })
  const sw = sweepResult?.id === id ? sweepResult.r : null

  const h = g.hardpoints
  const dims: [string, number][] = [
    ['Length', h.length],
    ['Height', h.height],
    ['Wheelbase', h.wheelbase],
    ['Width', h.width],
  ]

  return (
    <div className="grid h-full min-h-0 grid-cols-[320px_1fr] text-sm">
      {/* Controls */}
      <aside className="flex min-h-0 flex-col gap-4 overflow-y-auto border-r border-neutral-200 bg-white p-4">
        <div className="flex gap-1">
          {ARCHETYPE_IDS.map((a) => (
            <button key={a} type="button" onClick={() => setId(a)} className={`flex-1 rounded px-2 py-1.5 font-medium ${a === id ? 'bg-neutral-900 text-white' : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'}`}>
              {ARCHETYPES[a].name}
            </button>
          ))}
        </div>
        <p className="text-xs text-neutral-600">
          <span className="font-semibold text-neutral-900">Signature:</span> {def.signature}
        </p>

        <div className="space-y-3">
          {SLIDERS.map((s) => (
            <Slider key={s.key} id={id} k={s.key} label={s.label} params={deferred} onChange={(v) => set(s.key, v)} />
          ))}
        </div>
        <div className="flex flex-wrap gap-1">
          {WHEEL_BUTTONS.map(([name, m]) => (
            <button key={name} type="button" onClick={() => set('wheelDiameter', m)} className="rounded bg-neutral-100 px-2 py-1 text-xs hover:bg-neutral-200">
              {name}
            </button>
          ))}
        </div>
        <p className="text-[11px] leading-snug text-neutral-500">
          u = wheel unit (whole 15" wheel, {UNIT_M} m). Bars: green = line holds, red = breaks, with the other sliders as set. Brackets = lab limits.
        </p>
        <button type="button" onClick={reset} className="rounded border border-neutral-300 px-2 py-1.5 text-xs hover:bg-neutral-50">
          Reset to {def.name} preset
        </button>

        <div className="space-y-1.5 border-t border-neutral-200 pt-3 text-xs">
          {(
            [
              ['Wheel grid', showGrid, setShowGrid],
              ['Hardpoints', showHardpoints, setShowHardpoints],
              ['Raw average (before stylizing)', showAverage, setShowAverage],
            ] as const
          ).map(([label, v, fn]) => (
            <label key={label} className="flex items-center gap-2">
              <input type="checkbox" checked={v} onChange={(e) => fn(e.target.checked)} /> {label}
            </label>
          ))}
          <label className="flex items-center gap-2">
            References
            <select value={refMode} onChange={(e) => setRefMode(e.target.value as RefMode)} className="rounded border border-neutral-300 px-1 py-0.5">
              <option value="off">off</option>
              <option value="raw">real size</option>
              <option value="normalized">on this line's proportions</option>
            </select>
          </label>
        </div>
      </aside>

      {/* Canvas + panels */}
      <section className="flex min-h-0 flex-col overflow-y-auto">
        <div className="min-h-[320px] flex-1 bg-neutral-50 p-2">
          <ProfileView id={id} g={g} showGrid={showGrid} showHardpoints={showHardpoints} showAverage={avg} refMode={refMode} />
        </div>

        <div className="grid grid-cols-1 gap-4 border-t border-neutral-200 bg-white p-4 xl:grid-cols-4">
          <div>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-neutral-500">Size</h3>
            <table className="w-full text-xs tabular-nums">
              <tbody>
                {dims.map(([label, m]) => (
                  <tr key={label} className="border-b border-neutral-100">
                    <td className="py-1 text-neutral-600">{label}</td>
                    <td className="py-1 text-right">{fmt(m)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2 text-xs text-neutral-500">
              At 1:{SCALE}: {mToScaleCm(h.length).toFixed(1)} × {mToScaleCm(h.width).toFixed(1)} cm, box {BOX_CM.length} × {BOX_CM.width} cm.
            </p>
          </div>

          <div>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-neutral-500">Checks</h3>
            {(['signature', 'wheel', 'fit'] as const).map((kind) => (
              <div key={kind} className="mb-2">
                <div className="text-[11px] font-medium text-neutral-500">{KIND_LABEL[kind]}</div>
                <ul className="space-y-0.5 text-xs">
                  {checks
                    .filter((c) => c.kind === kind)
                    .map((c) => (
                      <li key={c.label} className="flex justify-between gap-2">
                        <span className={c.pass ? 'text-neutral-700' : 'font-medium text-rose-600'}>
                          {c.pass ? '✓' : '✗'} {c.label}
                        </span>
                        <span className="tabular-nums text-neutral-500">{c.value}</span>
                      </li>
                    ))}
                </ul>
              </div>
            ))}
          </div>

          <div>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-neutral-500">Sweep · lab limits</h3>
            <button type="button" onClick={runSweep} className="rounded bg-neutral-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-neutral-700">
              Test every combination
            </button>
            {sw && (
              <div className="mt-2 space-y-1 text-xs tabular-nums">
                <div className={sw.signatureHolds === sw.total ? 'font-medium text-emerald-700' : 'font-medium text-rose-600'}>
                  Line holds: {sw.signatureHolds} / {sw.total}
                </div>
                <div className="text-neutral-600">Wheel fits body: {sw.wheelFits} / {sw.total}</div>
                <div className="text-neutral-600">Fits the box: {sw.fits} / {sw.total}</div>
                <ul className="mt-1 text-neutral-500">
                  {sw.tally
                    .filter((t) => t.fail)
                    .map((t) => (
                      <li key={t.label}>
                        {t.fail}× {t.label}
                      </li>
                    ))}
                </ul>
              </div>
            )}
            <h3 className="mb-1 mt-4 text-xs font-semibold uppercase tracking-wide text-neutral-500">Not a copy</h3>
            <p className={`text-xs ${unique.pass ? 'text-neutral-700' : 'font-medium text-rose-600'}`}>
              {unique.pass ? '✓' : '✗'} Nearest reference: {unique.nearest.name}, {(unique.nearest.d / unique.spread).toFixed(2)}× the typical gap between real cars (needs ≥ 0.40).
            </p>
          </div>

          <div className="min-w-0">
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-neutral-500">Preset for the 3D Lab</h3>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard.writeText(exportJson).then(() => {
                  setCopied(true)
                  setTimeout(() => setCopied(false), 1200)
                })
              }}
              className="rounded border border-neutral-300 px-3 py-1.5 text-xs hover:bg-neutral-50"
            >
              {copied ? 'Copied' : 'Copy JSON (meters)'}
            </button>
            <pre className="mt-2 max-h-48 overflow-auto rounded bg-neutral-100 p-2 text-[10px] leading-tight">{exportJson}</pre>
          </div>
        </div>
      </section>
    </div>
  )
}
