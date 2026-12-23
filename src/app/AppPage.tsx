import { Creator } from './Creator'
import { Garage } from './Garage'
import { useApp } from './store'

// Main UI. Wireframe only: neutral grays until the base visual style is chosen.
// Garage is home; "New car" opens the creator (Clay → Shape → Dress → Style → Collect).
export function AppPage() {
  const view = useApp((s) => s.view)
  return view === 'garage' ? <Garage /> : <Creator />
}
