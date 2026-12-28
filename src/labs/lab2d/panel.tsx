// The pieces of the panel on the left: a part of the car, a control in it, and one slider.

import type { ReactNode } from 'react'
import { round } from './steps'

export const heading = 'text-xs font-semibold text-neutral-900'

/** A part of the car. One is open at a time. */
export function Group({ title, hint, open, onToggle, children }: { title: string; hint: string; open: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <section className="border-t border-neutral-200">
      <h2>
        <button type="button" aria-expanded={open} onClick={onToggle} className="flex w-full items-center gap-2 py-2.5 text-left text-xs hover:bg-neutral-50">
          <span aria-hidden="true" className={`text-neutral-500 transition-transform ${open ? 'rotate-90' : ''}`}>
            ›
          </span>
          <span className="font-semibold text-neutral-900">{title}</span>
          <span className="ml-auto text-neutral-500">{hint}</span>
        </button>
      </h2>
      {open && <div className="pb-3">{children}</div>}
    </section>
  )
}

/** One control in the list; its sliders open right below its name. */
export function AnchorRow({ anchor: { key, name }, open, onToggle, children }: { anchor: { key: string; name: string }; open: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <li>
      <button type="button" id={`anchor-${key}`} aria-expanded={open} onClick={onToggle} className="-mx-2 flex w-[calc(100%+1rem)] items-center gap-2 rounded px-2 py-1 text-left text-xs hover:bg-neutral-50">
        <span className={open ? 'font-semibold' : ''}>{name}</span>
        <span aria-hidden="true" className={`ml-auto text-neutral-500 transition-transform ${open ? 'rotate-90' : ''}`}>
          ›
        </span>
      </button>
      {open && <div className="space-y-2 pb-3 pt-1">{children}</div>}
    </li>
  )
}

export interface StepperProps {
  id: string
  label: string
  /** The control it belongs to, for screen readers. */
  of: string
  range: { min: number; max: number; step: number }
  value: number
  format: (v: number) => string
  /** One for each step of the slider: does the car follow the rules there? */
  band: boolean[]
  onChange: (v: number) => void
  onActive: () => void
  /** The control in use, marked in blue. */
  isActive: boolean
}

export function Stepper({ id, label, of, range: { min, max, step }, value, format, band, onChange, onActive, isActive }: StepperProps) {
  const snap = (v: number) => round(Math.min(max, Math.max(min, v)), 2)
  const button = 'h-7 w-7 shrink-0 rounded border border-neutral-300 text-base leading-none hover:bg-neutral-100 disabled:opacity-30'

  return (
    <div onPointerDownCapture={onActive} onFocusCapture={onActive} className={`-mx-2 rounded px-2 py-1 ${isActive ? 'bg-blue-50' : ''}`}>
      <div className="flex items-baseline justify-between text-xs">
        <label htmlFor={id} className="font-medium text-neutral-800">
          <span className="sr-only">{of}: </span>
          {label}
        </label>
        <output htmlFor={id} className="font-semibold tabular-nums">
          {format(value)}
        </output>
      </div>
      <div className="mt-1 flex items-start gap-2">
        <button type="button" className={button} aria-label={`${of}, ${label}: less`} disabled={value <= min} onClick={() => onChange(snap(value - step))}>
          −
        </button>
        <div className="min-w-0 flex-1">
          <input id={id} type="range" className="block w-full accent-neutral-900" min={min} max={max} step={step} value={value} onChange={(e) => onChange(snap(Number(e.target.value)))} />
          {/* One mark per step, centered under the thumb's travel */}
          <div className="mx-[7px] mt-0.5 flex justify-between" aria-hidden="true">
            {band.map((ok, i) => (
              <span key={i} className={`h-1.5 w-0.5 ${ok ? 'bg-neutral-300' : 'bg-red-500'}`} />
            ))}
          </div>
        </div>
        <button type="button" className={button} aria-label={`${of}, ${label}: more`} disabled={value >= max} onClick={() => onChange(snap(value + step))}>
          +
        </button>
      </div>
    </div>
  )
}
