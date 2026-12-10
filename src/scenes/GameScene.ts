import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { TUNING } from '@/config/physics';
import { resolveTheme } from '@/config/theme';
import { createBackground } from '@/core/background';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { createPlayer } from '@/content/player';
import type { Checkpoint } from '@/entities/Checkpoint';
import type { CipherKey } from '@/entities/CipherKey';
import type { Coin } from '@/entities/Coin';
import type { DashOrb } from '@/entities/DashOrb';
import type { DataFragment } from '@/entities/DataFragment';
import type { Enemy } from '@/entities/Enemy';
import type { LockedGate } from '@/entities/LockedGate';
import type { MovingPlatform } from '@/entities/MovingPlatform';
import type { Npc } from '@/entities/Npc';
import type { PhaseBlock } from '@/entities/PhaseBlock';
import type { Player } from '@/entities/Player';
import type { SignalSwitch } from '@/entities/SignalSwitch';
import type { Spring } from '@/entities/Spring';
import { getLevel, nextLevel } from '@/levels/worlds';
import { enhanceLevelNpcs, requestAdaptiveHint } from '@/ai/oracle';
import { audio } from '@/systems/AudioManager';
import { gameState } from '@/systems/GameState';
import { input } from '@/systems/InputManager';
import { LevelManager } from '@/systems/LevelManager';
import { save } from '@/systems/SaveManager';
import { TuningPanel } from '@/ui/TuningPanel';
import type { LevelDef, RunResult } from '@/types';

export interface WorldGroups {
  coins: Phaser.Physics.Arcade.Group;
  fragments: Phaser.Physics.Arcade.Group;
  keys: Phaser.Physics.Arcade.Group;
  gates: Phaser.Physics.Arcade.StaticGroup;
  checkpoints: Phaser.Physics.Arcade.StaticGroup;
  dashOrbs: Phaser.Physics.Arcade.StaticGroup;
  switches: Phaser.Physics.Arcade.StaticGroup;
  phaseBlocks: Phaser.Physics.Arcade.StaticGroup;
  enemies: Phaser.Physics.Arcade.Group;
  npcs: Phaser.Physics.Arcade.StaticGroup;
  springs: Phaser.Physics.Arcade.StaticGroup;
  hazards: Phaser.Physics.Arcade.StaticGroup;
  platforms: Phaser.Physics.Arcade.Group;
}

interface GameSceneData {
  levelId?: string;
}

/**
 * The level scene: builds the world, owns the player, and resolves every
 * interaction (collect, stomp, hurt, bounce, gates, switches, checkpoints, finish).
 */
export class GameScene extends Phaser.Scene {
  groups!: WorldGroups;
  level!: LevelManager;
  player!: Player;
  levelDef!: LevelDef;

  private finished = false;
  private dying = false;
  private tuning?: TuningPanel;
  private platformPrev = new Map<MovingPlatform, { x: number; y: number }>();
  private coinCombo = 0;
  private lastCoinAt = 0;
  private hitstopActive = false;

  constructor() {
    super(SCENES.GAME);
  }

  create(data: GameSceneData): void {
    const levelId = data.levelId ?? gameState.currentLevelId;
    const def = getLevel(levelId);
    if (!def) {
      this.scene.start(SCENES.LEVEL_SELECT);
      return;
    }

    this.levelDef = def;
    this.finished = false;
    this.dying = false;
    this.hitstopActive = false;
    this.coinCombo = 0;
    this.lastCoinAt = 0;
    this.platformPrev.clear();
    gameState.startLevel(def.id);
    input.clearTransient();

    this.physics.world.gravity.y = TUNING.gravity;
    this.physics.world.resume();

    const theme = resolveTheme(def.theme);
    createBackground(this, theme, (def.map[0]?.length ?? 0) * GAME.TILE_SIZE);

    this.groups = {
      coins: this.physics.add.group({ allowGravity: false }),
      fragments: this.physics.add.group({ allowGravity: false }),
      keys: this.physics.add.group({ allowGravity: false }),
      gates: this.physics.add.staticGroup(),
      checkpoints: this.physics.add.staticGroup(),
      dashOrbs: this.physics.add.staticGroup(),
      switches: this.physics.add.staticGroup(),
      phaseBlocks: this.physics.add.staticGroup(),
      enemies: this.physics.add.group(),
      npcs: this.physics.add.staticGroup(),
      springs: this.physics.add.staticGroup(),
      hazards: this.physics.add.staticGroup(),
      platforms: this.physics.add.group({ allowGravity: false }),
    };

    this.level = new LevelManager(this, def);
    this.level.build();

    gameState.configureLevelTargets(
      this.groups.fragments.getLength(),
      this.groups.gates.getLength(),
    );

    const startSpawn = this.level.tileToWorld(def.playerStart.x, def.playerStart.y);
    const spawn = gameState.checkpoint ?? startSpawn;
    this.player = createPlayer(this, spawn.x, spawn.y);

    // Highlight already-activated checkpoint on respawn
    if (gameState.checkpoint) {
      for (const child of this.groups.checkpoints.getChildren()) {
        const cp = child as Checkpoint;
        if (Math.hypot(cp.x - gameState.checkpoint.x, cp.y - gameState.checkpoint.y) < 32) {
          cp.activate();
        }
      }
    }

    this.setupCamera();
    this.setupCollisions();

    // HUD is a parallel scene so it never scrolls or fades with the camera.
    this.scene.launch(SCENES.HUD, { levelId: def.id });
    this.scene.bringToTop(SCENES.HUD);

    bus.emit('level:started', {
      levelId: def.id,
      name: def.name,
      hint: def.hint,
      lives: gameState.lives,
      coins: gameState.coins,
      score: gameState.score,
      totalFragments: gameState.totalLevelFragments,
      requiredKeys: gameState.requiredKeys,
    });

    audio.startMusic();
    this.bindKeys();

    // Optional AI Track: asynchronously enrich NPC dialogue (falls back to JSON lines when offline)
    const npcs = this.groups.npcs.getChildren() as Npc[];
    enhanceLevelNpcs(npcs, def, gameState.deaths);

    this.events.once('shutdown', () => {
      this.scene.stop(SCENES.HUD);
      this.tuning?.destroy();
      this.tuning = undefined;
    });
  }

  override update(time: number, delta: number): void {
    if (!this.level || !this.player) return;

    this.physics.world.gravity.y = TUNING.gravity;

    if (this.finished || this.dying || this.hitstopActive) return;

    gameState.elapsedMs += delta;
    this.player.update(time, delta);
    this.carryRiders();

    if (this.player.y > this.level.heightPx + 120) this.killPlayer();
  }

  /* ------------------------------------------------------------- setup */

  private setupCamera(): void {
    const cam = this.cameras.main;
    cam.setBounds(0, 0, this.level.widthPx, Math.max(this.level.heightPx, GAME.HEIGHT));
    cam.startFollow(this.player, true, 0.14, 0.14);
    cam.setDeadzone(150, 90);
    cam.fadeIn(220, 0, 0, 0);
  }

  private setupCollisions(): void {
    this.physics.add.collider(this.player, this.level.solids);
    this.physics.add.collider(this.player, this.level.oneways);
    this.physics.add.collider(this.player, this.groups.platforms);
    this.physics.add.collider(this.player, this.groups.phaseBlocks);
    this.physics.add.collider(this.player, this.groups.gates, (_p, object) => {
      this.handleGate(object as LockedGate);
    });

    this.physics.add.collider(this.groups.enemies, this.level.solids);
    this.physics.add.collider(this.groups.enemies, this.level.oneways);
    this.physics.add.collider(this.groups.enemies, this.groups.platforms);
    this.physics.add.collider(this.groups.enemies, this.groups.phaseBlocks);
    this.physics.add.collider(this.groups.enemies, this.groups.gates);
    this.physics.add.collider(this.groups.enemies, this.groups.enemies);

    this.physics.add.overlap(this.player, this.groups.coins, (_p, object) => {
      this.handleCoin(object as Coin);
    });

    this.physics.add.overlap(this.player, this.groups.fragments, (_p, object) => {
      this.handleFragment(object as DataFragment);
    });

    this.physics.add.overlap(this.player, this.groups.keys, (_p, object) => {
      this.handleKey(object as CipherKey);
    });

    this.physics.add.overlap(this.player, this.groups.checkpoints, (_p, object) => {
      this.handleCheckpoint(object as Checkpoint);
    });

    this.physics.add.overlap(this.player, this.groups.dashOrbs, (_p, object) => {
      this.handleDashOrb(object as DashOrb);
    });

    this.physics.add.overlap(this.player, this.groups.switches, (_p, object) => {
      this.handleSwitch(object as SignalSwitch);
    });

    this.physics.add.overlap(this.player, this.groups.enemies, (_p, object) => {
      this.handleEnemy(object as Enemy);
    });

    this.physics.add.overlap(this.player, this.groups.hazards, () => {
      this.killPlayer();
    });

    this.physics.add.overlap(this.player, this.groups.springs, (_p, object) => {
      this.handleSpring(object as Spring);
    });

    this.physics.add.overlap(this.player, this.groups.npcs, (_p, object) => {
      (object as Npc).talk(this.time.now);
    });

    if (this.level.goal) {
      this.physics.add.overlap(this.player, this.level.goal, () => {
        this.completeLevel();
      });
    }
  }

  private bindKeys(): void {
    this.input.keyboard?.on('keydown-ESC', () => this.pauseGame());
    this.input.keyboard?.on('keydown-P', () => this.pauseGame());
    this.input.keyboard?.on('keydown-R', () => {
      if (!this.finished) {
        gameState.clearCheckpoint();
        this.scene.restart({ levelId: this.levelDef.id });
      }
    });
    this.input.keyboard?.on('keydown-M', () => {
      const muted = audio.toggleMute();
      bus.emit('toast', { text: muted ? 'Audio muted (M to unmute)' : 'Audio enabled' });
    });
    this.input.keyboard?.on('keydown-H', () => {
      void this.showOracleHint();
    });
    this.input.keyboard?.on('keydown-BACKTICK', () => {
      if (!this.tuning) this.tuning = new TuningPanel(this);
      this.tuning.toggle();
    });
  }

  private async showOracleHint(): Promise<void> {
    try {
      bus.emit('toast', { text: 'Oracle scanning sector...' });
      const result = await requestAdaptiveHint(this.levelDef, gameState.deaths, gameState.keys);
      if (!this.sys.isActive() || this.finished) return;
      const prefix = result.source === 'ai' ? 'AI Oracle: ' : 'Oracle (offline): ';
      bus.emit('toast', { text: prefix + result.text });
    } catch {
      // Oracle hints are optional; any failure falls back to silence + curated tips.
      if (!this.sys.isActive() || this.finished) return;
      const pool = [this.levelDef.hint ?? 'Use Shift or X to Phase Dash across gaps.'];
      bus.emit('toast', { text: 'Oracle (offline): ' + pool[0] });
    }
  }

  /* ------------------------------------------------------- interaction */

  private handleCoin(coin: Coin): void {
    if (!coin.collect()) return;
    if (this.time.now - this.lastCoinAt < 900) {
      this.coinCombo = Math.min(8, this.coinCombo + 1);
    } else {
      this.coinCombo = 0;
    }
    this.lastCoinAt = this.time.now;
    audio.playCoin(this.coinCombo);
    gameState.addCoin();
    this.burst(coin.x, coin.y, 0xffd166, 6);
    this.floatingText(coin.x, coin.y - 10, '+10', '#ffe9a8');
  }

  private handleFragment(fragment: DataFragment): void {
    if (!fragment.collect()) return;
    audio.playFragment();
    gameState.addFragment();
    this.burst(fragment.x, fragment.y, 0x5eead4, 14);
    this.floatingText(fragment.x, fragment.y - 14, '+50 FRAGMENT', '#5eead4');
    this.hitstop(35);
  }

  private handleKey(key: CipherKey): void {
    if (!key.collect()) return;
    audio.playKey();
    gameState.addKey();
    this.burst(key.x, key.y, 0x38bdf8, 12);
    this.floatingText(key.x, key.y - 14, 'CIPHER KEY!', '#38bdf8');
  }

  private handleGate(gate: LockedGate): void {
    if (gate.unlocked) return;
    if (gameState.useKey()) {
      gate.unlock();
      audio.playUnlock();
      this.burst(gate.x, gate.y, 0x7ef2d0, 16);
      this.floatingText(gate.x, gate.y - 24, 'GATE DECODED!', '#7ef2d0');
      this.hitstop(45);
      return;
    }
    if (gate.flashLocked(this.time.now)) {
      this.floatingText(gate.x, gate.y - 24, 'LOCKED (Need Key)', '#ffb4b4');
    }
  }

  private handleCheckpoint(cp: Checkpoint): void {
    if (!cp.activate()) return;
    if (gameState.setCheckpoint(cp.x, cp.y)) {
      audio.playCheckpoint();
      this.burst(cp.x, cp.y - 12, 0x7ef2d0, 12);
      this.floatingText(cp.x, cp.y - 28, 'CHECKPOINT', '#7ef2d0');
    }
  }

  private handleDashOrb(orb: DashOrb): void {
    if (!orb.trigger(this.time.now)) return;
    this.player.refreshDash();
    if (this.player.body.velocity.y > -120) {
      this.player.body.setVelocityY(-230);
    }
    audio.playOrb();
    this.burst(orb.x, orb.y, 0x06b6d4, 10);
    this.floatingText(orb.x, orb.y - 14, 'DASH READY', '#67e8f9');
  }

  private handleSwitch(sw: SignalSwitch): void {
    if (!sw.trigger(this.time.now)) return;
    audio.playSwitch();
    for (const child of this.groups.phaseBlocks.getChildren()) {
      const block = child as PhaseBlock;
      if (block.channel === sw.channel) block.toggle();
    }
    this.burst(sw.x, sw.y, sw.channel === 'b' ? 0x38bdf8 : 0xc084fc, 8);
    this.floatingText(sw.x, sw.y - 16, 'SIGNAL FLIP', '#e9d5ff');
  }

  private handleEnemy(enemy: Enemy): void {
    if (!enemy.alive) return;

    const player = this.player;
    const stomping = player.body.velocity.y > 40 && player.body.bottom <= enemy.body.top + 18;

    if (stomping) {
      enemy.kill();
      player.bounce();
      gameState.addScore(enemy.points);
      this.burst(enemy.x, enemy.y, 0x9a6cff, 10);
      this.floatingText(enemy.x, enemy.y - 12, `+${enemy.points}`, '#e9d5ff');
      this.cameras.main.shake(70, 0.0035);
      this.hitstop(40);
      return;
    }

    // Phase Dash lets the hero slip safely past enemies without taking contact damage.
    if ((player as { isDashing?: boolean }).isDashing) {
      return;
    }

    if (!player.hurt(enemy.x, this.time.now)) return;
    this.burst(player.x, player.y, 0xff6b6b, 6);
    this.cameras.main.shake(90, 0.0045);
    if (!gameState.loseLife()) this.gameOver();
  }

  private handleSpring(spring: Spring): void {
    const player = this.player;
    if (player.body.velocity.y < -50 || !spring.canTrigger()) return;
    spring.trigger();
    player.springBounce();
    this.burst(spring.x, spring.y - 8, 0xff8ba5, 6);
  }

  /* ------------------------------------------------------------- state */

  private killPlayer(): void {
    if (this.dying || this.finished) return;
    this.dying = true;
    this.hitstopActive = false;
    this.physics.world.resume();

    this.player.kill();
    const alive = gameState.loseLife();
    this.cameras.main.shake(140, 0.009);

    this.time.delayedCall(780, () => {
      if (alive) this.scene.restart({ levelId: this.levelDef.id });
      else this.gameOver();
    });
  }

  private gameOver(): void {
    if (this.finished) return;
    this.hitstopActive = false;
    this.physics.world.resume();
    audio.playGameOver();
    this.time.delayedCall(120, () => this.finishRun('gameover'));
  }

  private completeLevel(): void {
    if (this.finished || this.dying) return;
    this.finished = true;
    this.hitstopActive = false;
    this.physics.world.resume();

    this.player.body.setVelocity(0, 0);
    this.player.body.enable = false;
    audio.playComplete();

    const elapsedMs = Math.round(gameState.elapsedMs);

    save.recordBest(this.levelDef.id, {
      coins: gameState.levelCoins,
      score: gameState.score,
      fragments: gameState.levelFragments,
      bestTimeMs: elapsedMs,
    });

    const next = nextLevel(this.levelDef.id);
    if (next) save.unlock(next.id);

    bus.emit('level:complete', {
      levelId: this.levelDef.id,
      coins: gameState.levelCoins,
      score: gameState.score,
      lives: gameState.lives,
      elapsedMs,
      fragments: gameState.levelFragments,
      totalFragments: gameState.totalLevelFragments,
    });

    this.burst(this.player.x, this.player.y - 24, 0x7ef2d0, 22);
    this.cameras.main.flash(180, 255, 255, 255);

    this.time.delayedCall(550, () => this.finishRun('complete'));
  }

  private finishRun(outcome: RunResult['outcome']): void {
    if (this.finished && outcome === 'gameover') return;
    this.finished = true;
    this.hitstopActive = false;
    this.physics.world.resume();

    const result: RunResult = {
      outcome,
      levelId: this.levelDef.id,
      coins: gameState.coins,
      score: gameState.score,
      lives: outcome === 'gameover' ? 0 : gameState.lives,
      elapsedMs: Math.round(gameState.elapsedMs),
      fragments: gameState.levelFragments,
      totalFragments: gameState.totalLevelFragments,
      deaths: gameState.deaths,
    };

    this.scene.stop(SCENES.HUD);
    this.scene.start(SCENES.RESULT, result);
  }

  private pauseGame(): void {
    if (this.finished || this.dying) return;
    this.scene.pause();
    this.scene.launch(SCENES.PAUSE, { levelId: this.levelDef.id });
  }

  /* -------------------------------------------------------- platform ride */

  private carryRiders(): void {
    const body = this.player.body;
    const seen = new Set<MovingPlatform>();

    for (const child of this.groups.platforms.getChildren()) {
      const platform = child as MovingPlatform;
      const platformBody = platform.body;
      if (!platformBody || !platformBody.enable) continue;

      seen.add(platform);
      const prev = this.platformPrev.get(platform);
      const dx = prev ? platform.x - prev.x : 0;
      const dy = prev ? platform.y - prev.y : 0;
      this.platformPrev.set(platform, { x: platform.x, y: platform.y });
      if (dx === 0 && dy === 0) continue;

      if (!body.blocked.down) continue;
      if (Math.abs(body.bottom - platformBody.top) > 8) continue;
      if (body.right <= platformBody.left || body.left >= platformBody.right) continue;

      this.player.x += dx;
      this.player.y += dy;
    }

    for (const platform of this.platformPrev.keys()) {
      if (!seen.has(platform)) this.platformPrev.delete(platform);
    }
  }

  /* ------------------------------------------------------------ effects */

  private hitstop(durationMs: number): void {
    if (this.hitstopActive) return;
    this.hitstopActive = true;
    this.physics.world.pause();
    this.time.delayedCall(durationMs, () => {
      this.hitstopActive = false;
      // Always release physics, even if the scene was paused or shut down
      // mid-freeze; never leave the world stuck paused. Pausing/resuming
      // a paused scene still works because physics.world is independent.
      this.physics.world.resume();
    });
  }

  private floatingText(x: number, y: number, label: string, color: string): void {
    const txt = this.add
      .text(x, y, label, {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        fontStyle: 'bold',
        color,
        stroke: '#0b1220',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.effects + 1);

    this.tweens.add({
      targets: txt,
      y: y - 24,
      alpha: 0,
      duration: 620,
      ease: 'Quad.easeOut',
      onComplete: () => txt.destroy(),
    });
  }

  private burst(x: number, y: number, tint: number, quantity: number): void {
    const emitter = this.add.particles(x, y, TEX.particle, {
      speed: { min: 60, max: 190 },
      angle: { min: 200, max: 340 },
      lifespan: 420,
      gravityY: 520,
      scale: { start: 0.9, end: 0 },
      alpha: { start: 1, end: 0 },
      tint,
      emitting: false,
    });
    emitter.setDepth(DEPTH.effects);
    emitter.explode(quantity);
    this.time.delayedCall(700, () => emitter.destroy());
  }
}
