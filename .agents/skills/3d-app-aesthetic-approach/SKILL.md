---
name: 3d-app-aesthetic-approach
description: Apply KlassKit's crisp flat-vector 3D aesthetic approach to Three.js / interactive 3D world apps — solid flat color blocking, stepped 3-plane isometric shading, subtle Slate-Blue crease/contour outlines, realistic multi-part sculpted procedural geometry, framed offset-shadow UI, and zero ambient animation.
---

# 3D App Aesthetic Approach

Use this guide when building, restyling, or upgrading any interactive 3D world or Three.js app (reference example: [apps/worlds/3d-preposition-house](../../../apps/worlds/3d-preposition-house)). Keep all core mechanics, state keys, colliders, camera presets, and test hooks intact unless explicitly changing them.

---

## 1. Visual Philosophy — Crisp Flat Vector + Sculpted Realism
- **Color & Surface:** Use **solid flat color blocking** instead of fuzzy rainbow gradients, muddy grain noise, or photorealistic PBR grime. Similar hues stay distinct through clean value separation.
- **Form Realism:** Make 3D objects feel **crafted and realistic in silhouette and sub-parts** (lathed profiles, curved tubes, extruded shapes, recessed panels, tapered legs, hardware pulls, hollow shells, layered leaves) — without losing the bright, clean, flat-vector illustration look.
- **Outlines:** Use **subtle, crisp Slate-Blue (`#4B5B8F` / `#5A6B9C`) outlines** rather than heavy black ink or purely lineless blobs so light-on-light surfaces (white fixtures on cream floors, pale walls, stacked objects) never look fuzzy.

---

## 2. Color Palette & Spatial Hierarchy
Anchor the scene with a bright, cheerful, high-clarity palette (adapt room/zone colors as needed, keep the structural roles consistent):

| Role | Example Hex | Usage |
| :--- | :--- | :--- |
| Background | `#FAFBFD` / `#F7F7F5` | Clean studio off-white canvas so the 3D diorama pops cleanly |
| Primary | `#2EC2B8` | Active controls, primary trims, cutaway top wall caps |
| Secondary | `#54BDF4` | Slab rims, cool accents, glass/water surfaces, stairs |
| Accent | `#F46197` | Focal highlights, active badges, accent walls/roofs/details |
| Shadow / Linework | `#5A6B9C` / `#4B5D93` | Deep cutaway edges, subtle crease outlines, contact shadows, UI offset shadows |
| Warm Support | `#F7D154`, `#D8A16C`, `#8F644C` | Warm wood, cabinets, brass pulls, lamps, friendly focal objects |
| Organic Foliage | `#6DA84F`, `#9BC150`, `#4D8A3A` | Lush leaves, trees, potted plants in terracotta (`#E3835B`) pots |

**Layering rules:**
- Keep **walkable floors clean and light** (crisp off-white, pale ice, light plank/checkerboard tiles) so colorful furniture, characters, and interactive items pop immediately.
- Give **cutaway slab edges and diorama bases** saturated solid colors (teal/sky top edge + deep slate-indigo underside + translucent Slate-Blue offset shadow slab).
- Avoid dark, desaturated, or muddy mood themes; even "Golden" and "Cozy/Twilight" moods stay bright, pastel, and clearly legible.

---

## 3. Flat 3-Plane Isometric Shader (No Fuzzy Gradients)
Configure `THREE.WebGLRenderer` with `antialias: true`, `shadowMap.enabled = false`, `toneMapping = THREE.NoToneMapping`, and `outputColorSpace = THREE.SRGBColorSpace`.

Use a lightweight custom `ShaderMaterial` that applies pure flat base color with **stepped directional 3-plane shading** (bright top, crisp mid-bright front, cool Slate-Blue shaded side):

```glsl
// Fragment core — pure flat solid fill + crisp isometric face contrast
vec3 N = normalize(vWorldNormal);
if (!gl_FrontFacing) N = -N;

vec3 base = uColor;
float alpha = uOpacity;
if (uUseMap > 0.5) {
  vec4 texel = texture2D(uMap, vUv);
  base *= texel.rgb;
  alpha *= texel.a;
}
if (alpha < 0.02) discard;

float ndl = dot(N, normalize(uLightDir));
float isTop = step(0.62, N.y);
float isBot = step(N.y, -0.55);
float isLit = step(0.22, ndl);

vec3 col = base * mix(vec3(1.0), uLightColor, 0.45) * uBright;
if (isTop > 0.5)      col *= 1.05;
else if (isBot > 0.5) col = mix(col, base * vec3(0.70, 0.76, 0.92), 0.55);
else if (isLit < 0.5) col = mix(col, base * vec3(0.76, 0.81, 0.95), uShadeMix * 1.45);
else                  col *= 0.96;

if (uGlowStrength > 0.001) {
  col = mix(col, uLampTint, clamp(uGlowStrength * (0.18 + uLampAmount * 0.62), 0.0, 0.86));
}
gl_FragColor = vec4(clamp(col, 0.0, 1.0), alpha);
#include <colorspace_fragment>
```

- Ground objects with soft radial **Slate-Blue (`#5A6B9C`)** contact shadow planes (`opacity ~0.45–0.72`, `depthWrite: false`) instead of harsh black cast shadows.
- Watch **Z-height stacking**: floor finish planes at `Y_FLOOR + 0.01` must always sit cleanly above the slab top face (`slabCenterY + slabH / 2 <= Y_FLOOR`) so tiles/wood never get occluded by the slab.

---

## 4. Subtle Crisp Outlines (Zero Clutter)
Use two complementary lightweight techniques — both non-raycasted (`raycast = () => {}`) and excluded from item pick checks:

1. **Boxy / architectural / cylindrical geometry (`EdgesGeometry`):**
   - Cache edge geometries in a `WeakMap` by `mesh.geometry`.
   - Use threshold angle `~34°` with `LineBasicMaterial({ color: '#4B5B8F', transparent: true, opacity: 0.42 })` (or `0.28` for softer secondary lines).
2. **Smooth rounded shapes / spheres / organic items (thin contour hull):**
   - Attach a slightly scaled `BackSide` copy (`scale: 1.035–1.07`) using `MeshBasicMaterial({ color: '#4B5B8F', side: THREE.BackSide, transparent: true, opacity: 0.48, depthWrite: false })`.
3. **Skip outlines on tiny details** (`< 0.04` units: knobs, buttons, screws, thin poles, frets, legs, eyes, soil planes) so silhouettes stay razor-sharp rather than muddy.

---

## 5. Realistic Multi-Part Procedural Geometry
Build reusable helpers right next to `addVectorMesh()` and `makeBox()`:
- `makeLathe(points, segs, color, x, y, z, parent, opts)` — turned/sculpted profiles (pots, vases, mugs, teapots, bowls, lampshades, watering cans, pedestals, toilet bowls, bottles, dimpled fruit).
- `makeTube(points, radius, tubularSegs, radialSegs, color, parent, opts)` — smooth `CatmullRomCurve3` pipes (handles, spouts, gooseneck faucets, shower risers, coat hooks, backpack straps, tails, curved stems).
- `makeExtrude(shape, depth, bevel, color, x, y, z, parent, opts)` — crisp silhouettes (figure-8 instruments, arched mailboxes, curved visors, pointed flat leaves, custom frames).

**Detail craft guidelines:**
- **Furniture:** Recessed shaker doors/drawers with pulls, toe-kick recesses, hollowed tubs/sinks, open-front shelves so stored items are visible, individual sofa seat/back cushions with tapered wooden legs, slatted backs & stretchers, keyboard/mouse/stand details, multi-spoke wheel chairs.
- **Nature:** Turned terracotta pots with dark soil mounds and fanned curved leaf blades (`leafBladeGeo`) instead of sphere-on-stick blobs; flared tree trunks with spreading branch tubes beneath layered canopies.
- **Props & Characters:** Crisp multi-part proportions (rims, collars, buttons, screens, ears, paws, soles, toe caps, straps).
- **Textures:** Clean flat Canvas2D patterns (grid tiles with subtle Slate-Blue grout, plank lines, flat scalloped shingles, crisp white diagonal window reflections, seam-stitched balls, geometric rugs) — no noisy watercolor or film-grain overlays.
- **Alignment:** Position wall-mounted/against-wall objects flush against the inner wall face (`wallPos ± WALL_T / 2`), and keep **anchors, colliders, stand spots, and nearby decorative props** in sync so nothing overlaps or floats.

---

## 6. Matching Flat-Vector UI Chrome & Signage
- Style panels, toolbars, buttons, modals, tooltips, and floating 3D labels with **solid flat fills**, **clean Slate-Blue borders (`2px solid #5A6B9C`)**, and **solid Slate-Blue offset drop shadows (`2px–4px` offset, no soft blur)**.
- Frame square/rounded icon badges (brand icon, item icons, room tags) with crisp white inner borders (`border: 2px solid #FFFFFF`) and Slate-Blue offset shadows.
- Frame 3D wall art/posters/signage the same way: thick white border slab + slightly offset Slate-Blue backing slab.
- Keep all HUD bars compact and cleanly balanced around the 3D stage at `1366×768`.

---

## 7. Static Lively Scene — Zero Ambient Animation
- Make the world feel alive through **rich static composition and props**, **not** constant idle motion.
- Keep **still** by default: no drifting smoke/clouds, no idle avatar bobbing, no pulsing rings, no bobbing marker arrows, no blinking lights.
- Keep **only user-triggered motion**: avatar walking, openable doors/hinges, drag/teleport pop & burst FX, and smooth camera glides on view switches or `Find`.

---

## 8. Performance & Verification Checklist
1. **Cleanliness:** Reuse materials via cache (`vectorMat(color)` without per-instance option objects when flat solid) and edge geometries via `WeakMap`. Strip unused gradient/sheen options from migrated models.
2. **Syntax & repo check:**
   ```bash
   node --check <path/to/app/script.js>
   npm run check
   ```
3. **Functional + Idle-Stillness check (headless Chromium / Playwright):**
   - Zero console errors and zero page errors.
   - All views, moods, item/room counts, and interactive flows pass.
   - **Idle stillness:** Compare two canvas screenshots taken `~1000ms` apart right after initial load with no input — confirm bit-for-bit identical bytes (`Buffer.compare(a, b) === 0`).
4. **Close-up visual audit:**
   - Capture overview shots (`Dollhouse`, floor slices, `Full`) **and** zoomed close-ups of every major zone.
   - Verify no Z-fighting/slab overlap, no wall gaps or floating props, no overlapping anchor items (e.g., lamp vs. object on a nightstand), readable open-front shelves, and crisp subtle outlines.
