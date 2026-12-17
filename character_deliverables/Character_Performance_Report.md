# AAA Photorealistic Digital Human — Performance Report

**Project:** Khulna Open-World 3D (`/Users/student/taltola-game`)  
**Engine:** Three.js `0.172+` (WebGL2, ACES Filmic Tone Mapping, PMREM IBL, PCFSoft Shadows)  
**Character Asset:** `Character_GameReady_Rigged.glb` → `public/assets/player-aaa-hero.glb`  
**Date:** 2026-12-16

---

## 1. Polygon & File Size Budget Across All Tiers

| Asset / LOD Tier | Head Triangles | Body Triangles | Total Triangles | File Size | Texture Resolution |
|---|---:|---:|---:|---:|---|
| Original Raw `FACE_primary.glb` (Backup) | 3,987,642 | — | 3,987,642 | 39.15 MB | 4096×4096 (Color, ORM, NormalGL) |
| Original Raw `BODY_primary.glb` (Backup) | — | 4,998,558 | 4,998,558 | 33.44 MB | 4096×4096 (Color, ORM, NormalGL) |
| `Character_Master_HighPoly.glb` | 199,972 | 179,968 | 379,940 | 17.73 MB | 4K Albedo + 2K Normal/ORM |
| `Character_LOD_Assets/LOD0_Ultra.glb` | 89,988 | 79,992 | 169,980 | 11.51 MB | 4K Albedo + 2K Normal/ORM |
| `Character_LOD_Assets/LOD1_High.glb` | 49,952 | 39,698 | 89,650 | 9.04 MB | 4K Albedo + 2K Normal/ORM |
| **`Character_GameReady_Rigged.glb` (Active Gameplay)** | **49,952** | **39,698** (+1,996 Eyes/Mouth) | **91,646** | **45.76 MB** | **Native 4K (4096×4096) Albedo, Normal & ORM** |
| `Character_LOD_Assets/LOD2_Medium.glb` | 25,416 | 19,992 | 45,408 | 4.60 MB | 2K PBR Maps |
| `Character_LOD_Assets/LOD3_Low.glb` | 18,574 | 8,800 | 27,374 | 1.67 MB | 1K PBR Maps |
| `Character_LOD_Assets/LOD4_Distant.glb` | 18,490 | 2,200 | 20,690 | 1.19 MB | 512px PBR Maps |

*Note on `Character_GameReady_Rigged.glb` file size (`45.76 MB`):* Includes 6 native 4096×4096 PBR maps (~12 MB), 91.6K skinned triangles, 68-bone skeleton with 36 full animation clips (~5 MB), and **52 non-empty geometric ARKit morph targets** on `Head_Mesh` (~28 MB).

---

## 2. Runtime GPU / CPU Efficiency

- **Draw Calls (Character Alone):** 6 skinned draw calls (`Head_Mesh`, `Body_Mesh`, `Eye_L_Mesh`, `Eye_R_Mesh`, `Internal_Mouth_Upper`, `Internal_Mouth_Lower_Jaw`).
- **GPU Skinning & Morph Targets:** Hardware GPU skinning (`68` joints, 4-bone linear blend skinning) + WebGL2 `DataArrayTexture` morph target evaluation (`52` ARKit blendshapes evaluated in vertex shader with zero CPU mesh re-upload).
- **Facial Controller CPU Cost:** `< 0.15 ms / frame` in JavaScript (`Float32Array` damped weight solver + 16-viseme EN/BN timeline lookup + 3-bone eye/jaw rotation).
- **Skin Shader Cost:** Lightweight single-pass warm dermal wrap-diffuse subsurface scattering (`onBeforeCompile` injected into `MeshStandardMaterial` `#include <dithering_fragment>`), adding `< 0.05 ms` GPU fragment cost.
- **Shadow Rendering:** Solid meshes use `shadowSide = THREE.BackSide` to eliminate grazing-angle shadow acne; eyes, teeth, gums, tongue, and cavity skip shadow casting (`castShadow = false`).
- **Target Frame Rate:** Designed for smooth 45–60 FPS on Apple Silicon / modern desktop GPUs alongside the async chunked Khulna Open-World scene.

---

## 3. Production Build Verification

- `node --check src/aaa-facial-system.js src/character.js src/main.js` — **PASS (0 syntax errors)**
- `npm run build` (`vite build`) — **PASS (140 modules transformed, 0 errors)**
- Real WebGL2 Metal GPU visual verification (`aaa-character-qa.html`) — **PASS (`91,646` rendered tris, all 4K textures loaded, zero console/WebGL errors)**
