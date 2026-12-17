# Windows Antigravity Handoff — Khulna Open-World 3D (`taltola-game`)

> **Repo:** `https://github.com/khairun4000-code/taltola-game.git` (`branch: main`)  
> **Stage:** Main protagonist **Shourjo (`aaa_hero`)** is finalized (`v15hands4k` — including calibrated bike handlebar & smartphone hand placement). Next milestone starting now: **Story & Side Missions** integrated into Khulna open-world gameplay.

---

## 1. Quick Windows Setup (Before Opening Antigravity)
1. Open the repo folder on Windows (if cloning fresh: `git clone https://github.com/khairun4000-code/taltola-game.git`; if already cloned: run `get-friend-updates.bat` or `git pull --rebase origin main`).
2. Run `npm install` (first time / after dependency updates), then launch the dev server with `npm run dev` (or double-click `start-game.bat` for `http://localhost:5100/`).
3. Open **Antigravity** on that Windows repo folder and paste the handoff prompt below (or tell the agent: *"Read `WINDOWS_MISSION_HANDOFF.md` and inspect `src/main.js`, `src/character.js`, `src/gta-phone.js`, `src/police-chase.js`, and `src/health-system.js`, then help me start adding missions."*).

---

## 2. Current Verified Architecture & Key Files

- **Core Game Entry & Loop:** [src/main.js](src/main.js)
  - Quality tiers, HUD, weather/time-of-day sync, vehicle entry/exit, building interiors, Character Studio (`?studio=1`), and active actor culling (`syncActiveHeroVisibility()` hides the unused 3rd hero in the open world while showing all 3 in Studio).
  - **UI & Style:** [index.html](index.html), [src/style.css](src/style.css)
- **Main Character System (Completed & Locked):**
  - Default protagonist ID: **`aaa_hero` (`Shourjo · শৌর্য`)**, backed by `public/assets/player-aaa-hero.glb?v=v15hands4k` (`79,683` tris, `34.77 MB`, `~167 MB` GPU VRAM, `72` joints, `36` animations, `52/52` ARKit facial blendshapes, `4K` Face Color, UV-gutter-padded `2K` Body Color & Normals, `1K` ORM).
  - Controller & roster (`aaa_hero` / `Shourjo`, `sabit`, `kurta_blue`): [src/character.js](src/character.js)
  - Facial expressions, EN/BN 16-viseme lip-sync, eye gaze/blinking, GPU DQS + adaptive arm PSD shader (`aaa_skin_sss_dqs_v8`): [src/aaa-facial-system.js](src/aaa-facial-system.js)
  - ⚠️ **Do NOT overwrite or simplify `player-aaa-hero.glb` or revert `src/aaa-facial-system.js` / `src/character.js` Shourjo fixes (`isAAAHero` guards, `Walk`, `Run`, `Combo`, `PunchL`, `PunchR`, `Flex`, `solveBikeHandlebarArms`, `phonePalmFrame` / `ForeArmRoll` IK twist splitting).**
  - Standalone character QA showcase: `aaa-character-qa.html` and reports under `character_deliverables/`.
- **Existing Gameplay Systems You Can Hook Missions Into:**
  - **Vehicles & Traffic:** [src/car.js](src/car.js) (includes Bajaj Pulsar 150 Twin Disc with 6× retry/backoff GLB loading, cars, buses, trucks, custom BRTA plates via [src/brta-plate.js](src/brta-plate.js), interiors in [src/car-interior.js](src/car-interior.js), and [src/khulna-vehicles.js](src/khulna-vehicles.js)).
  - **Smartphone (`[P]` key):** [src/gta-phone.js](src/gta-phone.js) (`PHONE_CHEAT_CODES` spawner, Landmark Teleport app, Selfie Cam — natural place for a Mission Contacts / Messages app or job triggers).
  - **Police Checkpoint & Chase / Wanted System:** [src/police-chase.js](src/police-chase.js) (`createPoliceChaseSystem`, `isDocCheckOpen()`, `submitDocuments()`, `isPlayerLocked()`, wanted/pursuit phases).
  - **Player Health & Wasted/Respawn:** [src/health-system.js](src/health-system.js) (`createHealthSystem`, 100 HP, auto-regen, damage vignette, WASTED respawn, Unlimited Health setting).
  - **Special Abilities & Combat / NPCs:** [src/special-abilities.js](src/special-abilities.js), [src/autonomous-partner.js](src/autonomous-partner.js), [src/khulna-pedestrians.js](src/khulna-pedestrians.js).
  - **Khulna City Landmarks & Interiors:** [src/khulna-geo.js](src/khulna-geo.js), [src/khulna-map-ui.js](src/khulna-map-ui.js), [src/khulna-landmarks.js](src/khulna-landmarks.js), [src/hotel-royal-world.js](src/hotel-royal-world.js), [src/hotel-castle-salam.js](src/hotel-castle-salam.js), [src/hotel-city-inn.js](src/hotel-city-inn.js), [src/sk-arshan-tower.js](src/sk-arshan-tower.js), [src/khulna-police-lines.js](src/khulna-police-lines.js), [src/khan-jahan-ali-bridge.js](src/khan-jahan-ali-bridge.js), [src/gollamari-bazar.js](src/gollamari-bazar.js), [src/bangla-garage.js](src/bangla-garage.js), [src/house.js](src/house.js), etc.
- **User Rules & Preferences:**
  - Reply to the user in **natural Bengali** (matching their conversational style).
  - Keep **FPS smooth** (avoid unnecessary allocations or heavy per-frame raycasts/meshes in mission loops).
  - Always verify builds with `npm run build` and test in the live browser before claiming completion, and keep `git pull` / `git push` synced via `main`.
