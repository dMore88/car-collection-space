import { create } from 'zustand'
import type { ArchetypeId } from '../core'
import { STEPS, type DressTab, type RenderStyle, type StepId } from './flow'

// UI state for the app route. The car's own parameters (proportions, wheels,
// paint…) will join `draft` once src/core defines units and limits.
type View = 'garage' | 'creator'

type Draft = {
  archetype: ArchetypeId | null
  style: RenderStyle
  name: string
  tagline: string
}

type AppState = {
  view: View
  step: StepId
  dressTab: DressTab
  draft: Draft
  newCar: () => void
  openGarage: () => void
  goTo: (step: StepId) => void
  next: () => void
  back: () => void
  setDressTab: (tab: DressTab) => void
  setDraft: (patch: Partial<Draft>) => void
}

const emptyDraft: Draft = { archetype: null, style: 'Base', name: '', tagline: '' }
const order = STEPS.map((s) => s.id)

export const useApp = create<AppState>((set, get) => ({
  view: 'garage',
  step: 'clay',
  dressTab: 'Wheels',
  draft: emptyDraft,
  newCar: () => set({ view: 'creator', step: 'clay', dressTab: 'Wheels', draft: emptyDraft }),
  openGarage: () => set({ view: 'garage' }),
  goTo: (step) => {
    if (canEnter(step, get().draft)) set({ step })
  },
  next: () => get().goTo(order[Math.min(order.indexOf(get().step) + 1, order.length - 1)]),
  back: () => {
    const i = order.indexOf(get().step)
    if (i === 0) set({ view: 'garage' })
    else set({ step: order[i - 1] })
  },
  setDressTab: (dressTab) => set({ dressTab }),
  setDraft: (patch) => set((s) => ({ draft: { ...s.draft, ...patch } })),
}))

// Every step after Clay needs an archetype.
export function canEnter(step: StepId, draft: Draft) {
  return step === 'clay' || draft.archetype !== null
}
