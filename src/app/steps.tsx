import type { ReactNode } from 'react'
import { ARCHETYPES, DRESS_TABS, RENDER_STYLES, STEPS } from './flow'
import { useApp } from './store'

// Right-panel content per step. Rows marked "soon" are slots for controls
// that need src/core (units, limits.json) or 3D models first.
export function StepPanel() {
  const step = useApp((s) => s.step)
  const meta = STEPS.find((s) => s.id === step)!
  return (
    <div className="flex flex-col gap-4">
      <header>
        <h2 className="text-lg font-semibold">{meta.label}</h2>
        <p className="text-sm text-neutral-500">{meta.hint}</p>
      </header>
      {step === 'clay' && <Clay />}
      {step === 'shape' && <Shape />}
      {step === 'dress' && <Dress />}
      {step === 'style' && <Style />}
      {step === 'collect' && <Collect />}
    </div>
  )
}

function Clay() {
  const { draft, setDraft } = useApp()
  return (
    <ul className="flex flex-col gap-2">
      {ARCHETYPES.map((a) => {
        const on = draft.archetype === a.id
        return (
          <li key={a.id}>
            <button
              onClick={() => setDraft({ archetype: a.id })}
              aria-pressed={on}
              className={`w-full rounded border p-3 text-left ${on ? 'border-neutral-900 bg-neutral-50' : 'border-neutral-200 hover:border-neutral-400'}`}
            >
              <div className="font-medium">{a.label}</div>
              <div className="text-xs text-neutral-500">{a.line}</div>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

function Shape() {
  return (
    <Group title="Proportions · wheel units">
      {['Wheelbase', 'Front overhang', 'Rear overhang', 'Roof height', 'Width', 'Ride height'].map((p) => (
        <Slot key={p} label={p} />
      ))}
    </Group>
  )
}

function Dress() {
  const { dressTab, setDressTab } = useApp()
  return (
    <>
      <div role="tablist" className="flex gap-1 rounded bg-neutral-100 p-1 text-sm">
        {DRESS_TABS.map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={dressTab === t}
            onClick={() => setDressTab(t)}
            className={`flex-1 rounded px-2 py-1 ${dressTab === t ? 'bg-white shadow-sm' : 'text-neutral-600'}`}
          >
            {t}
          </button>
        ))}
      </div>
      {dressTab === 'Wheels' && (
        <Group title="Wheels">
          <Slot label="Size · 13″ / 16″ / 20″" />
          <Slot label="Rim · 3 designs" />
          <Slot label="Tire" />
        </Group>
      )}
      {dressTab === 'Parts' && (
        <Group title="Parts">
          <Slot label="Front bumper · 2 options" />
        </Group>
      )}
      {dressTab === 'Paint' && (
        <Group title="Paint">
          <Slot label="Body color · palette + custom" />
          <Slot label="Finish · gloss / metallic / matte" />
          <Slot label="Second color · roof or lower body" />
          <Slot label="Rim color" />
        </Group>
      )}
      {dressTab === 'Decals' && (
        <Group title="Decals">
          <Slot label="Race number" />
          <Slot label="Stripes · 2–3 styles" />
        </Group>
      )}
    </>
  )
}

function Style() {
  const { draft, setDraft } = useApp()
  return (
    <div className="grid grid-cols-2 gap-2">
      {RENDER_STYLES.map((s) => (
        <button
          key={s}
          onClick={() => setDraft({ style: s })}
          aria-pressed={draft.style === s}
          className={`rounded border p-2 text-left text-sm ${draft.style === s ? 'border-neutral-900' : 'border-neutral-200 hover:border-neutral-400'}`}
        >
          <div className="mb-2 aspect-square rounded bg-neutral-100" />
          {s}
        </button>
      ))}
    </div>
  )
}

function Collect() {
  const { draft, setDraft } = useApp()
  return (
    <Group title="Collector card">
      <Field label="Name">
        <input
          value={draft.name}
          onChange={(e) => setDraft({ name: e.target.value })}
          maxLength={24}
          className="w-full rounded border border-neutral-300 px-2 py-1"
        />
      </Field>
      <Field label="Tagline">
        <input
          value={draft.tagline}
          onChange={(e) => setDraft({ tagline: e.target.value })}
          maxLength={48}
          className="w-full rounded border border-neutral-300 px-2 py-1"
        />
      </Field>
      <Slot label="Card screenshot" />
    </Group>
  )
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-xs font-medium tracking-wide text-neutral-400 uppercase">{title}</h3>
      {children}
    </section>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="text-neutral-600">{label}</span>
      {children}
    </label>
  )
}

function Slot({ label }: { label: string }) {
  return (
    <div className="flex items-center justify-between rounded border border-dashed border-neutral-300 px-3 py-2 text-sm text-neutral-600">
      {label}
      <span className="text-xs text-neutral-400">soon</span>
    </div>
  )
}
