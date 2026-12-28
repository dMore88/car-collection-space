// The car file: one JSON with the whole car. The 2D Workshop writes it and the 3D Workshop reads it,
// so there is nothing left to guess: every point, line and panel is in it, in pixels.
// It also keeps the controls, to open the same car in the editor again.

import { SLIDERS, isSize } from './controls'
import { BOX, WHEEL_PX, type CarMap, type XYZ } from './map'
import { DEFAULT_SETTINGS, buildCar, type Settings } from './shape'

export const FORMAT = 'car-map'
export const FORMAT_VERSION = 1

export interface CarFile extends CarMap {
  format: typeof FORMAT
  formatVersion: number
  units: 'px'
  box: typeof BOX
  /** One wheel unit, px. */
  wheelUnit: number
  controls: Settings
}

/** A hundredth of a pixel is finer than anything the eye or the 3D needs. */
const short = (v: number) => Math.round(v * 100) / 100 + 0

export function carFile(settings: Settings): CarFile {
  const car = buildCar(settings)
  const file = { format: FORMAT, formatVersion: FORMAT_VERSION, units: 'px', box: BOX, wheelUnit: WHEEL_PX, controls: settings, ...car }
  return JSON.parse(JSON.stringify(file, (_, v) => (typeof v === 'number' ? short(v) : v)))
}

/** The file as text: one line for each point, line and panel, so a person can read it too. */
export function writeCar(settings: Settings): string {
  const rows = (o: object) => `{\n${Object.entries(o).map(([k, v]) => `    ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n')}\n  }`
  const nested = ['points', 'lines', 'panels', 'openings', 'controls']
  return `{\n${Object.entries(carFile(settings)).map(([k, v]) => `  ${JSON.stringify(k)}: ${nested.includes(k) ? rows(v) : JSON.stringify(v)}`).join(',\n')}\n}\n`
}

const isPoint = (p: unknown): p is XYZ => Array.isArray(p) && p.length === 3 && p.every((v) => Number.isFinite(v))
const isObject = (o: unknown): o is Record<string, unknown> => typeof o === 'object' && o !== null && !Array.isArray(o)

/** Opens a car file. It says what is wrong instead of opening half a car. */
export function readCar(text: string): CarFile {
  const fail = (why: string): never => {
    throw new Error(`Not a car file: ${why}`)
  }
  let file: unknown
  try {
    file = JSON.parse(text)
  } catch {
    return fail('the text is not complete JSON')
  }
  if (!isObject(file) || file.format !== FORMAT) return fail(`"format" has to be "${FORMAT}"`)
  if (file.formatVersion !== FORMAT_VERSION) return fail(`version ${file.formatVersion} is not known, only ${FORMAT_VERSION}`)
  if (file.units !== 'px') return fail('"units" has to be "px"')
  for (const k of ['points', 'lines', 'panels', 'openings', 'wheels', 'arches', 'mirror', 'places', 'controls']) if (!isObject(file[k])) return fail(`"${k}" is missing`)
  const car = file as unknown as CarFile
  for (const [k, p] of Object.entries(car.points)) if (!isPoint(p)) return fail(`point "${k}" needs three numbers`)
  for (const [k, l] of Object.entries(car.lines)) for (const p of l.points ?? fail(`line "${k}" has no points`)) if (!car.points[p]) return fail(`line "${k}" uses the unknown point "${p}"`)
  for (const [k, l] of Object.entries(car.panels)) for (const p of (l.faces ?? fail(`panel "${k}" has no faces`)).flat(2)) if (!car.points[p]) return fail(`panel "${k}" uses the unknown point "${p}"`)
  for (const [k, o] of Object.entries(car.openings)) if (!o.points?.every(isPoint)) return fail(`"${k}" needs three numbers for each point`)
  const { sizes, moves } = car.controls
  if (!isObject(sizes) || Object.keys(DEFAULT_SETTINGS.sizes).some((k) => !Number.isFinite((sizes as Record<string, unknown>)[k]))) return fail('a size is missing in "controls"')
  if (!isObject(moves)) return fail('"controls" has no "moves"')
  for (const [k, v] of Object.entries(moves)) if (!(k in SLIDERS) || isSize(k) || !Number.isFinite(v)) return fail(`the control "${k}" is not known`)
  return car
}
