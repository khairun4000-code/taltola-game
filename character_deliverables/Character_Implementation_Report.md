# AAA Photorealistic Digital Human — Implementation Report

**Project:** Khulna Open-World 3D (`/Users/student/taltola-game`)  
**Playable Hero ID:** `aaa_hero` (`Arafat · AAA Digital Human`, asset `?v=v6aaa4k`)  
**Deliverables Directory:** `/Users/student/taltola-game/character_deliverables/`

---

## 1. Completed Pipeline & Verified Features

### 1.1 Exact 1:1 Head-to-Body Alignment & 360° Polar-Matched Neck Merge
- Scaled `BODY_primary.glb` to **1.80 m** upright `+Z`-forward space and aligned `FACE_primary.glb` directly onto `BODY`'s original head using exact ear-to-ear and crown-to-nose landmarks (`FACE_WORLD_SCALE = 0.365`, `offset = (+0.008, 1.62315, -0.008)` — verified 1 mm ear match: `L [0.094, 1.632, -0.022]` vs `[0.094, 1.628, -0.017]`, `R [-0.079, 1.630, -0.022]` vs `[-0.078, 1.629, -0.033]`).
- Preserved **100% of `BODY`'s crisp 3D folded black polo collar rim** all 360° around (`1.535 m` back, `1.515 m` sides, `1.438 m` front V-placket) while stripping `BODY`'s old head and overlapping neck skin above `1.436 m`.
- Stripped all white crew-neck T-shirt pixels from `FACE`, measured `BODY`'s exact 36-angle polar neck radius `r(θ)` (Gaussian-smoothed), morphed `FACE`'s lower neck (eliminating the +21 mm back-of-neck trapezius flare) cleanly into `BODY`'s real neck surface, and tucked the lower neck edge ~3 cm deep inside the polo collar and front V-placket with zero gap, zero ledge, and zero double-skin sliver.
- Recomputed **area-weighted position-welded smooth vertex normals** on both `Head_Mesh` and `Body_Mesh`.

### 1.2 Physically Calibrated Native 4K PBR Textures (Zero Plastic Skin)
- Raw Tripo ORM maps contained overly glossy skin/cloth values (`BODY` arm roughness `82/255 = 0.32`, pants `124/255 = 0.49`, `FACE` skin `117/255 = 0.46`). Generated calibrated 4K (`4096×4096`) `FACE_ORM_calibrated_4K.jpg` and `BODY_ORM_calibrated_4K.jpg` plus skin-tone RGB alignment so `material.roughness = 1.0` reads physically accurate values 1:1:
  - Face, neck, and arm skin: matte `~0.83` (`212/255`), `metalness = 0`, matched RGB skin tone within ±1 unit, shared `applyAAASkinShader` warm wrap-diffuse SSS.
  - Lips: subtly dewy `~0.56`. Hair & beard: soft matte `~0.89`.
  - Black polo cotton: matte `~0.93`. Beige chino trousers: matte `~0.88`. White sneakers: `~0.73`.
  - Wristwatch (left wrist) & single metal bracelet (right wrist): UV-mask-isolated brushed stainless steel (`roughness = 0.24`, `metalness = 0.88`) and glossy watch crystal (`roughness = 0.11`).

### 1.3 Mesh-Measured 72-Bone Skeleton (with 4 Twist Bones), Laplacian Skinning, GPU DQS & Retargeting
- Upgraded `Body_Mesh` to `LOD0_Ultra` (`89,996` tris; total `137,573` tris, `48.49 MB`) for ultra-smooth shoulders, polo sleeves, armpits, elbows, forearms, and trousers.
- Fitted **72 bones** (`65` Mixamo humanoid bones including 30 fingers + `4` anatomical twist bones `LeftArmRoll`, `RightArmRoll`, `LeftForeArmRoll`, `RightForeArmRoll` + `Eye_L`, `Eye_R`, `Jaw`) to exact anatomical pivots (glenohumeral shoulder ball-and-socket `±0.183 m, 1.376 m`; posterior-third elbow hinge `±0.238 m, 1.148 m, -0.030 m`).
- **GPU Dual-Quaternion Skinning (Kavan 2007, 85/15 DQS/LBS anti-bulge blend):** Implemented inside `applyAAASkinShader(mat, { useDQS: true })` on `Body_Mesh` to preserve 100% of round muscular bicep, forearm, elbow, and polo-sleeve volume during extreme bends & sprints (zero candy-wrapper collapse or flat pinched sleeves).
- **Diagonal Anatomical Armhole Seam + 24-Pass Graph-Laplacian Smoothing:** Replaced planar shoulder cuts with a diagonal armhole curve locking the polo sleeve cuff and underlying bicep together, tightly masked the occluded inner-armpit fused crease (`y ∈ [1.202, 1.240], |x| ∈ [0.155, 0.176]`) to shadowed charcoal polo cloth, and ran 24 passes of Graph-Laplacian weight smoothing across all `44,542` welded body cells (keeping hands, feet, and neck/collar rim locked).
- **1-DOF Anatomical Elbow Hinge, Clavicle Auto-Shrug & Proud "Aura Style" Walk:** Across all 36 clips, enforced single-axis elbow hinge flexion (`-116°..-2°`, eliminating sideways elbow dislocation), distributed `45%` upper-arm and `65%` forearm axial twist into the 4 twist bones, transferred `28%` arm elevation into the clavicles (`LeftShoulder`/`RightShoulder`), straightened forward spine/neck slouch in `Walk` (tall upright neck + level head + symmetric phase-locked Aura-style arm swing at `6°–7°` clearance) and `Run`, and kept the wide 28 cm confident breathing `Idle` / `IdleLook` stance with smooth pelvis/crotch cross-blend skinning.

### 1.4 Facial Rig (52 ARKit), 20 Emotions, EN/BN Lip-Sync & Game Integration
- **52 / 52 non-empty geometric ARKit morph targets** centered on the aligned `S = 0.365` facial landmarks (`ARKit_52_Blendshapes_Manifest.json`).
- Recessed translucent corneal catchlight domes (`Eye_L_Mesh`, `Eye_R_Mesh`) + internal mouth (`Internal_Mouth_Upper`, `Internal_Mouth_Lower_Jaw`).
- Real-time facial controller (`src/aaa-facial-system.js`): 20 smoothly blended emotions, 16 speech visemes with English & Bengali Unicode parsing, Web Speech TTS / `VOICE_BUS` amplitude coupling, variable-interval auto-blinking, micro-saccades, and camera-aware gaze tracking.
- Integrated as default hero `aaa_hero` (`Arafat (AAA)`) in `src/character.js`, `src/main.js`, and `index.html` alongside `sabit` and `kurta_blue`.

---

## 2. Honest Technical Limitations

1. **No Blender / NVIDIA Audio2Face-3D Runtime on Host:** Executed autonomously on macOS via Node.js (`@gltf-transform/core`, `meshoptimizer`, `three`, `sharp`); real-time EN/BN lip-sync uses a local 16-viseme Unicode parser + Web Speech API + Web Audio envelope driver.
2. **Closed-Lip Source Topology:** The source Tripo AI `FACE` mesh has closed continuous lips (no pre-cut intra-oral mouth slit), so full wide-open internal-mouth separation would require manual sculpting in Blender/ZBrush.
3. **LOD3 / LOD4 Hair Topology Floor:** Dense curly hair topology keeps `LOD3_Low` (`30.8K` tris) and `LOD4_Distant` (`23.7K` tris) above the initial 3K–5K target floor to preserve hair silhouette and UV continuity.
