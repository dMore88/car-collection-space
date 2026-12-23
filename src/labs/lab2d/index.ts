// Public API of the 2D Shape Lab. The 3D Lab reads archetype presets from here:
//   import { PRESETS, hardpoints } from '../lab2d'
//   hardpoints('coupe')            → Hardpoints in real meters at the preset
//   hardpoints('coupe', params)    → same line, other proportions
export {
  ARCHETYPE_IDS,
  ARCHETYPES,
  EXPLORE_UNITS,
  LAB_LIMITS_UNITS,
  PRESETS,
  geometry,
  hardpoints,
  holdBand,
  labRanges,
  lineHolds,
  runChecks,
  sweep,
  type Preset,
  type Range,
} from './archetypes'
export { build, uniqueness, type ArchetypeId, type Check, type Geometry, type Hardpoints, type Params, type Shape } from './model'
