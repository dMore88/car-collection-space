# Roadmap

## Workflow
```
Plan → user's OK → branch → PR → preview → user's OK → merge to main (live)
```
- **Docs:** this file + README. Nothing else.

## Now
**2D Workshop:** the user defines its controls, views and rules panels with the 2D session. Nothing gets built until then.

## Backlog

### 1. 2D Workshop
- [x] Measures: real meters, 1:64 scale, wheel unit, 8 × 5 cm box
- [x] Coupe in the editor: side, top, front and rear views, points, rules
- [x] One car format shared by 2D and 3D
- [ ] Define the workshop: controls, views, rules panels
- [ ] Build what was defined
- [ ] Muscle in the editor (base shape approved)
- [ ] SUV in the editor (base shape approved)

### 2. Plan review
- [ ] Review this plan with what the 2D Workshop became

### 3. 3D Workshop
- [x] First test: body cut from three views (looked like a block, not used)
- [ ] Second test: coupe body sculpted from the 2D points
- [ ] Define the workshop
- [ ] Build what was defined

### 4. Garage
- [ ] Define it
- [ ] Build what was defined

### App
- [x] Skeleton online, with a preview per PR
- [ ] Join the three places in one flow
- [ ] Base visual style: research, then pick

## Open questions
- App name
- Base visual style
- Large off-road wheels: in or out
- Garage storage: browser only for v1 *(proposed)* or accounts later
- Collector card design
- Final shape limits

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
