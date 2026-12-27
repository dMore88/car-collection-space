import { useState } from 'react'
import { buildLimits, carFitsBox, overallSize, warnings } from './limits'
import { BOX_MAX_M, mToScaleCm, mToUnits, UNIT_M, WHEEL_PRESETS_M } from '../../core'
import type { ParamKey } from './params'
import { PARAM_DEFS, PARAM_KEYS, RENDER_STYLES, useLab, VIEWS } from './params'
import { STYLE_LABELS } from './materials'
import { defaultSculpt, defaultShape } from './sculptDefault'
import { baseCoupe, PANEL_COLOR, PANEL_NAME, PANELS, SIZE } from './base'

// Lab rims: the 3 presets plus 15" (= UNIT_M) for reference.
const RIMS = { ...WHEEL_PRESETS_M, 15: UNIT_M }
const m2 = (v: number) => v.toFixed(2)
const cm1 = (v: number) => mToScaleCm(v).toFixed(1)

export function Panel() {
  const { model, params, limits, style, paint, showBox, set, captureLimit, setStyle, setPaint, toggleBox, reset } = useLab()
  const [json, setJson] = useState<string | null>(null)
  const size = overallSize(params)
  const fits = carFitsBox(params)
  const warns = warnings(params)

  const exportLimits = () => {
    const text = JSON.stringify(buildLimits(limits), null, 2)
    setJson(text)
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'limits.json'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <aside className="flex w-80 shrink-0 flex-col gap-4 overflow-y-auto border-l border-neutral-200 bg-white p-4 text-sm">
      <ModelBar />
      {model === 'base' ? (
        <BaseInfo />
      ) : model !== 'standin' ? (
        <DrawnInfo />
      ) : (
        <>
      <section>
        <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-neutral-500">Render style</h2>
        <div className="grid grid-cols-4 gap-1">
          {RENDER_STYLES.map((s) => (
            <button
              key={s}
              onClick={() => setStyle(s)}
              className={`rounded px-1 py-1 text-xs ${s === style ? 'bg-neutral-900 text-white' : 'bg-neutral-100 hover:bg-neutral-200'}`}
            >
              {STYLE_LABELS[s]}
            </button>
          ))}
        </div>
        <label className="mt-2 flex items-center gap-2 text-xs text-neutral-600">
          Paint
          <input type="color" value={paint} onChange={(e) => setPaint(e.target.value)} className="h-6 w-10" />
        </label>
      </section>

      <section className="rounded bg-neutral-50 p-2 text-xs">
        <h2 className="mb-1 font-semibold uppercase tracking-wide text-neutral-500">Size</h2>
        <table className="w-full tabular-nums">
          <thead className="text-neutral-400">
            <tr>
              <th className="text-left font-normal" />
              <th className="text-right font-normal">real m</th>
              <th className="text-right font-normal">units</th>
              <th className="text-right font-normal">1:64 cm</th>
            </tr>
          </thead>
          <tbody>
            {(
              [
                ['Length', size.length, fits.length ? null : BOX_MAX_M.length],
                ['Width', size.width, fits.width ? null : BOX_MAX_M.width],
                ['Height', size.height, null],
              ] as const
            ).map(([label, v, over]) => (
              <tr key={label} className={over ? 'text-red-600' : ''}>
                <td>{label}</td>
                <td className="text-right">{m2(v)}</td>
                <td className="text-right">{mToUnits(v).toFixed(1)}</td>
                <td className="text-right">{cm1(v)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className={`mt-1 ${fits.length && fits.width ? 'text-green-700' : 'text-red-600'}`}>
          {fits.length && fits.width ? 'Fits the 8 × 5 cm box' : 'Outside the 8 × 5 cm box'}
        </p>
        <label className="mt-1 flex items-center gap-1 text-neutral-500">
          <input type="checkbox" checked={showBox} onChange={toggleBox} /> Show box on ground
        </label>
        {warns.length > 0 && (
          <ul className="mt-1 list-disc pl-4 text-amber-700">
            {warns.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-neutral-500">Rim preset</h2>
        <div className="grid grid-cols-4 gap-1">
          {Object.entries(RIMS).map(([rim, d]) => (
            <button
              key={rim}
              onClick={() => set('wheelDiameter', d)}
              className={`rounded px-1 py-1 text-xs ${Math.abs(params.wheelDiameter - d) < 1e-6 ? 'bg-neutral-900 text-white' : 'bg-neutral-100 hover:bg-neutral-200'}`}
            >
              {rim}"
            </button>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Proportions (free)</h2>
        {PARAM_KEYS.map((k) => (
          <Slider key={k} k={k} value={params[k]} range={limits[k]} onChange={(v) => set(k, v)} onCapture={(e) => captureLimit(k, e)} />
        ))}
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Limits</h2>
        <p className="text-xs text-neutral-500">
          Set min / max / default from the current slider value. Export clamps the worst case to the box.
        </p>
        <div className="flex gap-2">
          <button onClick={exportLimits} className="flex-1 rounded bg-neutral-900 px-2 py-1.5 text-white hover:bg-neutral-700">
            Export limits.json
          </button>
          <button onClick={reset} className="rounded bg-neutral-100 px-2 py-1.5 hover:bg-neutral-200">
            Reset
          </button>
        </div>
        {json && <pre className="max-h-64 overflow-auto rounded bg-neutral-50 p-2 text-[10px] leading-tight">{json}</pre>}
      </section>
        </>
      )}
    </aside>
  )
}

function Slider({
  k,
  value,
  range,
  onChange,
  onCapture,
}: {
  k: ParamKey
  value: number
  range: { min: number; max: number; default: number }
  onChange: (v: number) => void
  onCapture: (edge: 'min' | 'max' | 'default') => void
}) {
  const def = PARAM_DEFS[k]
  const [lo, hi] = def.lab
  const pct = (v: number) => ((v - lo) / (hi - lo)) * 100
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <span>
          {def.label} <span className="text-xs text-neutral-400">{def.hint}</span>
        </span>
        <span className="tabular-nums">
          {m2(value)} m <span className="text-xs text-neutral-400">{mToUnits(value).toFixed(2)} u</span>
        </span>
      </div>
      <div className="relative">
        {/* Captured limit range, behind the slider */}
        <div
          className="pointer-events-none absolute top-1/2 h-1.5 -translate-y-1/2 rounded bg-sky-200"
          style={{ left: `${pct(range.min)}%`, width: `${pct(range.max) - pct(range.min)}%` }}
        />
        <input
          type="range"
          min={lo}
          max={hi}
          step={0.01}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          className="relative w-full"
          aria-label={def.label}
        />
      </div>
      <div className="flex items-center justify-between text-[11px] text-neutral-500">
        <span className="tabular-nums">
          {m2(range.min)}–{m2(range.max)} · def {m2(range.default)}
        </span>
        <span className="flex gap-1">
          {(['min', 'default', 'max'] as const).map((e) => (
            <button key={e} onClick={() => onCapture(e)} className="rounded bg-neutral-100 px-1.5 hover:bg-neutral-200">
              {e === 'default' ? 'def' : e}
            </button>
          ))}
        </span>
      </div>
    </div>
  )
}

const chip = (on: boolean) => `rounded px-1 py-1 text-xs ${on ? 'bg-neutral-900 text-white' : 'bg-neutral-100 hover:bg-neutral-200'}`

function ModelBar() {
  const { model, view, overlay, panels, setModel, setView, toggleOverlay, togglePanels } = useLab()
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Model</h2>
      <div className="grid grid-cols-4 gap-1">
        <button onClick={() => setModel('base')} className={chip(model === 'base')}>
          Base coupe
        </button>
        <button onClick={() => setModel('shape')} className={chip(model === 'shape')}>
          Bare shape
        </button>
        <button onClick={() => setModel('drawn')} className={chip(model === 'drawn')}>
          Drawn coupe
        </button>
        <button onClick={() => setModel('standin')} className={chip(model === 'standin')}>
          Stand-in
        </button>
      </div>
      <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">View</h2>
      <div className="grid grid-cols-3 gap-1">
        {VIEWS.map((v) => (
          <button key={v} onClick={() => setView(v)} className={chip(v === view)}>
            {v[0].toUpperCase() + v.slice(1)}
          </button>
        ))}
      </div>
      {(model === 'shape' || model === 'drawn') && (
        <label className="flex items-center gap-1 text-xs text-neutral-600">
          <input type="checkbox" checked={overlay} onChange={toggleOverlay} /> Show 2D drawing over the car
        </label>
      )}
      {model === 'shape' && (
        <label className="flex items-center gap-1 text-xs text-neutral-600">
          <input type="checkbox" checked={panels} onChange={togglePanels} /> Show panels (orange: hard lines, blue: soft)
        </label>
      )}
    </section>
  )
}

function DrawnInfo() {
  const { showBox, toggleBox, model } = useLab()
  const { sculpt, views } = model === 'shape' ? defaultShape() : defaultSculpt()
  const { length, width, height } = views.hardpoints
  return (
    <section className="rounded bg-neutral-50 p-2 text-xs text-neutral-600">
      {model === 'shape' ? (
        <p>
          The 2D Lab's default coupe as a bare shape: a coarse cage from its 8 lines × 14 cuts, smoothed with the sharp
          lines kept as creases. Plain clay, no glass, lamps or grille yet. Wheels are placeholders.
        </p>
      ) : (
        <p>
          The 2D Lab's default coupe, sculpted from its 8 lines × 14 cuts, in clay. Wheels are placeholders. Glass, lamps and
          grille are flat areas.
        </p>
      )}
      <p className="mt-2 tabular-nums">
        {m2(length)} × {m2(width)} × {m2(height)} m · {cm1(length)} × {cm1(width)} cm at 1:64
      </p>
      <p className="mt-1 tabular-nums text-neutral-500">
        Built in {sculpt.ms.toFixed(0)} ms ({sculpt.msData.toFixed(0)} ms reading the 2D data)
      </p>
      <p className="mt-1 text-neutral-500">Blue: side, front and top drawings. Orange: rear.</p>
      <label className="mt-1 flex items-center gap-1 text-neutral-500">
        <input type="checkbox" checked={showBox} onChange={toggleBox} /> Show box on ground
      </label>
    </section>
  )
}

function BaseInfo() {
  const { blueprint, seeThrough, showBox, toggleBlueprint, toggleSeeThrough, toggleBox } = useLab()
  const car = baseCoupe()
  return (
    <section className="flex flex-col gap-2 rounded bg-neutral-50 p-2 text-xs text-neutral-600">
      <p>
        Step 2 of the 3D-led coupe: a cage placed by hand against the four 2D drawings. One flat color per panel, no light.
        Openings are holes. Black: hard lines. Red: door cuts. Gray: soft lines.
      </p>
      <p className="tabular-nums">
        {m2(SIZE.length)} × {m2(SIZE.width)} × {m2(SIZE.height)} m · {cm1(SIZE.length)} × {cm1(SIZE.width)} cm at 1:64 ·{' '}
        {car.halfPoints} points per half · {car.faces.length} faces
      </p>
      <ul className="grid grid-cols-2 gap-x-2 gap-y-0.5">
        {PANELS.map((p) => (
          <li key={p} className="flex items-center gap-1">
            <span className="inline-block h-3 w-3 rounded-sm border border-neutral-400" style={{ background: PANEL_COLOR[p] }} />
            {PANEL_NAME[p]}
          </li>
        ))}
      </ul>
      <label className="flex items-center gap-1">
        <input type="checkbox" checked={blueprint} onChange={toggleBlueprint} /> Show the 2D drawing behind the car (flat views)
      </label>
      <label className="flex items-center gap-1">
        <input type="checkbox" checked={seeThrough} onChange={toggleSeeThrough} /> See-through panels
      </label>
      <label className="flex items-center gap-1">
        <input type="checkbox" checked={showBox} onChange={toggleBox} /> Show box on ground
      </label>
    </section>
  )
}
