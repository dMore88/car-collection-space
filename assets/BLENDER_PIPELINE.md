# Blender pipeline

Rules for every model that goes from Blender into the app. Owned by the 3D Lab.

```
Blender (.blend, real meters) ──export──► .glb (Draco + WebP) ──► assets/models/ ──► app loads by name
```

## 1. Scene and units
- **Unit system:** Metric, Unit Scale `1.0`, Length `Meters`. 1 Blender unit = 1 m real.
- **Axes:** model the car with its **front toward +X**, Z up. The exporter's `+Y Up` keeps +X, so in the app the car faces +X with Y up (Blender +Y becomes three.js −Z).
- **Origin:** on the ground (Z = 0), centered between the axles in X, centered in Y (width).
- **Apply all transforms** (Ctrl+A → All Transforms) before export. Scale must read `1, 1, 1`.
- **Real sizes**, never "fit the box". The app shows cm at 1:64; the box rule lives in `limits.json`.
- **Reference wheel:** whole 15" wheel = 0.63 m diameter (1 wheel unit). Keep a hidden `REF_wheel_unit` empty in the file.

## 2. Naming
`<archetype>_<part>[_<variant>][_<side>]`, lowercase, snake_case, no spaces, no dots.

| Object | Example |
|---|---|
| Body | `coupe_body` |
| Glass (greenhouse) | `coupe_glass` |
| Front bumper variants | `coupe_bumper_front_a`, `coupe_bumper_front_b` |
| Rim (shared, one model per style) | `rim_a`, `rim_b`, `rim_c` |
| Tire (shared) | `tire` |
| Sockets (empties) | `socket_wheel_fl`, `socket_bumper_front` |

Sides: `fl` front-left, `fr` front-right, `rl` rear-left, `rr` rear-right. Left = the car's own left (+Y in Blender, −Z in the app).

**Materials** are slots the app replaces, not final looks. Name them by role:
`paint_main`, `paint_second`, `glass`, `trim`, `rim`, `tire`, `light_front`, `light_rear`. No textures baked into paint.

## 3. Sockets (where parts attach)
- Sockets are **Empties (Plain Axes)** parented to the body, named `socket_<slot>`.
- The empty's position = the part's origin; its rotation = the part's orientation.
- Wheel sockets sit on the **axle center**: X = ±wheelbase/2, Z = wheel radius at 15" (0.315 m), Y = ±half track.
- The app moves wheel sockets when wheelbase, track or wheel size change; parts follow their socket.
- Parts (bumpers, rims) are modeled with their origin at their own attach point, so they drop onto the socket with no offset.

## 4. Shape keys (proportions and arches)
The body is **one mesh with shape keys**. Each key is a full-range move, and the app drives the 0…1 weight.

| Shape key | What it moves | Range at weight 0 → 1 |
|---|---|---|
| `sk_wheelbase_trim` | fine trim only; the real range comes from **sections** | −0.15 m → +0.15 m |
| `sk_overhang_front` | nose verts along X | −0.3 m → +0.3 m |
| `sk_overhang_rear` | tail verts along X | −0.3 m → +0.3 m |
| `sk_width` | sides along Y | −0.15 m → +0.15 m |
| `sk_roof` | roof and glass up | −0.1 m → +0.15 m |
| `sk_ride` | whole body up vs wheels | −0.05 m → +0.15 m |
| `sk_arch_13` / `sk_arch_16` / `sk_arch_20` | wheel arch radius and lip | arch fitted to that wheel |

Rules:
- Keys that pair as negative/positive use **two keys** (`_neg`, `_pos`) or a range of −1…1 (Blender Range Min −1). Prefer **one key with Range Min −1**: fewer keys, same export.
- **Arches:** model the base arch for the 15" wheel. Each `sk_arch_*` moves **only the arch ring** (the edge loop around the opening plus the lip), not the panel. The app blends between the two nearest arch keys for sizes in between. Gap between tire and arch: **2.5 % of wheel diameter** at every size.
- Keys must not overlap verts that belong to another key's job, so they add cleanly.
- If a proportion needs a key that bends the signature line, it's the wrong key: use **sections** (below).

### Sections (wheelbase, and any key that distorts)
Wheelbase spans 2.5–6 units (≈ 1.6–3.8 m) in scope and more in the Lab: no shape key covers that without bending the line. So the body is always split into `coupe_body_front` (nose + front arch), `coupe_body_mid` (between the arches) and `coupe_body_rear` (rear arch + tail). Cuts sit just behind the front arch and just ahead of the rear arch, so arches and their `sk_arch_*` keys stay rigid. The app slides front/rear with the axles and stretches only `mid` along X (the mid section has no curvature along X, so the stretch is clean). Seams hide under the door lines.

## 5. Topology and look
- Scale-model look: **soft edges**. Bevel modifier (2–3 segments, ~8 mm real) applied before export, or weighted normals.
- Quads, clean edge flow around arches (they get deformed by shape keys).
- Budget per car (body + glass + 4 wheels): **≤ 60 k triangles**. Rim ≤ 6 k, tire ≤ 4 k.
- Tinted windows, **no interior**. Glass is a single closed shell (`coupe_glass`).
- UV-unwrap the body once (for decals: race number, stripes). No overlap on the sides and hood.

## 6. Export (glTF 2.0)
File → Export → glTF 2.0:
- Format: **glTF Binary (.glb)**
- Include: Selected Objects, Custom Properties
- Transform: **+Y Up**
- Data → Mesh: Apply Modifiers ✓, UVs ✓, Normals ✓, Tangents ✗
- Data → Shape Keys ✓, Shape Key Normals ✓
- Data → Compression: **off**. Compression is the CLI step below, so morph targets stay safe.
- Materials: Export, Images: **WebP**
- Animation: off

Then compress and check (on the computer with Node):

```
npx @gltf-transform/cli optimize in.glb out.glb --compress meshopt --texture-compress webp
npx @gltf-transform/cli inspect out.glb
```

`meshopt` keeps morph targets intact, so it is the default; Draco only for bodies without shape keys.

## 7. Files in the repo
```
assets/
  BLENDER_PIPELINE.md      this file
  blender/                 .blend sources (Git LFS once they exist)
  models/                  exported .glb, served by the app
    coupe_body.glb
    rim_a.glb
    tire.glb
```
- One `.glb` per archetype body, one per rim, one tire.
- Check before commit: `inspect` shows morph targets named `sk_*`, sockets present, scale 1, size matches the real meters within 1 cm.

## 8. Where it runs
Blender runs on the **user's computer**, not in the cloud session. Real modeling needs a local session with Blender installed. Until then the 3D Lab uses a stand-in coupe built in code (`src/labs/lab3d/CoupeStandIn.tsx`) that follows these same rules: meters, origin between axles on the ground, facing +X, arches that adapt to wheel size.
