// The 2D Workshop on the car map: every control moves points of the map, and the four views,
// the rules and the car file read that same map.

import { useEffect, useMemo, useState } from 'react'
import { unitsToM } from '../../../core'
import { formatUnits } from '../format'
import { Inspections } from '../Inspections'
import { AnchorRow, Group, Stepper, heading } from '../panel'
import { bandOf } from '../steps'
import { useInspections } from '../useInspections'
import { mapChecks } from './checks'
import { CONTROLS, WHOLE, PARTS, SLIDERS, isSize, partOf, type Control, type PartId, type Slider } from './controls'
import { CopyCar } from './CopyCar'
import { writeCar } from './file'
import { MapDrawing, type Layers } from './MapDrawing'
import { DEFAULT_SETTINGS, boundsOf, buildCar, valueOf, withValue, type Settings } from './shape'
import { drawnMap } from './views'

const LAYERS: { key: keyof Layers; label: string }[] = [
  { key: 'base', label: 'Default car (blue)' },
  { key: 'lines', label: 'Body lines' },
  { key: 'measures', label: 'Measures' },
  { key: 'hardpoints', label: 'Hardpoints' },
  { key: 'grid', label: 'Wheel grid' },
]
const BASE = drawnMap(buildCar(DEFAULT_SETTINGS), DEFAULT_SETTINGS.sizes)
const signedPx = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)} px`
const round2 = (v: number) => Math.round(v * 100) / 100
/** At most this many places of a slider are tried against the rules. */
const TRIES = 13

/** One slider. It reads out as more: ahead of the center of the car that is against x. */
function SliderOf({ slider, of, settings, toFix, active, onChange, onActive }: { slider: Slider; of: string; settings: Settings; toFix: string[]; active: boolean; onChange: (v: number) => void; onActive: () => void }) {
  const { id, flip } = slider
  const s = flip ? -1 : 1
  const { min, max, step } = useMemo(() => boundsOf(settings, id), [settings, id])
  const range = flip ? { min: 0 - max, max: 0 - min, step } : { min, max, step }
  const value = Math.min(max, Math.max(min, valueOf(settings, id)))
  const count = Math.round((max - min) / step) + 1
  // Red marks help fix what the last inspection found. They wait until the car stays still, because they try many cars.
  const [marks, setMarks] = useState<{ settings: Settings; band: boolean[] } | null>(null)
  const fixes = toFix.join('|')
  useEffect(() => {
    if (!fixes) return
    const timer = setTimeout(() => {
      const labels = fixes.split('|')
      const jump = Math.max(1, Math.ceil((count - 1) / (TRIES - 1)))
      const tried = Array.from({ length: Math.floor((count - 1) / jump) + 1 }, (_, i) => i * jump)
      const results = tried.map((i) => {
        const car = withValue(settings, id, round2(min + i * step))
        return mapChecks(buildCar(car), car.sizes, labels)
      })
      const band = bandOf({ min: 0, max: tried.length - 1, step: 1 }, (i) => results[i])
      const all = Array.from({ length: count }, (_, i) => band[Math.min(band.length - 1, Math.round(i / jump))])
      setMarks({ settings, band: flip ? all.reverse() : all })
    }, 250)
    return () => clearTimeout(timer)
  }, [settings, id, fixes, min, step, count, flip])
  const band = fixes && marks?.band.length === count ? marks.band : Array.from({ length: count }, () => true)
  const format = isSize(id) ? (v: number) => `${formatUnits(v)} wheels` : slider.move === 'bend' || slider.move === 'round' ? String : signedPx
  return <Stepper id={id} label={slider.label} of={of} range={range} value={0 + s * value} format={format} band={band} onChange={(v) => onChange(0 + s * v)} onActive={onActive} isActive={active} />
}

export function MapWorkshop() {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS)
  const [part, setPart] = useState<PartId | null>('wheels')
  const [open, setOpen] = useState<string | null>('wheelbase')
  const [active, setActive] = useState<string | null>('wheelbase')
  const [picked, setPicked] = useState<{ key: string } | null>(null)
  const [show, setShow] = useState<Layers>({ base: true, lines: true, measures: true, hardpoints: true, grid: true })

  const car = useMemo(() => drawnMap(buildCar(settings), settings.sizes), [settings])
  const checks = useMemo(() => mapChecks(car.map, car.sizes), [car])
  const { inspections, marks, toFix, start, clear } = useInspections(car, checks)

  const openControl = (key: string | null, slider?: string) => {
    setOpen(key)
    setActive(key && (slider ?? CONTROLS[key].sliders[0].id))
  }
  // A point clicked on the drawing: open its part and its sliders. The focus stays on the point, so the arrow keys move it.
  const pick = (key: string, slider?: string) => {
    openControl(key, slider)
    setPart(partOf(key))
    setPicked({ key })
  }
  useEffect(() => {
    if (picked) (document.getElementById(`anchor-${picked.key}`) ?? document.getElementById(picked.key))?.parentElement?.scrollIntoView({ block: 'nearest' })
  }, [picked])

  const change = (id: string) => (v: number) => setSettings((s) => withValue(s, id, v))
  const nudge = (id: string, way: 1 | -1) =>
    setSettings((s) => {
      const { min, max, step } = boundsOf(s, id)
      const clamp = (v: number) => Math.min(max, Math.max(min, v))
      return withValue(s, id, round2(clamp(clamp(valueOf(s, id)) + way * step)))
    })
  const startOf = (id: string) => (isSize(id) ? DEFAULT_SETTINGS.sizes[id] : SLIDERS[id].start)
  const reset = (sliders: Slider[]) => setSettings((s) => sliders.reduce((to, { id }) => withValue(to, id, isSize(id) ? Math.min(startOf(id), boundsOf(to, id).max) : startOf(id)), s))
  const resetButton = (label: string, sliders: Slider[]) => (
    <button type="button" disabled={sliders.every(({ id }) => valueOf(settings, id) === startOf(id))} onClick={() => reset(sliders)} className="w-full rounded border border-neutral-300 px-2 py-1.5 text-xs hover:bg-neutral-50 disabled:opacity-40">
      {label}
    </button>
  )
  const slidersOf = ({ name, sliders }: Control, onActive?: () => void) =>
    sliders.map((slider) => <SliderOf key={slider.id} slider={slider} of={name} settings={settings} toFix={toFix} active={active === slider.id} onChange={change(slider.id)} onActive={() => (onActive ? onActive() : setActive(slider.id))} />)

  const { sizes } = settings
  const measures: [string, number][] = [
    ['Length', sizes.frontOverhang + sizes.wheelbase + sizes.rearOverhang],
    ['Height', sizes.rideHeight + sizes.bodyHeight + sizes.cabinHeight],
    ['Body width', sizes.width],
    ['Cabin width', sizes.cabinWidth],
    ['Wheelbase', sizes.wheelbase],
  ]

  return (
    <div className="grid h-full min-h-0 grid-cols-[300px_1fr] text-sm">
      <aside className="flex min-h-0 flex-col gap-4 overflow-y-auto border-r border-neutral-200 bg-white p-4">
        <div className="border-b border-neutral-200">
          {PARTS.map(({ id, title, controls }) => (
            <Group
              key={id}
              title={title}
              hint={`${controls.length} controls`}
              open={part === id}
              onToggle={() => {
                setPart(part === id ? null : id)
                openControl(id === 'wheels' && part !== id ? 'wheelbase' : null)
              }}
            >
              {id === 'wheels' ? (
                <div className="space-y-2">
                  {controls.map((c) => slidersOf({ ...c, name: 'Wheels', sliders: c.sliders.map((s) => ({ ...s, label: c.name })) }, () => openControl(c.key)))}
                  {resetButton('Reset wheels', controls.flatMap((c) => c.sliders))}
                </div>
              ) : (
                <ul>
                  {controls.map((c) => (
                    <AnchorRow key={c.key} anchor={c} open={open === c.key} onToggle={() => openControl(open === c.key ? null : c.key)}>
                      {slidersOf(c)}
                      {resetButton('Reset this control', c.sliders)}
                    </AnchorRow>
                  ))}
                </ul>
              )}
            </Group>
          ))}
        </div>

        <section>
          <h2 className={`${heading} mb-1`}>Whole car</h2>
          {slidersOf({ key: 'car', name: 'Whole car', at: '', sliders: [WHOLE] })}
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
            setSettings(DEFAULT_SETTINGS)
            clear()
          }}
          className="rounded border border-neutral-300 px-2 py-1.5 text-xs hover:bg-neutral-50"
        >
          Back to the default car
        </button>
      </aside>

      <section className="relative min-h-0 bg-white">
        <MapDrawing car={car} base={BASE} marks={marks} show={show} active={open} onPick={pick} onNudge={nudge} />
        <Inspections inspections={inspections} onRun={start} sizes={measures.map(([label, v]) => [label, unitsToM(v)])}>
          <CopyCar text={() => writeCar(settings)} />
        </Inspections>
      </section>
    </div>
  )
}
