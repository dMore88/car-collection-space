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
| v0.2 Shapes | Archetypes defined in 2D | Coupe, Muscle, SUV tuned in the 2D Shape Lab |
| v0.3 Look | Base style + first model | One coupe in the base style, loaded in the 3D Lab |
| v0.4 Creator | Clay → Shape → Dress | Coupe fully customizable within `limits.json` |
| v0.5 Range | All archetypes + styles | Muscle and SUV added · 4 render styles |
| **v1.0 Collect** | Release | Collector card + saved garage · polish |

## Backlog

### v0.1 Foundation
- [ ] Scaffold React + Vite + TS + R3F
- [ ] Deploy with PR previews
- [ ] Empty scene: camera, orbit, ground

### v0.2 Shapes
- [ ] Wheel-unit spec (list of proportion parameters)
- [ ] 2D Shape Lab: SVG side profiles + sliders
- [ ] Coupe, Muscle, SUV presets

### v0.3 Look
- [ ] Base style exploration (scene, light, grain, type)
- [ ] Blender pipeline: naming, sockets, shape keys, export
- [ ] Coupe model (body + 1 rim + 1 tire)
- [ ] 3D Lab with free sliders
- [ ] Export `limits.json`

### v0.4 Creator
- [ ] Archetype picker (Clay)
- [ ] Shape sliders (Shape)
- [ ] Parts: 3 rims, 1 tire, 2 bumpers (Dress)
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
- Garage storage: browser only for v1 *(proposed)* or accounts later
- Collector card design
- Final shape limits (set in the 3D Lab)
- Hosting: Vercel or Cloudflare Pages

## Decisions
- 2026-12-21: v1 = Coupe, Muscle, SUV · 4 render styles · desktop first · no real cars or brands
- 2026-12-21: Stack = Blender for models, Three.js (R3F) for the app
