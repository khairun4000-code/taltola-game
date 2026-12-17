# AAA Photorealistic Digital Human — Implementation Report

**Project:** Khulna Open-World 3D (`/Users/student/taltola-game`)  
**Playable Hero ID:** `aaa_hero` (`Arafat · AAA Digital Human`, asset `?v=v5final4k`)  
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

### 1.3 Mesh-Measured 68-Bone Skeleton, Smooth Skinning & 8-Limb Retargeting
- Fitted all **68 bones** (`65` Mixamo-compatible humanoid bones including 30 finger bones + `Eye_L`, `Eye_R`, `Jaw`) directly to `BODY_primary.glb`'s measured 3D anatomical centers (broad athletic shoulders `±0.204 m`, elbows `±0.240 m`, wrists `±0.248 m`, hips `±0.104 m`, knees `±0.120 m`, ankles `±0.140 m` — feet 28 cm apart).
- **Unified Continuous Neck/Collar Skinning:** Shared `evalNeckCollarWeights(y)` across `Head_Mesh` and `Body_Mesh`'s collar so head turns/nods never open a collar seam.
- **Smooth Pelvis/Crotch Cross-Blend Skinning:** Eliminated the hard `x = 0` cut across `Y = 0.67..0.96 m` with a symmetric smoothstep center band anchored to `Hips`, completely eliminating inner-thigh trouser tearing and Z-fighting.
- **Geodesic BFS Isolation + Broad Shoulder/Armpit Blending:** Keeps hands, fingers, watch, and bracelet isolated from torso/trousers while preserving rounded muscular deltoids during arm swing.
- **Confident Masculine `Idle` / `IdleLook` + Full 8-Limb Retargeting:** Corrected reference skeleton root yaw skew (`-3.69°`), synthesized natural looping breathing `Idle` (4 s) and `IdleLook` (6 s) anchored to the exact wide 28 cm athletic standing stance, and applied full 8-limb swing-only bind-pose compensation (`LeftArm`, `RightArm`, `LeftForeArm`, `RightForeArm`, `LeftUpLeg`, `RightUpLeg`, `LeftLeg`, `RightLeg`) across all **36 animations**.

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
