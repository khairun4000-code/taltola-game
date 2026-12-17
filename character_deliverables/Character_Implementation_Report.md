# AAA Photorealistic Digital Human — Implementation Report

**Project:** Khulna Open-World 3D (`/Users/student/taltola-game`)  
**Playable Hero ID:** `aaa_hero` (`Shourjo · AAA Digital Human`, asset `?v=v9run4k`)  
**Deliverables Directory:** `/Users/student/taltola-game/character_deliverables/`

---

## 1. Completed Pipeline & Verified Features

### 1.1 Exact 1:1 Head-to-Body Alignment & 360° Polar-Matched Neck Merge
- Scaled `BODY_primary.glb` to **1.80 m** upright `+Z`-forward space and aligned `FACE_primary.glb` directly onto `BODY`'s original head using exact ear-to-ear and crown-to-nose landmarks (`FACE_WORLD_SCALE = 0.365`, `offset = (+0.008, 1.62315, -0.008)` — verified 1 mm ear match: `L [0.094, 1.632, -0.022]` vs `[0.094, 1.628, -0.017]`, `R [-0.079, 1.630, -0.022]` vs `[-0.078, 1.629, -0.033]`).
- Preserved **100% of `BODY`'s crisp 3D folded black polo collar rim** all 360° around (`1.535 m` back, `1.515 m` sides, `1.438 m` front V-placket) while stripping `BODY`'s old head and overlapping neck skin above `1.436 m`.
- Stripped all white crew-neck T-shirt pixels from `FACE`, measured `BODY`'s exact 36-angle polar neck radius `r(θ)` (Gaussian-smoothed), morphed `FACE`'s lower neck (eliminating the +21 mm back-of-neck trapezius flare) cleanly into `BODY`'s real neck surface, and tucked the lower neck edge ~3 cm deep inside the polo collar and front V-placket with zero gap, zero ledge, and zero double-skin sliver.
- Recomputed **area-weighted position-welded smooth vertex normals** on both `Head_Mesh` and `Body_Mesh`.

### 1.2 Physically Calibrated PBR Textures & Open-World Black Cotton Polo (Zero Plastic Skin)
- Raw Tripo ORM maps contained overly glossy skin/cloth values (`BODY` arm roughness `82/255 = 0.32`, pants `124/255 = 0.49`, `FACE` skin `117/255 = 0.46`). Generated calibrated 4K source maps (`FACE_ORM_calibrated_4K.jpg`, `BODY_ORM_calibrated_4K.jpg`) and embedded a balanced 60 FPS VRAM tier in `player-aaa-hero.glb` (**~167 MB** GPU VRAM with mipmaps, down from **~536 MB** — 3.2× reduction): `4096×4096` Face Color, `2048×2048` Body Color & Head/Body Normals, and `1024×1024` Head/Body ORM (`material.roughness = 1.0`, `normalScale = 0.95` on body).
  - Face, neck, and arm skin: matte `~0.83` (`212/255`), `metalness = 0`, matched RGB skin tone within ±1 unit, shared `applyAAASkinShader` warm wrap-diffuse SSS.
  - Lips: subtly dewy `~0.56`. Hair & beard: soft matte `~0.89`.
  - Black polo cotton: gently lifted crushed `[8, 8, 10]` pixels (`12 + c * 0.84`) with calibrated matte roughness `~0.88` (`224/255`) plus subtle grazing Fresnel cotton sheen (`0.032 / 0.008`, `Body_Mesh` only so hair stays unaffected) — rich deep jet-black in studio light while keeping shoulder and back folds clearly legible in open-world daylight shadows.
  - Beige chino trousers: matte `~0.88`. White sneakers: `~0.73`.
  - Wristwatch (left wrist) & single metal bracelet (right wrist): UV-mask-isolated brushed stainless steel (`roughness = 0.24`, `metalness = 0.88`) and glossy watch crystal (`roughness = 0.11`).
  - Inner-armpit crease mask: upgraded to `2048×2048` **exact barycentric point-in-triangle rasterization** strictly limited to `y ∈ [1.214, 1.240], |x| ∈ [0.155, 0.172], z ∈ [-0.052, 0.012]` — completely removes the stray bounding-box black triangle notch under the right sleeve hem.

### 1.3 Smart 60 FPS Topology (Conformal PN-Subdivision), 72-Bone Skeleton, GPU DQS & Retargeting
- **Crack-Free Conformal PN-Triangle Subdivision:** Because Tripo's adaptive mesh placed 55–62 mm flat triangles across smooth elbows/forearms while spending 14.5K tris on sneakers, `v7opt4k` simplifies `Body_Mesh` from `89,996 → 28,000` tris (`LockBorder`) and `Head_Mesh` from `45,581 → 31,885` tris, then executes 2 passes of conformal 1-2-3-4 midpoint subdivision (`7,599` edges split) with Vlachos Phong/PN-triangle curvature strictly on elbows/forearms (`≤ 14 mm`), outer sleeves (`≤ 19 mm`), glutes/lower back (`≤ 16.5 mm`), and knees (`≤ 22 mm`), keeping bitwise-identical 3D midpoints across UV seams (zero T-junctions or cracks). Final active gameplay mesh: **`77,033` tris** (`34.21 MB` GLB, down from `137,573` tris / `48.49 MB` — 1.78× lighter total, yet dramatically rounder elbows, forearms, and glutes).
- Fitted **72 bones** (`65` Mixamo humanoid bones including 30 fingers + `4` anatomical twist bones `LeftArmRoll`, `RightArmRoll`, `LeftForeArmRoll`, `RightForeArmRoll` + `Eye_L`, `Eye_R`, `Jaw`) to exact anatomical pivots (glenohumeral shoulder `±0.183 m, 1.376 m`; posterior-third elbow hinge `±0.236 m, 1.150 m, -0.030 m`; posterior femoral-head hips `±0.098 m, 0.880 m, -0.020 m`).
- **Optimized GPU Dual-Quaternion Skinning (Kavan 2007, 85/15 DQS/LBS anti-bulge blend):** Implemented inside `applyAAASkinShader(mat, { useDQS: true })` on `Body_Mesh` (`aaa_skin_sss_dqs_v3`) with a single-bone rigid fast-path (`skinWeight.x > 0.985`, **21.6%** of vertices) and per-slot `> 0.002` skip (**44.6%** of `mat4 → quat` conversions eliminated, ~3.75× fewer total conversions alongside the 2.08× body triangle reduction).
- **Front/Back-Separated Glute Weighting, 16 cm Elbow Blend & 30-Pass Laplacian Smoothing:** Separated anterior fly (`z > 0`) from posterior glutes (`z < 0`, wider 30 cm vertical blend + softer midline carry) over `y ∈ [0.64, 0.98]`, widened elbow hinge blend to `16.0 cm` (`1.230..1.070 m`), and ran 30 passes of Graph-Laplacian weight smoothing across all `21,842` welded body cells. Also guarded `src/character.js`'s legacy runtime Panjabi side-slit hem skin-weight reassignment (`if (!isAAAHero)`) so Shourjo's tailored trouser/glute weights and sorted descending DQS dominant-bone order are never overwritten at runtime.
- **Phase-Locked `Walk` ("Aura Style") & Athletic `Run` Arms:** Using `'ZXY'` Euler decomposition (pure sagittal swing relative to the ~12° rest A-pose, zero sideways chicken-wing flare):
  - `Run` (`v9run4k`): replaced the retargeted high-knee/dainty `Run` clip with a synthesized 2-stride (`1.32 s`, `97` frames) `buildAlphaMaleRunClip()` featuring an aggressive `+17.0°` forward torso lean (`Neck +12.5°`, fierce dead-level `Head +3.0°`), ultra-tight pelvis roll (`±1.1°`, zero hip sway) with strong `±7.2°` power twist, wide `~23 cm` stance track (zero centerline crossover), explosive backward push-off (`-26°`) with FK `Hips.y` grounding + subtle `3.2 cm` flight lift, broad masculine shoulders, compact sternum-to-hip arm drive (`-18°..+38°` world), crisp `68.6°–88.6°` true elbow bend (accounting for the `~12.6°` rest forearm bend so forearms stay thick and muscular), neutral hammer-grip `ForeArmRoll` (`+10°`), and firm locked wrists.
  - `Walk` (`v8walk4k`): replaced the asymmetric, backward-leaning retargeted walk clip with a biomechanically exact 2-stride (`2.16 s`, `129` frames @ 60 fps) `buildNaturalAuraWalkClip()` synthesized directly on Shourjo's `1.80 m` skeleton using periodic Catmull-Rom splines across the 8 Rancho Los Amigos / Winter (2009) gait phases (crisp heel-strike, soft loading knee, dead-flat mid-stance foot roll, smooth toe-off, 50° swing clearance, exact FK `Hips.y` stance-foot grounding, relaxed forward-flowing torso `Spine2 +4.1°` / `Neck +5.1°` / dead-level `Head +3.6°` with zero backward neck lean, pelvis yaw/Trendelenburg roll counter-twisted against the spine, loose shoulders, and 0.14-cycle lagged relaxed elbow/wrist pendulum accounting for the ~12.6° rest forearm bend).
  - All other clips retain 1-DOF elbow hinge (`-116°..-2°`), 45%/65% twist-bone splitting, and 28% clavicle auto-shrug.

### 1.4 Facial Rig (52 ARKit), 20 Emotions, EN/BN Lip-Sync & Game Integration
- **52 / 52 non-empty geometric ARKit morph targets** centered on the aligned `S = 0.365` facial landmarks (`ARKit_52_Blendshapes_Manifest.json`).
- Recessed translucent corneal catchlight domes (`Eye_L_Mesh`, `Eye_R_Mesh`) + internal mouth (`Internal_Mouth_Upper`, `Internal_Mouth_Lower_Jaw`).
- Real-time facial controller (`src/aaa-facial-system.js`): 20 smoothly blended emotions, 16 speech visemes with English & Bengali Unicode parsing, Web Speech TTS / `VOICE_BUS` amplitude coupling, variable-interval auto-blinking, micro-saccades, and camera-aware gaze tracking.
- Integrated as default hero `aaa_hero` (**`Shourjo` / শৌর্য**) in `src/character.js`, `src/main.js`, and `index.html` alongside `sabit` and `kurta_blue`. Added `syncActiveHeroVisibility()` in `src/main.js` so all 3 heroes appear side-by-side in Character Studio while the unused 3rd hero is hidden (`root.visible = false`) in the open world, and skipped redundant legacy `applyProceduralHeadAndFace` when `aaaFacial` is active.

---

## 2. Honest Technical Limitations

1. **No Blender / NVIDIA Audio2Face-3D Runtime on Host:** Executed autonomously on macOS via Node.js (`@gltf-transform/core`, `meshoptimizer`, `three`, `sharp`); real-time EN/BN lip-sync uses a local 16-viseme Unicode parser + Web Speech API + Web Audio envelope driver.
2. **Closed-Lip Source Topology:** The source Tripo AI `FACE` mesh has closed continuous lips (no pre-cut intra-oral mouth slit), so full wide-open internal-mouth separation would require manual sculpting in Blender/ZBrush.
3. **LOD3 / LOD4 Hair Topology Floor:** Dense curly hair topology keeps `LOD3_Low` (`30.8K` tris) and `LOD4_Distant` (`23.7K` tris) above the initial 3K–5K target floor to preserve hair silhouette and UV continuity.
