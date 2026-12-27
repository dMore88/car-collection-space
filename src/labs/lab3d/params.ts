import { create } from 'zustand'
import type { LimitParam, LimitRange } from '../../core'
import { UNIT_M } from '../../core'

// Coupe stand-in parameters, all in real meters. Origin between the axles on
// the ground, car facing +X. Rough coupe numbers until the 2D Lab presets land.
export const PARAM_KEYS = [
  'wheelDiameter',
  'wheelbase',
  'frontOverhang',
  'rearOverhang',
  'width',
  'rideHeight',
  'beltHeight',
  'roofHeight',
  'cowl',
  'roofLength',
] as const satisfies readonly LimitParam[]
export type ParamKey = (typeof PARAM_KEYS)[number]
export type Params = Record<ParamKey, number>

type ParamDef = { label: string; hint: string; lab: [number, number]; default: number }

// `lab` is the free slider range: wide on purpose, to find where the look breaks.
export const PARAM_DEFS: Record<ParamKey, ParamDef> = {
  wheelDiameter: { label: 'Wheel size', hint: 'whole wheel Ø', lab: [0.4, 1.1], default: UNIT_M },
  wheelbase: { label: 'Wheelbase', hint: 'axle to axle', lab: [1.2, 4.5], default: 2.6 },
  frontOverhang: { label: 'Front overhang', hint: 'front axle → nose', lab: [0.2, 2.0], default: 0.9 },
  rearOverhang: { label: 'Rear overhang', hint: 'rear axle → tail', lab: [0.2, 2.0], default: 0.95 },
  width: { label: 'Width', hint: 'body', lab: [1.2, 3.4], default: 1.82 },
  rideHeight: { label: 'Ride height', hint: 'ground → sill', lab: [0.02, 0.6], default: 0.13 },
  beltHeight: { label: 'Beltline', hint: 'ground → belt', lab: [0.45, 1.6], default: 0.86 },
  roofHeight: { label: 'Roof height', hint: 'ground → roof', lab: [0.8, 2.4], default: 1.3 },
  cowl: { label: 'Hood length', hint: 'front axle → cowl', lab: [0.0, 2.5], default: 0.95 },
  roofLength: { label: 'Roof length', hint: 'flat roof span', lab: [0.05, 2.0], default: 0.75 },
}

export const defaultParams = (): Params =>
  Object.fromEntries(PARAM_KEYS.map((k) => [k, PARAM_DEFS[k].default])) as Params

const defaultLimits = () =>
  Object.fromEntries(
    PARAM_KEYS.map((k) => [k, { min: PARAM_DEFS[k].lab[0], max: PARAM_DEFS[k].lab[1], default: PARAM_DEFS[k].default }]),
  ) as Record<ParamKey, LimitRange>

export const RENDER_STYLES = ['base', 'realistic', 'clay', 'glass'] as const
export type RenderStyle = (typeof RENDER_STYLES)[number]

export const VIEWS = ['3/4 front', '3/4 rear', 'side', 'front', 'rear', 'top'] as const
export type View = (typeof VIEWS)[number]
export type Model = 'base' | 'shape' | 'drawn' | 'standin'

type LabState = {
  /** The base coupe (hand-placed cage), the bare shape, the drawn coupe of PR #25, or the old stand-in with free sliders. */
  model: Model
  /** Base coupe: the 2D drawing behind the car in the flat views, and see-through panels. */
  blueprint: boolean
  seeThrough: boolean
  toggleBlueprint: () => void
  toggleSeeThrough: () => void
  view: View
  overlay: boolean
  /** Bare shape: draw its cage lines (the panels) on the clay. */
  panels: boolean
  togglePanels: () => void
  setModel: (model: Model) => void
  setView: (view: View) => void
  toggleOverlay: () => void
  params: Params
  limits: Record<ParamKey, LimitRange>
  style: RenderStyle
  paint: string
  showBox: boolean
  set: (key: ParamKey, value: number) => void
  captureLimit: (key: ParamKey, edge: 'min' | 'max' | 'default') => void
  setStyle: (style: RenderStyle) => void
  setPaint: (paint: string) => void
  toggleBox: () => void
  reset: () => void
}

export const useLab = create<LabState>((set) => ({
  model: 'base',
  blueprint: true,
  seeThrough: false,
  toggleBlueprint: () => set((s) => ({ blueprint: !s.blueprint })),
  toggleSeeThrough: () => set((s) => ({ seeThrough: !s.seeThrough })),
  view: '3/4 front',
  overlay: false,
  panels: false,
  togglePanels: () => set((s) => ({ panels: !s.panels })),
  setModel: (model) => set({ model }),
  setView: (view) => set({ view }),
  toggleOverlay: () => set((s) => ({ overlay: !s.overlay })),
  params: defaultParams(),
  limits: defaultLimits(),
  style: 'base',
  paint: '#c8442f',
  showBox: true,
  set: (key, value) => set((s) => ({ params: { ...s.params, [key]: value } })),
  captureLimit: (key, edge) =>
    set((s) => {
      const value = s.params[key]
      const range = { ...s.limits[key], [edge]: value }
      // Keep min ≤ default ≤ max when one edge crosses another.
      if (edge === 'min') range.max = Math.max(range.max, value)
      if (edge === 'max') range.min = Math.min(range.min, value)
      range.default = Math.min(Math.max(range.default, range.min), range.max)
      return { limits: { ...s.limits, [key]: range } }
    }),
  setStyle: (style) => set({ style }),
  setPaint: (paint) => set({ paint }),
  toggleBox: () => set((s) => ({ showBox: !s.showBox })),
  reset: () => set({ params: defaultParams(), limits: defaultLimits() }),
}))
