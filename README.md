# Car Collection Space *(working title)*

**Design your own scale-model cars in 3D, then collect them.**

A desktop web app where car fans start from a preloaded car, change its shape in 2D, see it in 3D, paint it, photograph it and keep it in a personal garage. Built for fun and experimentation, and as a portfolio piece.

## Why
Inspired by scale-model car collecting and car-drawing techniques. No real cars or brands: every car is an original, built from an archetype that keeps its own signature line.

## Who
Car fans and collectors. Desktop first.

## The plan
```mermaid
flowchart LR
  G["<b>Garage</b><br/>Your saved cars"] -- New car --> D["<b>2D Workshop</b><br/>Edits the shape"]
  D -- Render in 3D --> T["<b>3D Workshop</b><br/>Edits the visual details"]
  T -- Save --> G
  G -- Open a car --> T
  T -- Edit shape --> D
```

| Path | Steps |
|---|---|
| New car | Garage → 2D → Render in 3D → 3D → Save → Garage |
| Edit the shape | Garage → 3D → 2D → Render in 3D → 3D → Save → Garage |
| Edit the visual details | Garage → 3D → Save → Garage |

- **Nothing saves by itself.** Leaving with unsaved changes asks: Save, Don't save or Cancel.
- **Save replaces the car.** "Save a copy" keeps the old one too.
- Going to 2D and back keeps unsaved paint. "Don't save" undoes both the shape and the details.

### What each section does
- **Garage:** shows your cars and photos, starts a new car, opens a saved one.
- **2D Workshop:** changes the archetype with controls, in four views, within limits. It owns wheel size and everything that changes the outline. No paint.
- **Render in 3D:** a button in 2D. It runs the checks, sends the car's data and shows a loading state. If the shape goes too far, it offers "Back to default" or "Close". If it fails, you keep the last good model.
- **3D Workshop:** turns the car around, changes paint and decals, takes photos, saves. It never draws a new shape.

## Archetypes
An archetype is a preloaded car: a 2D blueprint + an approved 3D model + limits. You never start from zero, and you edit a copy.

| Archetype | Signature line |
|---|---|
| Coupe | Roofline sweeps into the tail in one smooth curve |
| Muscle | Long hood, short trunk, flat roof, kick-up over the rear wheel |
| SUV | Upright boxy cabin, high beltline, tall ground clearance |

- Limits keep the signature line recognizable.
- Archetypes share the **names** of points and panels, not their positions. Each can turn points off or add its own.
- Coupe comes first. Muscle and SUV wait until the coupe passes the proof (see [ROADMAP.md](ROADMAP.md)).

## Measures: pixels
- **One box for every car: 800 long × 600 wide × 400 high.** It is the drawing space; each archetype has its own tighter limits.
- **One wheel = 100 px.** This is a fixed unit, even if a car has bigger or smaller wheels.
- Every point has the same x, y, z in 2D and in 3D. Zoom never changes the numbers.
- Whole numbers in the controls, decimals inside the app.

*The coupe map and the shared code have the pixels. The two labs still draw with the old meters and move over step by step.*

## What 2D sends to 3D
| Information | What it is |
|---|---|
| Archetype and version | The preloaded car it starts from. A saved car keeps its version |
| Points | A name and x, y, z |
| Lines | Which points they join; straight or curved; from sharp to soft |
| Roundness | How much each panel bulges, along and across. The starting value comes from the approved model |
| Wheels and arches | Wheel size and position; center, radius and lip of each arch |
| Openings | Outline and depth of windows, lights and grille |

**3D never guesses.** The surface between the lines comes from the approved model and moves by a fixed rule. If two views disagree, the side view wins.

## How 3D renders
1. **Load** the archetype's approved model.
2. **Move** its points to the new shape. Points in between keep their place between their neighbors.
3. **Smooth** the surfaces and keep the sharp edges. Arches stay round.
4. **Fit** glass, lights and wheels.
5. **Check** against the four views, with a clear pass or fail.

The check proves the lines, not the look, so the user also approves each base model by eye, in **flat colors like a regular car**: one body color, dark windows, black tires, grey rims, lights in their own color. No shine, and not one color per panel.

## A saved car
| Half | Who changes it | What it holds |
|---|---|---|
| Shape | Only 2D | Archetype, version, points, lines, roundness, wheels, openings |
| Visual details | Only 3D | Paint and decals. They hold on to part names, so they stay when the shape changes |

It also has a list of added parts, empty in v1.

## v1 scope
| Area | v1 |
|---|---|
| Archetypes | Coupe first, then Muscle and SUV |
| Shape | Proportions, roof, hood, wheel size, bumper points. Doors, arches, lights and grille stay as in the blueprint |
| Visual details | Paint and decals |
| Looks | Wireframe (grey with lines) · Clay · Realistic · Base (not defined yet) |
| Photos | Taken in the 3D Workshop, shown in the Garage |
| Saving | In the browser, no login |

**Later:** parts (v2), accounts with a login and database service, poster mode (3D photo + 2D blueprint), more archetypes, mobile.

### Room for parts (v2)
Rims, body kits, snorkels, bars and similar parts are a bigger feature, defined later. v1 only leaves room:
1. Rims, bumpers and lights are separate pieces, not one block with the body.
2. Each car has named places where a part could attach: wheels, bumpers, hood, roof, sides.
3. The saved car's list of added parts.

One rule for both versions: **everything with a shape passes through the 2D Workshop first.**

## Base visual style
**Not defined yet, and it can wait.** Research first: stylized 3D render, soft 3D illustration, 3D diorama, miniature render, 3D editorial illustration, grainy 3D render, clay render. Sources: Behance, Dribbble, ArtStation, Awwwards (three.js), Pinterest.

## How
Everything runs in the browser. The 2D drawing holds the car's points and lines, and Three.js moves the approved 3D model to match them. No Blender.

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

The app doesn't link to the labs yet. All three are from before this plan.

See [ROADMAP.md](ROADMAP.md) for the next steps.
