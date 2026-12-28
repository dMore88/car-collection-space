# Roadmap

## Workflow
```
Plan → user's OK → branch → PR → preview → user's OK → merge to main (live)
```
- **Docs:** this file + README. Nothing else.

## Now: prove the plan with one coupe
Nothing else starts before step 6 passes.

1. [ ] **Coupe map (2D):** points, lines, panels, roundness and places for parts, in pixels. Structure approved; the rear's proportions change next
2. [ ] **User approves** the four corrected views
3. [ ] **Base coupe (3D):** built on that map
4. [ ] **User approves** the model in flat colors, like a regular car (not one color per panel). Two rounds at most; after that, change the method
5. [ ] **Proof:** six edits of the same coupe: longer · lower · wider · narrower · shorter with bigger wheels · several controls at their limits
6. [ ] **User decides:** all six look good → go on. If not → stop and rethink

## Then
- [ ] 2D Workshop: controls, checks, Render in 3D
- [ ] 3D Workshop: paint, decals, looks, photos
- [ ] Garage: saved cars, save and edit paths
- [ ] Join the three sections in one flow
- [ ] Muscle, then SUV: map → approval → model → approval
- [ ] Base visual style: research, then pick

## Later
- **v2, parts:** How many rims? Create your own or predefined? Which body parts (body kits, snorkels, water tanks, bars, old style bumpers)? Does a part fit every car?
- Accounts and database
- Poster mode

## Open questions
- App name
- Base visual style
- Final limits of each archetype

## Decisions
- 2026-12-21: v1 = Coupe, Muscle, SUV · 4 render styles · desktop first · no real cars or brands
- 2026-12-21: Stack = Blender for models, Three.js (R3F) for the app
- 2026-12-21: Archetype = signature line (fixed) + proportions + wheels
- 2026-12-21: 1 unit = whole 15" wheel (~63 cm real), fixed; wheel size is a separate choice
- 2026-12-21: Real measures in meters · true 1:64 scale · metric · 8 × 5 cm box limit
- 2026-12-24: Archetypes are drawn, not averaged from real cars
- 2026-12-24: Labs are internal: reached by URL, never linked from the app
- 2026-12-24: Coupe goes to 3D before Muscle and SUV are drawn
- 2026-12-24: The app is three places: Garage, 2D Workshop, 3D Workshop. Replaces the five steps
- 2026-12-24: The 2D Workshop is the core and is defined first. It is open to users. Replaces "labs are internal" for the editor
- 2026-12-24: No Blender. Three.js builds the car from the 2D points. Replaces the 2026-12-21 stack
- 2026-12-24: The 3D coupe waits for the 2D Workshop. Replaces "coupe goes to 3D before Muscle and SUV"
- 2026-12-28: General plan defined on the whiteboard; README describes it. Replaces the 2026-12-24 plan where they differ
- 2026-12-28: Pixels, one 800 × 600 × 400 box, one wheel = 100 px. Replaces meters, 1:64 and the 8 × 5 cm box
- 2026-12-28: 2D edits the shape, 3D edits the visual details.
- 2026-12-28: 3D starts from an approved, preloaded model and moves its points. Replaces "Three.js builds the car from the 2D points"
- 2026-12-28: Explicit Save, no autosave. v1 saves in the browser
- 2026-12-28: Parts, including rim choice, move to v2. v1 leaves room for them
- 2026-12-28: Looks: wireframe, clay, realistic, base. Replaces the four render styles (glass is out)
- 2026-12-28: Base models are approved in flat colors, like a regular car. Not in clay, not one color per panel
