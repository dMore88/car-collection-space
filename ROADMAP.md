# Roadmap

## Workflow
```
Issue (Backlog) → branch → PR → preview URL (staging) → merge to main (production)
Milestone = release → git tag
```
- **Board:** GitHub Project with Backlog / Next / Doing / Done.
- **Docs:** this file + README. Nothing else.

## Milestones to v1
| Release | Goal | Done when |
|---|---|---|
| v0.1 Foundation | App skeleton deployed | Empty 3D viewer live with PR previews |
| v0.2 Shapes | Signature lines defined in 2D | Coupe, Muscle, SUV lines hold across all sliders in the 2D Shape Lab |
| v0.3 Look | Base style + first model | Base style chosen · one coupe in it, loaded in the 3D Lab |
| v0.4 Creator | Clay → Shape → Dress | Coupe fully customizable within `limits.json` |
| v0.5 Range | All archetypes + styles | Muscle and SUV added · 4 render styles |
| **v1.0 Collect** | Release | Collector card + saved garage · polish |

## Backlog

### v0.1 Foundation
- [ ] Scaffold React + Vite + TS + R3F
- [ ] Deploy with PR previews
- [ ] Empty scene: camera, orbit, ground

### v0.2 Shapes
- [ ] Measure spec: real meters, 1:64 scale, fixed 15" unit, 8 × 5 cm box, hardpoints, proportion parameters
- [ ] Side-view references: 5–10 real cars per archetype
- [ ] Average hardpoints → signature line per archetype
- [ ] 2D Shape Lab: vector lines on the wheel grid + sliders
- [ ] Coupe, Muscle, SUV presets

### v0.3 Look
- [ ] Style research: moodboard from the search terms in README
- [ ] Pick the base style (scene, light, grain, type)
- [ ] Blender pipeline: naming, sockets, shape keys, export
- [ ] Coupe model (body + 1 rim + 1 tire), arches that adapt to wheel size
- [ ] 3D Lab with free sliders
- [ ] Export `limits.json` (clamped to the 8 × 5 cm box)
- [ ] Show car size in cm at 1:64

### v0.4 Creator
- [ ] Archetype picker (Clay)
- [ ] Shape sliders (Shape)
- [ ] Wheels: 3 size presets, 3 rims, 1 tire (Dress)
- [ ] Parts: 2 front bumpers (Dress)
- [ ] Paint: colors, finishes, second color, rim color
- [ ] Decals: race number, stripes

### v0.5 Range
- [ ] Muscle model
- [ ] SUV model
- [ ] Render styles: Realistic, Clay, Glass

### v1.0 Collect
- [ ] Collector card (number, name, tagline) as screenshot
- [ ] Garage: save, list, reopen cars
- [ ] UI polish + performance pass

## Open questions
- App name
- Base visual style
- Large off-road wheels: in or out (test in the 3D Lab)
- Garage storage: browser only for v1 *(proposed)* or accounts later
- Collector card design
- Final shape limits (set in the 3D Lab)
- Hosting: Vercel or Cloudflare Pages

## Decisions
- 2026-12-21: v1 = Coupe, Muscle, SUV · 4 render styles · desktop first · no real cars or brands
- 2026-12-21: Stack = Blender for models, Three.js (R3F) for the app
- 2026-12-21: Archetype = signature line (fixed) + proportions + wheels
- 2026-12-21: 1 unit = whole 15" wheel (~63 cm real), fixed; wheel size is a separate choice
- 2026-12-21: Real measures in meters · true 1:64 scale · metric · 8 × 5 cm box limit
