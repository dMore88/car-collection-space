# Car Collection Space *(working title)*

**Design your own die-cast cars in 3D, then collect them.**

A desktop web app where car fans build original toy-scale cars from body archetypes, shape them, dress them, render them in different styles, and keep them in a personal garage. Built for fun and experimentation, and as a portfolio piece.

## Why
Inspired by scale-model collecting (Hot Wheels, Maisto, Burago) and car-drawing techniques. No real cars or brands: every car is an original, built from an archetype.

## Who
Car fans and collectors. Desktop first.

## Pillars
```
1. CLAY        2. SHAPE           3. DRESS               4. STYLE          5. COLLECT
archetype  →  proportions in  →  rims, parts, paint,  →  render style  →  collector card
              wheel units         decals                                   + garage
```

## v1 scope
| Area | v1 |
|---|---|
| Archetypes | Coupe, Muscle, SUV |
| Model style | Original, no logos · simplified die-cast look · soft edges · slightly oversized wheels · tinted windows, no interior (1:64 feel) |
| Shape (wheel units) | Wheelbase (2.5–6 to explore), front/rear overhang, roof height, width, ride height, wheel size |
| Parts | 3 rims · 1 tire · 2 front bumpers |
| Paint | Palette + custom color · gloss / metallic / matte · second color (roof or lower body) · rim color |
| Decals | Race number · 2–3 stripe styles |
| Render styles | Base (our own) · Realistic · Clay · Glass |
| Collect | Collector card screenshot · saved garage |

**Not in v1:** low-poly style, more archetypes, scales (1:64 / 1:24), liveries, accounts, mobile.

## Base visual style
Stylized miniature realism: clean simplified models, warm cream palette, soft light, film grain, editorial typography, one hero object per screen.

## Shape system: wheel units
Every proportion is measured in wheel diameters, as in car drawing. An archetype is a preset of these numbers. Wheels are anchors; the body deforms around them so arches stay round.

## How
```
Blender (models, shape keys, materials) ──.glb──► Three.js in the browser (lighting, sliders, styles)
```
| Layer | Pick |
|---|---|
| App | React + Vite + TypeScript |
| 3D | Three.js via React Three Fiber + drei |
| State | Zustand |
| UI | Tailwind |
| Assets | Blender → glTF/GLB, compressed |
| Hosting | Vercel or Cloudflare Pages (preview per PR) |

## Internal tools
- **2D Shape Lab:** vector side profiles on a wheel grid, to define the archetypes.
- **3D Lab** (`/lab`): sliders with no limits, to test the look and set the app's limits.
- **`limits.json`:** the one file with the rules the production app reads.

```
Lab (free sliders) ──export──► limits.json ──► App (limited sliders)
```

See [ROADMAP.md](ROADMAP.md) for milestones and backlog.
