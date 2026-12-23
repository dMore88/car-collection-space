// Side-view references: 8 real cars per archetype, from different makers and eras.
// Used only to average hardpoints; no single car survives the average, and none
// of these names ever reach the app.
//
// Source quality: length, wheelbase, height are published spec values (rounded).
// Overhangs, beltline, ground clearance and the hardpoint positions are estimated
// from side-view photos, roughly ±5 cm. Good enough to find the archetype's
// proportions; refine per car if a line looks off.
//
// All values in real meters, side view, car facing left:
//   x from the front bumper (0) to the rear bumper (L), y from the ground.

import type { ArchetypeId } from '../../core'

export type { ArchetypeId }

export interface RefCar {
  name: string
  L: number // overall length
  wb: number // wheelbase
  fo: number // front overhang (front bumper → front axle)
  h: number // overall height = roof
  gc: number // body bottom (ground clearance at the sills)
  belt: number // beltline (base of the side windows)
  wheel: number // whole wheel diameter, rim + tire
  nose: number // front bumper point, y
  hood: [number, number] // hood front edge
  cowl: [number, number] // windshield base
  roofS: number // roof start, x (y = h)
  roofE: number // roof end, x (y = h)
  tail: [number, number] // tail top (trunk lid edge / tailgate top)
  rear: number // rear bumper point, y
}

const coupe: RefCar[] = [
  { name: 'Porsche 911 (992)', L: 4.52, wb: 2.45, fo: 0.98, h: 1.3, gc: 0.11, belt: 0.86, wheel: 0.68, nose: 0.45, hood: [0.12, 0.7], cowl: [1.75, 0.92], roofS: 2.1, roofE: 2.7, tail: [4.35, 0.98], rear: 0.55 },
  { name: 'Audi TT (8S)', L: 4.19, wb: 2.51, fo: 0.88, h: 1.35, gc: 0.12, belt: 0.9, wheel: 0.67, nose: 0.42, hood: [0.15, 0.75], cowl: [1.55, 0.95], roofS: 1.95, roofE: 2.55, tail: [4.05, 1.0], rear: 0.55 },
  { name: 'Nissan 370Z', L: 4.25, wb: 2.55, fo: 0.85, h: 1.32, gc: 0.12, belt: 0.92, wheel: 0.67, nose: 0.45, hood: [0.12, 0.72], cowl: [1.75, 0.96], roofS: 2.15, roofE: 2.6, tail: [4.1, 1.0], rear: 0.55 },
  { name: 'Toyota GR86', L: 4.27, wb: 2.575, fo: 0.85, h: 1.31, gc: 0.13, belt: 0.9, wheel: 0.65, nose: 0.45, hood: [0.12, 0.7], cowl: [1.7, 0.94], roofS: 2.1, roofE: 2.65, tail: [4.12, 0.98], rear: 0.55 },
  { name: 'BMW 4 Series Coupe (G22)', L: 4.77, wb: 2.85, fo: 0.85, h: 1.38, gc: 0.13, belt: 0.95, wheel: 0.68, nose: 0.48, hood: [0.15, 0.78], cowl: [1.75, 0.98], roofS: 2.2, roofE: 3.0, tail: [4.6, 1.02], rear: 0.55 },
  { name: 'Mercedes-AMG GT (C190)', L: 4.55, wb: 2.63, fo: 0.95, h: 1.29, gc: 0.11, belt: 0.88, wheel: 0.7, nose: 0.42, hood: [0.12, 0.72], cowl: [2.05, 0.92], roofS: 2.35, roofE: 2.85, tail: [4.4, 0.98], rear: 0.52 },
  { name: 'Jaguar F-Type Coupe', L: 4.47, wb: 2.62, fo: 0.88, h: 1.31, gc: 0.12, belt: 0.9, wheel: 0.7, nose: 0.45, hood: [0.12, 0.72], cowl: [1.95, 0.94], roofS: 2.25, roofE: 2.75, tail: [4.32, 0.98], rear: 0.55 },
  { name: 'Lexus RC', L: 4.7, wb: 2.73, fo: 0.95, h: 1.395, gc: 0.13, belt: 0.96, wheel: 0.68, nose: 0.48, hood: [0.15, 0.78], cowl: [1.8, 1.0], roofS: 2.25, roofE: 2.95, tail: [4.55, 1.03], rear: 0.56 },
]

const muscle: RefCar[] = [
  { name: 'Ford Mustang (S650)', L: 4.81, wb: 2.72, fo: 0.88, h: 1.4, gc: 0.13, belt: 0.98, wheel: 0.7, nose: 0.55, hood: [0.1, 0.85], cowl: [2.05, 1.02], roofS: 2.45, roofE: 3.1, tail: [4.65, 1.05], rear: 0.6 },
  { name: 'Chevrolet Camaro (6th gen)', L: 4.78, wb: 2.81, fo: 0.85, h: 1.35, gc: 0.12, belt: 1.0, wheel: 0.7, nose: 0.55, hood: [0.1, 0.82], cowl: [2.0, 1.02], roofS: 2.45, roofE: 3.1, tail: [4.65, 1.05], rear: 0.62 },
  { name: 'Dodge Challenger (LC)', L: 5.02, wb: 2.95, fo: 0.95, h: 1.45, gc: 0.13, belt: 1.0, wheel: 0.72, nose: 0.6, hood: [0.05, 0.92], cowl: [2.1, 1.05], roofS: 2.55, roofE: 3.35, tail: [4.85, 1.05], rear: 0.62 },
  { name: 'Ford Mustang Fastback (1969)', L: 4.76, wb: 2.74, fo: 0.9, h: 1.3, gc: 0.14, belt: 0.92, wheel: 0.66, nose: 0.55, hood: [0.05, 0.85], cowl: [2.1, 0.95], roofS: 2.45, roofE: 2.95, tail: [4.6, 0.98], rear: 0.55 },
  { name: 'Chevrolet Chevelle SS (1970)', L: 5.0, wb: 2.84, fo: 0.95, h: 1.35, gc: 0.14, belt: 0.93, wheel: 0.68, nose: 0.6, hood: [0.05, 0.88], cowl: [2.15, 0.97], roofS: 2.6, roofE: 3.4, tail: [4.85, 0.95], rear: 0.55 },
  { name: 'Plymouth Barracuda (1970)', L: 4.74, wb: 2.74, fo: 0.9, h: 1.29, gc: 0.13, belt: 0.9, wheel: 0.66, nose: 0.55, hood: [0.05, 0.85], cowl: [2.1, 0.93], roofS: 2.5, roofE: 3.25, tail: [4.6, 0.93], rear: 0.55 },
  { name: 'Dodge Charger (1968)', L: 5.28, wb: 2.97, fo: 1.0, h: 1.35, gc: 0.13, belt: 0.92, wheel: 0.68, nose: 0.6, hood: [0.05, 0.88], cowl: [2.25, 0.96], roofS: 2.7, roofE: 3.4, tail: [5.1, 0.95], rear: 0.55 },
  { name: 'Pontiac GTO (1969)', L: 5.1, wb: 2.84, fo: 1.0, h: 1.33, gc: 0.14, belt: 0.92, wheel: 0.68, nose: 0.6, hood: [0.08, 0.88], cowl: [2.2, 0.96], roofS: 2.65, roofE: 3.45, tail: [4.95, 0.95], rear: 0.55 },
]

const suv: RefCar[] = [
  { name: 'Land Rover Defender 110 (L663)', L: 4.76, wb: 3.02, fo: 0.8, h: 1.97, gc: 0.29, belt: 1.3, wheel: 0.8, nose: 0.75, hood: [0.08, 1.12], cowl: [1.3, 1.25], roofS: 1.75, roofE: 4.45, tail: [4.72, 1.8], rear: 0.8 },
  { name: 'Jeep Wrangler Unlimited (JL)', L: 4.88, wb: 3.01, fo: 0.75, h: 1.85, gc: 0.25, belt: 1.25, wheel: 0.82, nose: 0.7, hood: [0.15, 1.15], cowl: [1.55, 1.22], roofS: 1.85, roofE: 4.7, tail: [4.8, 1.75], rear: 0.7 },
  { name: 'Toyota Land Cruiser 250', L: 4.92, wb: 2.85, fo: 0.9, h: 1.93, gc: 0.22, belt: 1.25, wheel: 0.78, nose: 0.75, hood: [0.08, 1.12], cowl: [1.55, 1.22], roofS: 2.0, roofE: 4.7, tail: [4.85, 1.82], rear: 0.75 },
  { name: 'Mercedes G-Class (W463)', L: 4.61, wb: 2.89, fo: 0.75, h: 1.97, gc: 0.24, belt: 1.25, wheel: 0.78, nose: 0.7, hood: [0.1, 1.12], cowl: [1.4, 1.2], roofS: 1.75, roofE: 4.5, tail: [4.58, 1.88], rear: 0.7 },
  { name: 'Ford Bronco 4-door', L: 4.81, wb: 2.95, fo: 0.8, h: 1.85, gc: 0.25, belt: 1.22, wheel: 0.82, nose: 0.7, hood: [0.1, 1.12], cowl: [1.5, 1.2], roofS: 1.85, roofE: 4.65, tail: [4.75, 1.75], rear: 0.7 },
  { name: 'Suzuki Jimny (JB74)', L: 3.48, wb: 2.25, fo: 0.55, h: 1.72, gc: 0.21, belt: 1.1, wheel: 0.7, nose: 0.6, hood: [0.08, 1.0], cowl: [0.95, 1.08], roofS: 1.3, roofE: 3.42, tail: [3.45, 1.65], rear: 0.6 },
  { name: 'Toyota 4Runner (N280)', L: 4.83, wb: 2.79, fo: 0.9, h: 1.82, gc: 0.23, belt: 1.2, wheel: 0.78, nose: 0.7, hood: [0.1, 1.08], cowl: [1.55, 1.15], roofS: 2.05, roofE: 4.6, tail: [4.78, 1.7], rear: 0.7 },
  { name: 'Volvo XC90 (2nd gen)', L: 4.95, wb: 2.98, fo: 0.9, h: 1.78, gc: 0.24, belt: 1.15, wheel: 0.76, nose: 0.65, hood: [0.1, 1.0], cowl: [1.5, 1.1], roofS: 2.1, roofE: 4.65, tail: [4.85, 1.6], rear: 0.7 },
]

export const REFERENCES: Record<ArchetypeId, RefCar[]> = { coupe, muscle, suv }
