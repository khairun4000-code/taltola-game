# AAA Photorealistic Digital Human — Performance Report

**Project:** Khulna Open-World 3D (`/Users/student/taltola-game`)  
**Engine:** Three.js (WebGL2, ACES Filmic Tone Mapping, PMREM IBL, PCFSoft Shadows)  
**Character Asset:** `Character_GameReady_Rigged.glb` → `public/assets/player-aaa-hero.glb` (`v14detail4k` · `Shourjo`)  
**Date:** 2026-12-17

---

## 1. Polygon & File Size Budget Across All Tiers

| Asset / LOD Tier | Head Triangles | Body Triangles | Total Triangles | File Size | Texture Resolution |
|---|---:|---:|---:|---:|---|
| Original Raw `FACE_primary.glb` (Backup) | 3,987,642 | — | 3,987,642 | 39.15 MB | 4096×4096 (Color, ORM, NormalGL) |
| Original Raw `BODY_primary.glb` (Backup) | — | 4,998,558 | 4,998,558 | 33.44 MB | 4096×4096 (Color, ORM, NormalGL) |
| `Character_Master_HighPoly.glb` | 179,942 | 199,999 | 379,941 | 18.07 MB | 4K Albedo + 2K Normal/ORM |
| `Character_LOD_Assets/LOD0_Ultra.glb` | 84,924 | 89,996 | 174,920 | 12.01 MB | 4K Albedo + 2K Normal/ORM |
| `Character_LOD_Assets/LOD1_High.glb` | 45,581 | 51,998 | 97,579 | 9.64 MB | 4K Albedo + 2K Normal/ORM |
| **`Character_GameReady_Rigged.glb` (Active Gameplay · `v14detail4k`)** | **32,395** | **45,340** (+1,948 Eyes/Mouth) | **79,683** | **34.77 MB** | **4K Face Color, 2K Body Color (UV-gutter padded) & Normals, 1K ORM (~167 MB VRAM)** |
| `Character_LOD_Assets/LOD2_Medium.glb` | 21,996 | 23,999 | 45,995 | 5.14 MB | 2K PBR Maps |
| `Character_LOD_Assets/LOD3_Low.glb` | 21,327 | 9,499 | 30,826 | 1.88 MB | 1K Albedo |
| `Character_LOD_Assets/LOD4_Distant.glb` | 21,345 | 2,399 | 23,744 | 1.35 MB | 512px Albedo |

*Note:* `Character_GameReady_Rigged.glb` (`34.77 MB`, down from `48.49 MB` in `v6aaa4k`) contains `79,683` skinned triangles (`79,731` in the QA viewer badge including the 48-tri floor disc, down from `137,573` — **1.73× lighter**), **72 joints** with **36 animation clips**, and **52 non-empty geometric ARKit morph targets** on `Head_Mesh`. `Body_Mesh` (`45,340` tris) starts from `28,000` simplified tris (`LockBorder`) and adds 2-pass crack-free conformal PN-triangle subdivision across elbows, forearms, sleeves, chest/collar polo drape, glutes/lower back, and knees; `Head_Mesh` adds 1-pass PN refinement (`255` edges) across the front/side neck.

---

## 2. Runtime GPU / CPU Efficiency & Verified Optimizations

- **VRAM Footprint (`~536 MB → ~167 MB`, 3.2× reduction):** Retains crisp `4096×4096` face albedo (`2.49 MB` JPEG) while resizing body albedo and head/body normal maps to `2048×2048` and ORM maps to `1024×1024` (with `8×` albedo / `4×` aux anisotropy on `aaa_hero`).
- **DQS Vertex Shader Fast-Path, Adaptive Arm PSD & Zero-VRAM Micro-Pore Detail (`aaa_skin_sss_dqs_v8`):** Rigid single-bone vertices (`skinWeight.x > 0.985`, **~21.6%**) bypass quaternion/dual-quaternion conversion entirely, and per-slot `> 0.002` checks skip **~44.6%** of `mat4 → quat` conversions overall. On non-rigid bare bicep/elbow vertices (`|x| ∈ [0.168, 0.195]`, `y ∈ [1.060, 1.245]`), scalar `smoothstep` instructions keep `96%` DQS + front-crease PSD flexion swell on moderate `Run` bends (`45°–65°`) and smoothly taper outer swell and DQS (`0.96 → 0.78`) on deep `90°–115°` fight/flex bends, plus distance-faded dermal micro-pore detail (`0.45–2.4 m`) with zero extra draw calls or texture VRAM.
- **Idle Morph-Target Zero-Snap:** In `src/aaa-facial-system.js`, neutral non-speaking frames skip tiny brow noise and snap residual weights `< 0.004` to exact `0.0` so Three.js runs `0` active GPU morphs during normal walking/running (blinking and camera-aware gaze stay active).
- **Open-World Unused Hero Culling:** `syncActiveHeroVisibility()` in `src/main.js` hides the unused 3rd hero (`root.visible = false`) when `!inStudio`, eliminating wasted skinning, shadow-map passes, and hidden-actor shadow triggers while keeping all 3 visible in Character Studio.
- **Draw Calls (Character Alone):** 6 skinned draw calls (`Head_Mesh`, `Body_Mesh`, `Eye_L_Mesh`, `Eye_R_Mesh`, `Internal_Mouth_Upper`, `Internal_Mouth_Lower_Jaw`).
- **Skin & Cloth Shader Cost:** Single-pass warm dermal wrap-diffuse SSS + subtle grazing Fresnel cotton sheen (`Body_Mesh` only) using calibrated 1:1 ORM maps (`roughnessFactor = 1.0`).
- **Baseline Reference (pre-`v7opt4k`):** Live Character Studio ran at **44–57 FPS** with 3 heroes; live open world dipped to **21–30 FPS** on `v6aaa4k` (`137.5K` tris, `~536 MB` VRAM, unguarded DQS, 3rd hero visible). Re-verify live open-world FPS on the user's machine after hard-refreshing (`Cmd + Shift + R`) `http://localhost:5189/`.
