# Decodify — Signal-Runner Edition

Decodify is a 2D Phaser 3 + TypeScript platformer built for the **Decode December: Online Preliminary Hackathon**.

Starting from the 2-level Decodify starter kit, this submission expands the game into a **6-sector, 2-world precision platformer** with **Phase Dash**, **Wall Slide & Wall Jump**, **Signal Switches & Phase Bridges**, **Cipher Keys & Firewall Gates**, **Checkpoints**, **Dash Orbs**, **Pulse Lasers**, **two original enemies** (**Sentinel Drone** and **Armored Charger**), a **zero-asset Web Audio synth & BGM engine**, and **optional AI-powered NPC dialogue, adaptive hints, and procedural Remix Stages with guaranteed offline fallbacks**.

## Quickstart

Install **Node 22.12+ LTS** (`node -v`).

```bash
npm install
npm run dev
```

On Windows PowerShell, use `npm.cmd`:

```powershell
npm.cmd install
npm.cmd run dev
npm.cmd run check
```

## Controls

| Action                                 | Keys                                     |
| :------------------------------------- | :--------------------------------------- |
| Move                                   | `A` / `D` or `Left` / `Right`            |
| Jump / Wall-Kick                       | `Space`, `W`, `Z`, or `Up`               |
| Phase Dash (new)                       | `Shift`, `X`, or `K`                     |
| Ask AI Oracle Hint (new)               | `H`                                      |
| Mute / Unmute Audio (new)              | `M`                                      |
| Pause / Resume                         | `Esc` or `P` (`Q` in Pause menu to quit) |
| Restart Level (clears checkpoint)      | `R`                                      |
| Unlock All Levels (Level Select)       | `U`                                      |
| Generate AI Remix Stage (Level Select) | `G`                                      |
| Live Physics Tuning Panel              | `~` (backtick)                           |
| Erase Saved Progress                   | `R` twice on Title screen                |

Touch devices automatically get on-screen Left, Right, Jump, and Dash (`⚡`) controls.

## Added Levels (2 Worlds, 6 Sectors)

- **World 1 · Signal Meadow**
  - `1-1` **First Steps** (Starter meadow onboarding)
  - `1-2` **The Toolkit** (Starter springs & moving platforms)
  - `1-3` **Phase Crossing** (`aurora` theme — introduces Phase Dash chasms, Dash Orbs, Sentinel Drones, Checkpoints, and 3 Data Fragments)
- **World 2 · Cipher Vault**
  - `2-1` **Firewall Ascent** (`cave` theme — vertical Wall-Jump shaft, Cipher Key, Locked Firewall Gate, Armored Chargers, and Sentinel Drones)
  - `2-2` **Pulse Matrix** (`neon` theme — dual-channel Signal Switches & Phase Bridges, cycling Pulse Lasers, Charger + Drone patrols, and Cipher Key puzzle)
  - `2-3` **Core Decryption** (`neon` theme — multi-gate finale combining Wall-Jumps, Phase Bridges, Pulse Lasers, Chargers, Drones, and aerial Dash Orb chains)

## Custom Mechanics, Entities & Audio

- **Phase Dash (`src/content/player.ts`)**: `DecodifyHero` adds a directional burst (`Shift` / `X` / `K`) with cyan afterimages, temporary enemy phase-through protection, and air-dash refresh on ground, wall-slide, spring bounce, enemy stomp, or Dash Orb pickup.
- **Wall Slide & Wall Jump (`src/content/player.ts`)**: Cling to vertical walls while holding into them to slow descent, refresh Phase Dash, and kick off into vertical climbs.
- **Custom Entities (`src/entities/`, `src/content/index.ts`)**:
  - `pickup.fragment` (`DataFragment`): Bonus diamond collectibles (50 pts, tracked per level).
  - `shard.key` (`CipherKey`) & `gate.locked` (`LockedGate`): Collect keycards to shatter 2-tile Firewall Gates.
  - `switch.pulse` (`SignalSwitch`) & `block.phase` (`PhaseBlock`): Channel-linked switches that toggle cyber bridges between solid and phased-out.
  - `checkpoint` (`Checkpoint`): Mid-level respawn beacons that preserve progress across death retries.
  - `orb.dash` (`DashOrb`): Mid-air Phase Dash refill nodes with regeneration cooldowns.
  - `hazard.laser` (`PulseLaser`): Rhythmic laser emitters with clear idle → yellow telegraph → lethal beam phases.
  - `enemy.drone` (`Drone`): Gravity-free hovering cyber drones patrolling custom `dx`/`dy` paths.
  - `enemy.charger` (`Charger`): Armored patrol bots that spot the player, telegraph yellow, and charge forward.
- **Visual Polish & Audio (`src/systems/AudioManager.ts`, `src/scenes/GameScene.ts`, `src/scenes/HudScene.ts`)**:
  - Procedural Web Audio API synthesizer for all SFX (ascending coin combo pitches, dash whoosh, wall kick, gate unlock, laser/hurt/complete fanfare) and ambient BGM (`M` mute toggle persisted in `localStorage`).
  - Hitstop freeze-frames on stomps/unlocks, squash-and-stretch tweens, dust particles, floating score popups, speedrun timer, and `neon` / `aurora` themes (`src/config/theme.ts`).

## Optional AI Track & Offline Fallback

All AI features use `src/ai/client.ts` (`ask`, `askJson`, `askLines`). An explicitly configured `VITE_AI_BASE_URL` / `VITE_AI_API_KEY` / `VITE_AI_MODEL` in `.env.local` (never committed; `/llm/v1` + `auto` are the FreeLLMAPI defaults; any OpenAI-compatible `/v1` gateway works) points at a model gateway. **When nothing is configured, no network request is made at all.** Every call returns `null`, errors are swallowed, requests are time-boxed (25 s), nothing ever awaits a model inside the game loop, no API keys are committed, and **nothing in the base game requires AI**: hand-authored levels, dialogue, and procedural fallbacks remain fully playable when a gateway is missing, slow, offline, disconnected, or returns invalid output.

1. **Dynamic NPC Dialogue & Adaptive Oracle (`src/ai/oracle.ts`)**:
   - On level start, NPCs asynchronously request context-aware 3-line dialogue reacting to the current level and death count via `Npc.setLines()`. If offline or timed out, hand-authored level JSON lines remain intact.
   - Pressing `H` during gameplay queries the AI Oracle for a concise adaptive tip, falling back immediately to curated per-level hints when offline.
2. **AI Remix Stage Generator (`src/ai/levelGenerator.ts`)**:
   - Pressing `G` (or clicking **AI Remix Stage**) on Level Select asks the gateway for a `48x15` `LevelDef` JSON validated by `validateLevel()` (with 1 automatic retry). When offline, unconfigured, or invalid, `buildFallbackRemixLevel()` deterministically builds a validated playable stage so the feature always succeeds cleanly.

Copy `.env.example` to `.env.local` and fill in `VITE_AI_BASE_URL`, `VITE_AI_API_KEY`, `VITE_AI_MODEL`, and (for the Vite dev proxy) `FREELLMAPI_URL`. `.env.local`, `.env`, `.env.*`, and `node_modules` are git-ignored; only `.env.example` (no secrets) is committed. See `docs/AI.md`.

## Asset Credits

- All visual sprites, tiles, enemies, items, and backgrounds are **100% original procedural canvas art** generated in `src/core/textures.ts` and `src/core/background.ts`.
- All sound effects and background music are **100% original procedural Web Audio synthesis** in `src/systems/AudioManager.ts`.
- No external third-party audio or image assets are required.

## Verification

Run the full pre-submission gate:

```bash
npm run check
```

This verifies the `Decodify` identity across `package.json`, `index.html`, `README.md`, and `BootScene.ts`, scans `src/` for leaked secrets, validates all 6 level JSON files, typechecks (`tsc --noEmit`), runs all Vitest unit tests, and builds `dist/`. On Windows PowerShell, `npm.cmd run check`.

End-to-end browser tests (Playwright Chromium; `npx playwright install chromium` once):

```bash
npm run test:e2e
```

They cover booting, title → level select → level flow, movement + Phase Dash, `H` Oracle fallback, completion/unlock, `U` unlock-all for every registered level, rendering all six stages, `G` custom AI-remix fallback, Pulse Laser telegraph timing, checkpoint-safe restarts, and **zero console / page errors**, all **with no AI gateway configured** (proving offline resilience).

Unit tests cover level validation, save persistence, `SaveManager.unlockAll`, best-score tracking, generated-level validation, deterministic `buildFallbackRemixLevel()`, offline AI `ask` / `askJson` / `askLines`, `requestAdaptiveHint`, `enhanceLevelNpcs`, `generateRemixLevel` malformed + disconnected + retry + fallback behavior.

## Demo Video

A tight timestamped **4-minute** recording script is in [`docs/DEMO_SCRIPT.md`](docs/DEMO_SCRIPT.md): **Gameplay 0:00–1:45 · Code/Architecture 1:45–3:00 · Live AI + Disconnected Offline Fallback 3:00–3:40 · Closing Pitch 3:40–4:00**, with exact repo features, claims, and proof commands.
