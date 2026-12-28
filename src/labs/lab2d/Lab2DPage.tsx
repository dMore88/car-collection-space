import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { BOX_MAX_M, unitsToM } from '../../core'
import { isBody, isLine, isPoint, isSize, isTop, rangeOf, type ControlKey } from './controls'
import type { BodyEdits } from './body'
import type { BodyKey, PlanKey } from './car'
import { CoupeDrawing, type Layers } from './CoupeDrawing'
import {
  DEFAULT_LINES,
  buildCoupe,
  moveAnchor,
  restingPoints,
  stopsOf,
  coupeChecks,
  paramsFromUnits,
  settle,
  sizeRange,
  type CoupeParams,
  type Lines,
  type CoupeCheck,
  type PointEdits,
} from './coupe'
import { formatUnits } from './format'
import { DRAWINGS, isDrawn, type DrawnType } from './drawings'
import { Inspections } from './Inspections'
import { useInspections } from './useInspections'
import { MapWorkshop } from './map/MapWorkshop'
import { AnchorRow, Group, Stepper, heading } from './panel'
import { bandOf, round } from './steps'
import { coupePlan, type Top, type TopKey } from './plan'
import { ANCHOR_PARTS, MOVES, anchorControls, moveLabel, partOf, runsForward, type Anchor, type AnchorKey, type PartId } from './points'

// 2D Shape Lab: one base drawing per archetype. Every control is an anchor on the
// drawing: it sets a size, bends a line or moves a point. An inspection turns the parts with a broken rule red.
// The coupe opens by default and /lab/2d?car=muscle opens the muscle car, until the car type menu is here.

type Units = Record<keyof CoupeParams, number>

const LAYERS: { key: keyof Layers; label: string }[] = [
  { key: 'base', label: 'Default car (blue)' },
  { key: 'lines', label: 'Body lines' },
  { key: 'measures', label: 'Measures' },
  { key: 'hardpoints', label: 'Hardpoints' },
  { key: 'grid', label: 'Wheel grid' },
]
type Edits = PointEdits & BodyEdits

const signedCm = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)} cm`

export function Lab2DPage() {
  const [query] = useSearchParams()
  const asked = query.get('car')
  const type = isDrawn(asked) ? asked : 'coupe'
  // The coupe has its map. The muscle car keeps its first drawing until it gets one.
  return type === 'coupe' ? <MapWorkshop /> : <Workshop key={type} type={type} />
}

function Workshop({ type }: { type: DrawnType }) {
  const drawing = DRAWINGS[type]
  const base = useMemo(() => buildCoupe(paramsFromUnits(drawing.units), DEFAULT_LINES, drawing.top, {}, type), [drawing, type])
  const [units, setUnits] = useState<Units>(drawing.units)
  const [lines, setLines] = useState<Lines>(DEFAULT_LINES)
  const [top, setTop] = useState<Top>(drawing.top)
  const [edits, setEdits] = useState<Edits>({})
  const [part, setPart] = useState<PartId | null>('wheels')
  const [anchor, setAnchor] = useState<AnchorKey | null>('wheelbase')
  const [picked, setPicked] = useState<{ key: AnchorKey } | null>(null)
  const [show, setShow] = useState<Layers>({ base: true, lines: true, measures: true, hardpoints: true, grid: true })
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

  const g = useMemo(() => buildCoupe(paramsFromUnits(units), lines, top, edits, type), [units, lines, top, edits, type])
  const valueOf = (k: ControlKey): number => (isSize(k) ? units[k] : isTop(k) ? top[k] : isPoint(k) ? (edits[k] ?? (k.endsWith(':round') ? lines.corners : 0)) : isBody(k) ? (edits[k] ?? (k.endsWith(':round') ? drawing.round[k.split(':')[0] as BodyKey] : 0)) : lines[k])
  /** The car with one control at another value. */
  const carAt = (k: ControlKey, v: number, l: Lines = lines, e: Edits = edits) =>
    buildCoupe(
      paramsFromUnits(isSize(k) ? (k === 'wheelDiameter' || k === 'width' ? settle({ ...units, [k]: v }) : { ...units, [k]: v }) : units),
      isSize(k) || isTop(k) || isPoint(k) || isBody(k) ? l : { ...l, [k]: v },
      isTop(k) ? { ...top, [k]: v } : top,
      isPoint(k) || isBody(k) ? { ...e, [k]: v } : e,
      type,
    )
  const checks = useMemo(() => coupeChecks(g, BOX_MAX_M), [g])
  const { inspections, marks, toFix, clear } = useInspections(g, checks)
  const fixing = (all: CoupeCheck[]) => all.filter((c) => toFix.includes(c.label))
  // Rounding the side outline never affects a rule, so the checks skip that work.
  const sharp = Object.fromEntries(Object.entries(edits).filter(([k]) => !(isPoint(k as ControlKey) && k.endsWith(':round')))) as Edits
  /** Red marks on a slider help fix what the last inspection found. Before one, there are none. */
  const checksAt = (k: ControlKey) => (v: number) => {
    if (toFix.length === 0 || k === 'corners' || (isPoint(k) && k.endsWith(':round'))) return []
    return fixing(coupeChecks(isBody(k) ? moveAnchor(g, k, v) : carAt(k, v, { ...lines, corners: DEFAULT_LINES.corners }, sharp), BOX_MAX_M))
  }
  const change = (k: ControlKey) => (v: number) => {
    if (isSize(k)) setUnits((u) => settle({ ...u, [k]: v }))
    else if (isTop(k)) setTop((t) => ({ ...t, [k]: v }))
    else if (isPoint(k) || isBody(k)) setEdits((e) => ({ ...e, [k]: v }))
    else setLines((l) => ({ ...l, [k]: v }))
  }

  // How far each slider goes on this car, and where it is. A point that a shorter or
  // narrower car would leave outside waits at the stop, and comes back with the room.
  const rest = useMemo(() => restingPoints(paramsFromUnits(units), lines, drawing), [units, lines, drawing])
  const boundsOf = (k: ControlKey) => (isPoint(k) || isBody(k) ? stopsOf(g, rest, k) : isSize(k) ? sizeRange(units, k) : rangeOf(k))
  const within = (k: ControlKey, v: number) => Math.min(boundsOf(k).max, Math.max(boundsOf(k).min, v))
  const nudge = (k: ControlKey, way: 1 | -1) => change(k)(round(within(k, within(k, valueOf(k)) + way * boundsOf(k).step), 2))
  // The two wheel sliders are always open together, so they reset together.
  const own = part === 'wheels' ? (['wheelbase', 'wheelDiameter'] as ControlKey[]) : anchor ? Object.values(anchorControls(anchor)) : []
  const moved = own.some((k) => (isSize(k) ? units[k] !== drawing.units[k] : isTop(k) ? top[k] !== drawing.top[k] : isLine(k) ? lines[k] !== DEFAULT_LINES[k] : k in edits))
  const resetAnchor = () => {
    setLines((l) => ({ ...l, ...Object.fromEntries(own.filter(isLine).map((k) => [k, DEFAULT_LINES[k]])) }))
    setUnits((u) => own.filter(isSize).reduce((to, k) => settle({ ...to, [k]: Math.min(drawing.units[k], sizeRange(to, k).max) }), u))
    setEdits((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !(own as string[]).includes(k))))
    setTop((t) => ({ ...t, ...Object.fromEntries(own.filter(isTop).map((k) => [k, drawing.top[k]])) }))
  }

  /** Centimeters from where the default sizes put it, for the point that uses this slider. */
  const cmOf = (k: ControlKey, v: number) => {
    if (isSize(k)) return unitsToM(v - drawing.units[k]) * 100
    if (!isTop(k)) return v
    const at = (t: Top) => coupePlan(g.params, t, drawing)[k.slice(0, -1) as PlanKey].z
    return (at({ ...top, [k as TopKey]: v }) - at({ ...top, [k]: drawing.top[k] })) * 100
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
      band: bandOf(s < 0 ? { min: 0 - max, max: 0 - min, step } : { min, max, step }, (v) => checksAt(key)(s * v)),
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

  const h = g.hardpoints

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
            setUnits(drawing.units)
            setLines(DEFAULT_LINES)
            setTop(drawing.top)
            setEdits({})
            clear()
          }}
          className="rounded border border-neutral-300 px-2 py-1.5 text-xs hover:bg-neutral-50"
        >
          Back to the default car
        </button>
      </aside>

      <section className="relative min-h-0 bg-white">
        <CoupeDrawing g={g} base={base} marks={marks} show={show} anchor={anchor} onPick={pick} onNudge={nudge} />
        <Inspections inspections={inspections} sizes={sizes} />
      </section>
    </div>
  )
}
