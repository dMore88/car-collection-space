# Car Collection Space *(working title)*

**Design your own scale-model cars in 3D, then collect them.**

A desktop web app where car fans build original scale-model cars from body archetypes, shape them, dress them, render them in different styles, and keep them in a personal garage. Built for fun and experimentation, and as a portfolio piece.

## Why
Inspired by scale-model car collecting and car-drawing techniques. No real cars or brands: every car is an original, built from an archetype that keeps its own signature line.

## Who
Car fans and collectors. Desktop first.

## Plan
```mermaid
flowchart LR
  G["<b>Garage</b><br/>Keep your collection"] -- New car --> D["<b>2D Workshop</b><br/>Draw the car"]
  D -- Build --> T["<b>3D Workshop</b><br/>Finish the car"]
  T -- Edit shape --> D
  T -- Save --> G
```
The 2D Workshop is the core of the app. What each place includes is still being defined, starting with the 2D Workshop.

## Archetypes
An archetype = **signature line** (fixed) + **proportions** (sliders) + **wheels**.
The sliders stretch the line but never change its type.

| Archetype | Signature line |
|---|---|
| Coupe | Roofline sweeps into the tail in one smooth curve |
| Muscle | Long hood, short trunk, flat roof, kick-up over the rear wheel |
| SUV | Upright boxy cabin, high beltline, tall ground clearance |

### How a signature line is defined
1. Draw one original car per archetype: side, front and rear views on the wheel grid.
2. Mark its hardpoints.
3. Write the rules that keep it recognizable (coupe: the roof falls to the tail in one sweep).
4. Set the sliders' min and max, so every car keeps its line.

Coupe is in the 2D editor. Muscle and SUV have an approved base shape and are not in the editor yet.

Hardpoints: front bumper · hood front · cowl (windshield base) · roof start · roof end · tail top · rear bumper · beltline · ground clearance.

## Shape system: real measures, scale, wheel units
```
REAL WORLD (truth)        SCALE 1:64                 WHEEL UNITS (drawing tool)
car in meters      ÷64 →  car in cm on the desk      proportions counted in wheels
4.5 m coupe               7.0 cm                     ~7 wheels long
```
- **Cars are stored in real meters.**
- **Scale is a display conversion:** "your car measures 7.2 cm at 1:64". v1 has one scale: **1:64**.
- **Metric everywhere** (cm / mm). Inches only to name rims, as the industry does.
- **1 unit = one whole 15" wheel with tire ≈ 63 cm real ≈ 1 cm at 1:64. The unit never changes.**
- **Wheel size is a separate choice**, so the same body can take small or large wheels. Wheels are anchors; the body and arches adapt around them.
- **Box limit: 8 × 5 cm** at 1:64 → max ~5.1 m real length (~8 units), max width 5 cm. True scale, no "fit the box" shrinking.

| Rim | Whole wheel (real) | At 1:64 |
|---|---|---|
| 13" | ~57 cm | 0.9 cm |
| 16" | ~65 cm | 1.0 cm |
| 20" | ~74 cm | 1.2 cm |

Off-road tires are named by whole-wheel size (e.g. "33 inch"); use that convention when testing large wheels.

## v1 scope
*Starting point. It will change as each workshop is defined.*

| Area | v1 |
|---|---|
| Archetypes | Coupe, Muscle, SUV |
| Scale | 1:64 · metric · 8 × 5 cm box limit |
| Model style | Original, no logos · simplified scale-model look · soft edges · tinted windows, no interior |
| Shape (units) | Wheelbase (2.5–6 to explore), front/rear overhang, roof height, width, ride height |
| Wheels | 3 rim presets 13" / 16" / 20" (large off-road wheels still to test) · 3 rims · 1 tire |
| Parts | 2 front bumpers |
| Paint | Palette + custom color · gloss / metallic / matte · second color (roof or lower body) · rim color |
| Decals | Race number · 2–3 stripe styles |
| Render styles | Base (our own) · Realistic · Clay · Glass |
| Collect | Collector card screenshot · saved garage |

**Not in v1:** low-poly style, more archetypes, other scales (1:43, 1:24…), liveries, accounts, mobile.

## Base visual style
**Not defined yet.** Research first: stylized 3D render, soft 3D illustration, 3D diorama, miniature render, 3D editorial illustration, grainy 3D render, clay render. Sources: Behance, Dribbble, ArtStation, Awwwards (three.js), Pinterest.

## How
Everything runs in the browser. The 2D drawing holds the car's measures and points, and Three.js builds the 3D car from them. No Blender.

| Layer | Pick |
|---|---|
| App | React + Vite + TypeScript |
| 3D | Three.js via React Three Fiber + drei |
| State | Zustand |
| UI | Tailwind |
| Hosting | Vercel (preview per PR) |

## Where it is today
- `/lab/2d`: the editor that becomes the 2D Workshop.
- `/lab/3d`: the 3D tests that become the 3D Workshop.
- `/`: a first wireframe of the app, from before this plan.

The app doesn't link to the labs yet.

See [ROADMAP.md](ROADMAP.md) for the backlog.
