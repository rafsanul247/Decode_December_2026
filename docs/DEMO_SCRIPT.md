# Decodify — Tight 4-Minute Demo Video Script

**Target:** 4:00 total. **Style:** screen recording + clear voiceover or burned-in captions. **Audio:** in-game procedural SFX/BGM on; mouse cursor kept out of UI. **Repo shown:** `Decodify_Starter`. **One-time setup:** `npm install`, `npx playwright install chromium`, `npm run check`, then `npm run dev`.

**Exact on-screen labels:** Title `DECODIFY`; levels `1-1 First Steps`, `1-2 The Toolkit`, `1-3 Phase Crossing`, `2-1 Firewall Ascent`, `2-2 Pulse Matrix`, `2-3 Core Decryption`; custom mechanic `Phase Dash`; custom entities `DataFragment`, `CipherKey`, `LockedGate`, `SignalSwitch`, `PhaseBlock`, `Checkpoint`, `DashOrb`, `PulseLaser`, `Drone`, `Charger`.

---

## 0:00–1:45 — Gameplay (45%)

### 0:00–0:08 · Hook, title, controls

- **Video:** Boot `npm run dev`, press `ENTER`; show `DECODIFY` / “signal-runner edition”; `Level Select`.
- **Voiceover:** “Decodify is a six-sector, two-world precision platformer. One original Signal-Runner hero, Phase Dash, Wall Slide / Wall Jump, Cipher Keys, Firewall Gates, Signal Switches, Phase Bridges, Pulse Lasers, checkpoints, original enemies, procedural sound, and optional AI.”
- **Show keys:** `A/D` or arrows move; `Space`/`Z`/`W`/`Up` jump; `Shift`/`X`/`K` **Phase Dash**; `S` drop; `H` Oracle; `M` mute; `ESC`/`P` pause; `R` restart; `~` tuning. `U` unlock-all + `G` AI Remix on Level Select. Touch controls on coarse-pointer devices.

### 0:08–0:24 · `1-1 First Steps`

- **Video:** Run, collect coins, full-hold jump a gap, **stomp** a Walker from above, collect spring-launched coins, reach goal.
- **Voiceover:** “World 1 starts with responsive acceleration, variable-height jumps, coyote time + jump buffer, squash-and-stretch, combo coin pitch, stomp bounce + hitstop, score popups.”
- **Proof:** stomp frame shows hitstop + particle burst; result screen shows coins/score/time; `ENTER` would advance, `R` retries.

### 0:24–0:40 · `1-2 The Toolkit`

- **Video:** Trigger `Spring`; ride `MovingPlatform` across the chasm; collect coins on one-way ledges; avoid spikes + Walkers; talk to Keeper; reach goal.
- **Voiceover:** “Springs add vertical burst; moving platforms preserve rider motion; one-way ledges; spike hazards; Keeper NPC lines; per-level best score.”

### 0:40–0:58 · `1-3 Phase Crossing`

- **Video:** Cross first chasm; grab `orb.dash`; **Phase Dash** across wide gaps; chain `orb.dash` + `orb.dash`; stomp `Drone`; collect 3 `DataFragment`s; touch `Checkpoint`; defeat Walker/Drone; reach goal. Show `DASH READY` → `DASH …` → `DASH READY`; `KEY` not relevant here.
- **Voiceover:** “Phase Dash is horizontal, hitstop-free burst with afterimages; temporary contact protection; air-dash recharge on ground, wall-slide, wall-kick, spring, stomp, Dash Orb; accurate cooldown badge; Data Fragments worth 50; checkpoint preserves respawn.”

### 0:58–1:18 · `2-1 Firewall Ascent`

- **Video:** Wall-slide down shaft; **wall-jump** up; collect `CipherKey`; collect fragments; take checkpoint; Phase Dash/spring over spike+pit; dodge `Charger` windup + `Drone`; approach `LockedGate` locked flash + `LOCKED (Need Key)`, then unlock `GATE DECODED!`; reach goal.
- **Voiceover:** “World 2 · Cipher Vault. Hold into a wall while falling to slide; kick up with Jump. Cipher Keys shatter Firewall Gates; locked contact flashes + warns; Armored Chargers telegraph yellow then lunge; Sentinel Drones patrol.”

### 1:18–1:32 · `2-2 Pulse Matrix`

- **Video:** Flip `switch.pulse` channel `a`; cross `block.phase` channel `a`; use `PulseLaser` **idle → yellow `warn` → red `fire`** timing; use `DashOrb`; flip switch `b`; cross Phase Bridges; collect `CipherKey` + fragments; checkpoint; `Charger` + `Drone`; `LockedGate`; goal.
- **Voiceover:** “Dual-channel Signal Switches toggle matching Phase Bridges. Laser telegraphs are unmistakable: dim idle, yellow warning before lethal fire, then reset. Wait for idle/fire windows; never mistake yellow for safe.”

### 1:32–1:45 · `2-3 Core Decryption` + meta

- **Video:** Combine wall-jumps, Phase Dash chains, switches `a` + `b`, two `CipherKey`s, two `LockedGate`s, `PulseLaser`s, `DashOrb` chains, `Drone` + `Charger`, checkpoints, fragments; `R` restart vs checkpoint respawn; `ESC` pause; `M`.
- **Voiceover:** “Finale layers every verb. Results preserve best coins/score/fragments/fastest clear; next-level unlocks; pause restart/quit; `R` clears checkpoint + restarts; `R` twice on Title erases save. `U` lets judges test every level; `G` builds a custom remix.”

---

## 1:45–3:00 — Code / Architecture (35%)

### 1:45–1:55 · Boot + scenes + TypeScript

- **Video:** `src/main.ts`, `src/scenes/BootScene.ts`, `src/config/game.ts`, `src/config/physics.ts`, `src/config/theme.ts`.
- **Voiceover:** “Phaser 3 + TypeScript + Vite. `BootScene` builds procedural textures; `PreloadScene`; `TitleScene`; `LevelSelectScene`; `GameScene`; `HudScene`; `PauseScene`; `ResultScene`. `Decodify` identity is preserved in `package.json`, `index.html`, `README.md`, title. No external runtime assets.”

### 1:55–2:10 · Hero: Phase Dash + Wall mechanics

- **Video:** `src/content/player.ts`, `src/entities/Player.ts`, `src/systems/InputManager.ts`, `src/config/physics.ts`.
- **Voiceover:** “`DecodifyHero extends Player`. Base controller: acceleration, max run, variable jump, coyote, buffer, knockback, invulnerability, stomp/spring. `DecodifyHero` adds `dashReady`, `dashUntil`, `dashCooldownUntil`, `dashDir`, `dashSpeed`, `dashMs`, `dashCooldownMs`, cyan afterimages, `refreshDash`, `wallCoyoteUntil`, `lastWallDir`, `wallSlideSpeed`, `tryAirJump`, `wallJumpX`, `wallJumpY`. Shift/X/K; Space/Z/W/Up.”

### 2:10–2:25 · Custom entities + registry

- **Video:** `src/entities/`, `src/content/index.ts`, `src/core/Registry.ts`, `src/core/EventBus.ts`.
- **Voiceover:** “Original `DataFragment`, `CipherKey`, `LockedGate`, `SignalSwitch`, `PhaseBlock`, `Checkpoint`, `DashOrb`, `PulseLaser`, `Drone`, `Charger`; starter `Walker`, `Spring`, `Spikes`, `MovingPlatform`, `Goal`, `Npc`. Factories registered by type; level JSON stays data; event bus emits `dash:changed`, `keys:changed`, `fragments:changed`, `checkpoint:activated`, `level:complete`, `toast`.”

### 2:25–2:35 · Levels + validation + progression

- **Video:** `src/levels/world1/1-1.json` … `2-3.json`, `src/levels/worlds.ts`, `src/systems/LevelManager.ts`, `src/utils/validateLevel.ts`, `scripts/validate-levels.ts`.
- **Voiceover:** “Six validated rectangular ASCII maps; legend `#` solid, `=` oneway, `^` spike, `S` spring; tile spawns; per-level hints/themes; `npm run validate`. Runtime `registerLevel`; `getLevel`; `nextLevel`. `U` `SaveManager.unlockAll(...)`; `G`.”

### 2:35–2:47 · GameScene interactions + checkpoint + score + restarts

- **Video:** `src/scenes/GameScene.ts`, `src/systems/GameState.ts`, `src/systems/SaveManager.ts`.
- **Voiceover:** “Arcade colliders/overlaps; coins `+10`; Data Fragments `+50`; Cipher Keys `+25`; stomps/enemy points; LockedGate consumes key; switch toggles matching PhaseBlocks; Checkpoint stores world respawn; DashOrb recharge + micro-boost; Spring; Pulse Laser + spike kill; pit kill; lives; hitstop; safe `physics.world.resume`; camera shake/flash/particles/floating text; speedrun timer. `SaveManager` `localStorage` `decodify.save.v1`; unlocked + best + `recordBest`, `unlockAll`, corrupt-save guards. R1–R7 checks.”

### 2:47–3:00 · UI + audio + verification

- **Video:** `HudScene`, `PauseScene`, `ResultScene`, `Button`, `TouchControls`, `AudioManager`, `tests/unit`, `tests/e2e`, `scripts/verify-submission.ts`.
- **Voiceover:** “Crisp HUD: coins/score/fragments/keys/lives/timer/level, `DASH READY` / `DASH …`, mute, pause; clear toasts; pause + result keybinds; responsive touch. `AudioManager` original Web Audio SFX + BGM, no audio files, safe no-op. `npm run check`: identity, secret scan, validate, typecheck, Vitest, build. Expanded Playwright E2E + unit tests; Playwright Chromium.”

---

## 3:00–3:40 — Live AI + Disconnected Offline Fallback Proof (20% AI proof)

### 3:00–3:08 · What AI can and cannot do

- **Video:** `src/ai/client.ts`, `src/ai/oracle.ts`, `src/ai/levelGenerator.ts`, `.env.example`, `docs/AI.md`, `.gitignore`.
- **Voiceover:** “Optional `+15%`. `ask`, `askJson`, `askLines`. OpenAI-compatible `/v1/chat/completions`. `VITE_AI_BASE_URL`, `VITE_AI_API_KEY`, `VITE_AI_MODEL`; FreeLLMAPI or any compatible gateway. `VITE_AI_BASE_URL=/llm/v1`, `VITE_AI_MODEL=auto`, `FREELLMAPI_URL=http://localhost:3001`; Vite `/llm` proxy. `.env.local` ignored; no keys in `src`; keys never exposed in prompts or logs.”

### 3:08–3:18 · Three real AI features

- **Voiceover:** “1) NPC dialogue: on level start `enhanceLevelNpcs`, context level + deaths, exactly 3 short lines, `Npc.setLines`, authored fallback. 2) `H` adaptive hints `requestAdaptiveHint`, max 18 words, context deaths/keys/hint, curated `FALLBACK_HINTS`, source shown `AI Oracle` vs `Oracle (offline)`. 3) `G` `generateRemixLevel`: `48x15` `LevelDef`, known legend + entities + goal + pickups + checkpoint + enemies, `validateLevel`, one automatic retry, `buildFallbackRemixLevel` seeded deterministic validated output, `registerLevel`, start `ai-remix`.”

### 3:18–3:30 · **LIVE AI**

- **Terminal:** FreeLLMAPI on `http://localhost:3001`, key only in FreeLLMAPI + `.env.local`, restart `npm run dev`.
- **Video:** Start a level → NPC lines react to level/deaths; press `H` → `AI Oracle`; press `G` → `AI Stage validated! Launching...`; show generated map + goal + hint; press `H` in custom stage.
- **Voiceover:** “This is live when a gateway answers. Requests are asynchronous; gameplay never awaits; scene checks `sys.isActive` / `npc.active`; malformed/prose/ragged JSON rejected; invalid map retried once; no hallucinated tile/entity trusted.”

### 3:30–3:40 · **DISCONNECTED OFFLINE FALLBACK PROOF**

- **Terminal:** Stop FreeLLMAPI (or point `FREELLMAPI_URL` / `VITE_AI_BASE_URL` at `http://localhost:3001` + `/llm/v1` with no server; restart dev server if env changed).
- **Video:** Keep playing; press `H`; press `G`; enter level with NPC. Show `Oracle (offline): ...`; `Offline mode: launching procedural fallback stage!`; authored NPC lines; validated `ai-remix`; `validateLevel`; `npm run test:e2e` + unit tests with `fetch` rejected / unconfigured / malformed. Show `git status`: no `.env.local`, no `node_modules`, no keys.
- **Voiceover:** “Disconnected: `fetch` rejects / 502 / timeout / empty / invalid → `null`. No unhandled rejections. `G` still launches. `H` still tips. NPCs remain. Movement, pause, restart, completion, save all work. If nothing is configured, **no request is made at all**; pure offline is silent. `ask` resolves `null`, never rejects.”

---

## 3:40–4:00 — Closing Pitch (10%)

- **Video:** Title `DECODIFY`, level grid, custom mechanic reel, result + `U`, `git diff`, `npm run check` exit `0`, `npm run test:e2e`, clean `git status`.
- **Voiceover (tight):** “Decodify turns a starter into an original Signal-Runner: six handcrafted sectors across two worlds, Phase Dash + wall traversal, Cipher puzzles, timed Pulse Lasers, original Drone + Armored Charger, checkpoint runs, score/fragments/speedruns, responsive UI + procedural audio. Code is clean TypeScript, registry-driven levels, validated saves, reliable hitstop/restarts. AI enriches NPCs, hints, and remix stages but is never a gate: validated output, one retry, deterministic offline fallbacks, no keys, no stalls. `R1` name + `U` judge shortcut intact; `R2` full playthrough; `R3` six new/reworked levels; `R4` custom mechanics + entities; `R5` juice/feedback; `R6` README; `R7` clean `npm run check` + this 4-minute demo. One command verifies; one key unlocks; offline still plays.”
- **Final frame:** `npm run check` → `[PASS] All submission checks passed.` + `10 passed` E2E (or current test count) + repo link + `Decodify`.

---

## Spoken claim checklist (must match repo exactly)

- Coins: `+10`; Data Fragments: `+50`; Cipher Keys: `+25`; enemy points: Walker `100`, Drone `150`, Charger `200`.
- Phase Dash controls: `Shift`, `X`, `K`; Jump: `Space`, `Z`, `W`, `Up`.
- No Phase Dash in `1-1`; first Phase Dash in `1-3`; Cipher Key/Firewall in `2-1`; dual switches in `2-2`; finale in `2-3`.
- `1-1` has no checkpoint/fragment; `1-2` has no DataFragment; don't claim otherwise.
- Pulse Laser phases in code: `idle` (45%), `warn` yellow (20%), `fire` (35%); default period `2600ms`; **yellow `warn` occurs before lethal `fire`**; yellow telegraph rendered + tint; beam disabled until `fire`.
- LockedGate `flashLocked` throttled `1200ms`, floating `LOCKED (Need Key)`, `GATE DECODED!`; body disabled + tween on `unlock`.
- Checkpoint respawn preserved across death retries; `R` explicitly clears checkpoint; `gameState` per-level resets; save bests persist.
- `SaveManager` key `decodify.save.v1`; `U` unlocks all `WORLDS` ids + `save.unlockAll`, not just `1-1`.
- `G` custom stage id `ai-remix`, `48x15`, `source: 'ai' | 'fallback'`; status `AI Stage validated! Launching...` vs `Offline mode: launching procedural fallback stage!`.
- `H` fallback source `'fallback'`; displayed prefix `Oracle (offline):`; `source==='ai'` displayed `AI Oracle:`.
- Unit tests: `tests/unit`; E2E: `tests/e2e/smoke.spec.ts`; gate: `npm run check`; on Windows `npm.cmd`.
