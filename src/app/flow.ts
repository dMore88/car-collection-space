import type { ArchetypeId } from '../core'

// The creator flow: five steps, in order. Dress splits into four tabs.
export const STEPS = [
  { id: 'clay', label: 'Clay', hint: 'Pick an archetype' },
  { id: 'shape', label: 'Shape', hint: 'Set the proportions' },
  { id: 'dress', label: 'Dress', hint: 'Wheels, parts, paint, decals' },
  { id: 'style', label: 'Style', hint: 'Choose a render style' },
  { id: 'collect', label: 'Collect', hint: 'Name it and save it' },
] as const

export type StepId = (typeof STEPS)[number]['id']

export const DRESS_TABS = ['Wheels', 'Parts', 'Paint', 'Decals'] as const
export type DressTab = (typeof DRESS_TABS)[number]

export const ARCHETYPES = [
  { id: 'coupe', label: 'Coupe', line: 'Roofline sweeps into the tail in one smooth curve' },
  { id: 'muscle', label: 'Muscle', line: 'Long hood, short trunk, flat roof, kick-up over the rear wheel' },
  { id: 'suv', label: 'SUV', line: 'Upright boxy cabin, high beltline, tall ground clearance' },
] as const satisfies readonly { id: ArchetypeId; label: string; line: string }[]

export const RENDER_STYLES = ['Base', 'Realistic', 'Clay', 'Glass'] as const
export type RenderStyle = (typeof RENDER_STYLES)[number]
