# AAA Photorealistic Digital Human — Performance Report

**Project:** Khulna Open-World 3D (`/Users/student/taltola-game`)  
**Engine:** Three.js (WebGL2, ACES Filmic Tone Mapping, PMREM IBL, PCFSoft Shadows)  
**Character Asset:** `Character_GameReady_Rigged.glb` → `public/assets/player-aaa-hero.glb` (`v5final4k`)  
**Date:** 2026-12-16

---

## 1. Polygon & File Size Budget Across All Tiers

| Asset / LOD Tier | Head Triangles | Body Triangles | Total Triangles | File Size | Texture Resolution |
|---|---:|---:|---:|---:|---|
| Original Raw `FACE_primary.glb` (Backup) | 3,987,642 | — | 3,987,642 | 39.15 MB | 4096×4096 (Color, ORM, NormalGL) |
| Original Raw `BODY_primary.glb` (Backup) | — | 4,998,558 | 4,998,558 | 33.44 MB | 4096×4096 (Color, ORM, NormalGL) |
| `Character_Master_HighPoly.glb` | 179,942 | 199,999 | 379,941 | 18.07 MB | 4K Albedo + 2K Normal/ORM |
| `Character_LOD_Assets/LOD0_Ultra.glb` | 84,924 | 89,996 | 174,920 | 12.01 MB | 4K Albedo + 2K Normal/ORM |
| `Character_LOD_Assets/LOD1_High.glb` | 45,581 | 51,998 | 97,579 | 9.64 MB | 4K Albedo + 2K Normal/ORM |
| **`Character_GameReady_Rigged.glb` (Active Gameplay)** | **45,581** | **51,998** (+1,996 Eyes/Mouth) | **99,575** | **45.69 MB** | **Calibrated Native 4K (4096×4096) Albedo, Normal & ORM** |
| `Character_LOD_Assets/LOD2_Medium.glb` | 21,996 | 23,999 | 45,995 | 5.14 MB | 2K PBR Maps |
| `Character_LOD_Assets/LOD3_Low.glb` | 21,327 | 9,499 | 30,826 | 1.88 MB | 1K Albedo |
| `Character_LOD_Assets/LOD4_Distant.glb` | 21,345 | 2,399 | 23,744 | 1.35 MB | 512px Albedo |

*Note:* `Character_GameReady_Rigged.glb` (`45.69 MB`) contains 6 native 4096×4096 PBR maps, 99,575 skinned triangles, 68 joints with 36 animation clips, and **52 non-empty geometric ARKit morph targets** on `Head_Mesh`. Simplification was executed without `LockBorder` so hidden neck-cut micro-triangles do not starve visible facial/neck/polo geometry.

---

## 2. Runtime GPU / CPU Efficiency & Observed Frame Rate

- **Observed Live Character Studio FPS (3 side-by-side heroes rendered simultaneously on user's Mac at `http://localhost:5189/?studio=1`):** **44–57 FPS** (with `Arafat (AAA)`, `Sabit`, and `Huzzatullah` active together).
- **Draw Calls (Character Alone):** 6 skinned draw calls (`Head_Mesh`, `Body_Mesh`, `Eye_L_Mesh`, `Eye_R_Mesh`, `Internal_Mouth_Upper`, `Internal_Mouth_Lower_Jaw`).
- **GPU Skinning & Morph Targets:** Hardware 4-bone GPU skinning (`68` joints) + WebGL2 `DataArrayTexture` morph target evaluation (`52` ARKit blendshapes evaluated on GPU).
- **Skin Shader Cost:** Lightweight single-pass warm dermal wrap-diffuse SSS (`applyAAASkinShader`) applied to both `Head_Mesh` and `Body_Mesh` using calibrated 1:1 4K ORM maps (`roughnessFactor = 1.0`).
