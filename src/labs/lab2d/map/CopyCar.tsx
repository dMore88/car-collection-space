import { useEffect, useState } from 'react'

/** Copies the whole car as text. If the browser blocks it, the text opens to copy by hand. */
export function CopyCar({ text }: { text: () => string }) {
  const [state, setState] = useState<'idle' | 'copied' | { text: string }>('idle')
  useEffect(() => {
    if (state !== 'copied') return
    const id = setTimeout(() => setState('idle'), 2500)
    return () => clearTimeout(id)
  }, [state])
  const copy = async () => {
    const car = text()
    try {
      await navigator.clipboard.writeText(car)
      setState('copied')
    } catch {
      setState({ text: car })
    }
  }
  return (
    <div className="relative">
      <button type="button" onClick={copy} className="flex h-10 items-center justify-center rounded-lg border border-neutral-900 bg-neutral-900 px-3 font-medium text-white hover:bg-neutral-700">
        <span aria-live="polite">{state === 'copied' ? 'Copied ✓' : 'Copy JSON'}</span>
      </button>
      {typeof state === 'object' && (
        <section aria-label="Car JSON" className="absolute right-0 top-13 z-10 w-80 rounded-lg border border-neutral-300 bg-white p-4 shadow-lg" onKeyDown={(e) => e.key === 'Escape' && setState('idle')}>
          <h2 className="mb-1 font-semibold">Copy it by hand</h2>
          <p className="mb-2 text-neutral-600">Your browser blocked the button. The text is selected: press Ctrl+C, or ⌘C on a Mac.</p>
          <textarea readOnly autoFocus aria-label="Car JSON" value={state.text} onFocus={(e) => e.currentTarget.select()} className="h-40 w-full rounded border border-neutral-300 p-2 font-mono text-[11px]" />
          <button type="button" onClick={() => setState('idle')} className="mt-2 w-full rounded border border-neutral-300 px-2 py-1.5 hover:bg-neutral-50">Close</button>
        </section>
      )}
    </div>
  )
}
