// TEMPORARY copy of core PR #6 (ArchetypePreset + derived helpers).
// Replace with imports from '../../core' once #6 merges, then delete this file.
import type { ArchetypeId, Hardpoints } from '../../core'

/** An archetype's base: side-view hardpoints plus body width (real meters). */
export interface ArchetypePreset {
  id: ArchetypeId
  hardpoints: Hardpoints
  width: number
}

export const rearAxleX = (h: Hardpoints) => h.frontAxleX + h.wheelbase
export const bodyLength = (h: Hardpoints) => h.rearBumper.x - h.frontBumper.x
export const bodyHeight = (h: Hardpoints) => Math.max(h.roofStart.y, h.roofEnd.y)
