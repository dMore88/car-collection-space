import type { ArchetypeId } from '../../../core'
import { COUPE } from './coupe'
import type { Drawing } from './drawing'
import { MUSCLE } from './muscle'

/** The car types that have their own drawing. SUV has an approved shape and comes later. */
export const DRAWINGS = { coupe: COUPE, muscle: MUSCLE } satisfies Partial<Record<ArchetypeId, Drawing>>
export type DrawnType = keyof typeof DRAWINGS
export const isDrawn = (type: string | null): type is DrawnType => type !== null && Object.hasOwn(DRAWINGS, type)

export function drawingOf(type: ArchetypeId): Drawing {
  if (!isDrawn(type)) throw new Error(`There is no drawing for ${type} yet`)
  return DRAWINGS[type]
}
