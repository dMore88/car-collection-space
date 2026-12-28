// Public API of the 2D Shape Lab. The 3D Lab reads archetype presets from here:
//   import { ARCHETYPE_PRESETS, hardpoints } from '../lab2d'
//   ARCHETYPE_PRESETS              → ArchetypePreset[] (core shape, real meters)
//   hardpoints('coupe', params)    → same line, other proportions
//   coupeViews(params, lines)      → the drawn coupe as outlines and profiles, real meters
//   coupeTopView(car)              → the same coupe from above: body, cabin, roof and glass lines
//   bodyForLab3D(drawCoupe(car))   → the body: a closed skin that matches the drawing, its 8 lines × 14 cuts,
//                                    wheels, wheel openings, glass and details
export {
  ARCHETYPE_PRESETS,
  ARCHETYPE_IDS,
  ARCHETYPES,
  LAB_LIMITS_UNITS,
  PRESETS,
  geometry,
  hardpoints,
  labRanges,
  runChecks,
  sweep,
  type Preset,
  type Range,
} from './archetypes'
export { build, toCoreHardpoints, uniqueness, type ArchetypeId, type Check, type Geometry, type Hardpoints, type LabHardpoints, type Params, type Shape } from './model'
export { DEFAULT_LINES, type CoupeParams, type LineKey, type LinePart, type Lines } from './coupe'
export { coupeViews, type CoupeViews, type HalfPoint, type ProfilePoint, type SideShape, type Split } from './views'
export { BODY_KEYS, CAR_LINES, CAR_SIZES, PLAN_KEYS, POINT_KEYS, isCar, type BodyKey, type BodyPoint, type Car, type CarLine, type CarPoint, type CarSize, type PlanKey, type PlanPoint, type PointKey } from './car'
export { checkArchetype } from './checkArchetype'
export { COUPE_UNITS, POINT_RANGE, coupeCar, coupeParams, drawCoupe, paramsFromUnits, type PointControl, type PointEdits } from './coupe'
export { DRAWINGS, type DrawnType } from './drawings'
export { DEFAULT_TOP, coupePlan, coupeTopView, type Top, type TopKey, type TopPoint, type TopView } from './plan'
export { BODY_RANGE, CUTS, ROWS, type BodyControl, type BodyEdits, type Row, type XYZ } from './body'
export { bodyForLab3D, type BodyFor3D } from './surface'
// The car file the workshop's Copy JSON button makes: every point, line and panel, in pixels.
//   readCar(text) → CarFile, or an error that says what is wrong with the text
export { FORMAT, FORMAT_VERSION, carFile, readCar, writeCar, type CarFile } from './map/file'
export { faceMesh, stretches, trace, type CarMap } from './map/map'
