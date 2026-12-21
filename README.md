# Car Collection Space *(working title)*

**Design your own scale-model cars in 3D, then collect them.**

A desktop web app where car fans build original scale-model cars from body archetypes, shape them, dress them, render them in different styles, and keep them in a personal garage. Built for fun and experimentation, and as a portfolio piece.

## Why
Inspired by scale-model car collecting and car-drawing techniques. No real cars or brands: every car is an original, built from an archetype that keeps its own signature line.

## Who
Car fans and collectors. Desktop first.

## Pillars
```
1. CLAY        2. SHAPE           3. DRESS               4. STYLE          5. COLLECT
archetype  →  proportions in  →  wheels, rims, parts, →  render style  →  collector card
              wheel units         paint, decals                            + garage
```

## Archetypes
An archetype = **signature line** (fixed) + **proportions** (sliders) + **wheels**.
The sliders stretch the line but never change its type.

| Archetype | Signature line *(hypothesis, to validate in the 2D Shape Lab)* |
|---|---|
| Coupe | Roofline sweeps into the tail in one smooth curve |
| Muscle | Long hood, short trunk, flat roof, kick-up over the rear wheel |
| SUV | Upright boxy cabin, high beltline, tall ground clearance |

### How a signature line is defined
1. Collect 5–10 side-view photos of real cars per archetype, from different makers.
2. Overlay them on the wheel grid and mark the same hardpoints on each.
3. Average the hardpoints → the archetype's line. No single real car survives the average.
4. Stylize it for the scale-model look.

Hardpoints: front bumper · hood front · cowl (windshield base) · roof start · roof end · tail top · rear bumper · beltline · ground clearance.

## Shape system: wheel units
- **1 unit = one 15" wheel (simulated). The unit never changes.** All body proportions are measured in it, as in car drawing.
- **Wheel size is a separate choice**, so the same body can take small or large wheels.
- Wheels are anchors; the body and wheel arches adapt around them.

## v1 scope
| Area | v1 |
|---|---|
| Archetypes | Coupe, Muscle, SUV |
| Model style | Original, no logos · simplified scale-model look · soft edges · tinted windows, no interior (1:64 feel) |
| Shape (units) | Wheelbase (2.5–6 to explore), front/rear overhang, roof height, width, ride height |
| Wheels | 3 size presets ~13" / 16" / 20" (27" to test in the Lab) · 3 rims · 1 tire |
| Parts | 2 front bumpers |
| Paint | Palette + custom color · gloss / metallic / matte · second color (roof or lower body) · rim color |
| Decals | Race number · 2–3 stripe styles |
| Render styles | Base (our own) · Realistic · Clay · Glass |
| Collect | Collector card screenshot · saved garage |

**Not in v1:** low-poly style, more archetypes, scales (1:64 / 1:24), liveries, accounts, mobile.

## Base visual style
**Not defined yet.** Research first: stylized 3D render, soft 3D illustration, 3D diorama, miniature render, 3D editorial illustration, grainy 3D render, clay render. Sources: Behance, Dribbble, ArtStation, Awwwards (three.js), Pinterest.

## How
```
Blender (makes the models) ──.glb──► Three.js (shows them live in the browser: light, sliders, styles)
```
Three.js is enough for the app, including the realistic style. Blender's offline renderer is only for pre-rendered images or video (optional portfolio shots).

| Layer | Pick |
|---|---|
| App | React + Vite + TypeScript |
| 3D | Three.js via React Three Fiber + drei |
| State | Zustand |
| UI | Tailwind |
| Assets | Blender → glTF/GLB, compressed |
| Hosting | Vercel or Cloudflare Pages (preview per PR) |

## Internal tools
- **2D Shape Lab:** each archetype's signature line as a vector profile on the wheel grid, plus sliders, to check the line survives every proportion.
- **3D Lab** (`/lab`): sliders with no limits, to test the look and set the app's limits.
- **`limits.json`:** the one file with the rules the production app reads.

```
Labs (free sliders) ──export──► limits.json ──► App (limited sliders)
```

See [ROADMAP.md](ROADMAP.md) for milestones and backlog.
