import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TUNING } from '@/config/physics';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { PLAYER_ANIM, Player } from '@/entities/Player';
import { audio } from '@/systems/AudioManager';
import { input } from '@/systems/InputManager';
import type { GameScene } from '@/scenes/GameScene';

export interface PlayerSpec {
  texture: string;
  body: { width: number; height: number; offsetX: number; offsetY: number };
  anims: {
    idle: number[];
    run: number[];
    jump: number[];
    fall: number[];
    hurt: number[];
  };
  runFrameRate: number;
}

export const PLAYER_SPEC: PlayerSpec = {
  texture: 'hero',
  body: { width: 16, height: 24, offsetX: 8, offsetY: 5 },
  anims: {
    idle: [0],
    run: [1, 2, 3, 4],
    jump: [5],
    fall: [6],
    hurt: [7],
  },
  runFrameRate: 12,
};

/**
 * Upgraded Signal-Runner hero with:
 *  - Phase Dash (Shift / X / K): horizontal burst with afterimages & mid-air recharge
 *  - Wall Slide & Wall Jump: cling to vertical walls and kick off them
 *  - Squash & Stretch + Dust puffs for responsive platformer feel
 */
export class DecodifyHero extends Player {
  private dashReady = true;
  private dashUntil = 0;
  private dashCooldownUntil = 0;
  private dashDir = 1;
  private nextGhostAt = 0;

  private wasOnGround = false;
  private lastWallDir = 0;
  private wallCoyoteUntil = 0;
  private wallJumpLockUntil = 0;
  private nextSlideDustAt = 0;

  get isDashing(): boolean {
    return this.scene.time.now < this.dashUntil;
  }

  override refreshDash(): void {
    // Full recharge: clear the remaining cooldown so springs, stomps,
    // wall slides/jumps and Dash Orbs truly refund Phase Dash.
    this.dashCooldownUntil = 0;
    if (!this.dashReady) {
      this.dashReady = true;
      bus.emit('dash:changed', { ready: true });
    }
  }

  private setDashReady(ready: boolean): void {
    if (this.dashReady === ready) return;
    this.dashReady = ready;
    bus.emit('dash:changed', { ready });
  }

  override update(time: number, delta: number): void {
    if (this.dead) return;

    const onGround = this.body.blocked.down;

    // Landing feel
    if (onGround && !this.wasOnGround) {
      audio.playLand();
      this.squash(1.2, 0.82);
      this.spawnDust(this.x, this.body.bottom, 4, 0xdbe7ff);
    }
    this.wasOnGround = onGround;

    // Refill dash on ground (only once any active dash + cooldown has elapsed)
    if (onGround && time >= this.dashUntil && time >= this.dashCooldownUntil) {
      this.setDashReady(true);
    }

    // Trigger Phase Dash
    if (
      input.consumeDash() &&
      this.dashReady &&
      time >= this.dashCooldownUntil &&
      time >= this.dashUntil
    ) {
      const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      this.dashDir = moveDir !== 0 ? moveDir : this.direction;
      this.dashUntil = time + TUNING.dashMs;
      // `dashCooldownMs` is the minimum interval between dash starts.
      this.dashCooldownUntil = time + TUNING.dashCooldownMs;
      this.setDashReady(false);
      this.setFacing(this.dashDir);

      this.body.setAllowGravity(false);
      this.body.setMaxVelocity(TUNING.dashSpeed * 1.1, TUNING.maxFall);
      this.body.setVelocity(this.dashDir * TUNING.dashSpeed, 0);
      this.squash(1.28, 0.78);
      this.setTint(0x67e8f9);
      audio.playDash();
      this.spawnDust(this.x, this.y, 7, 0x38bdf8);
      this.nextGhostAt = 0;
      return;
    }

    // Active Phase Dash frame
    if (time < this.dashUntil) {
      this.body.setAllowGravity(false);
      this.body.setMaxVelocity(TUNING.dashSpeed * 1.1, TUNING.maxFall);
      this.body.setVelocity(this.dashDir * TUNING.dashSpeed, 0);
      this.play(PLAYER_ANIM.jump, true);

      if (time >= this.nextGhostAt) {
        this.nextGhostAt = time + 32;
        this.spawnAfterimage();
      }
      return;
    }

    // Dash just ended: restore gravity & bleed speed smoothly
    if (!this.body.allowGravity) {
      this.body.setAllowGravity(true);
      this.clearTint();
      this.body.setVelocityX(
        this.dashDir * Math.min(TUNING.maxRun, Math.abs(this.body.velocity.x)),
      );
    }

    // Wall detection for Wall Slide & Wall Jump
    const wallLeft = this.body.blocked.left;
    const wallRight = this.body.blocked.right;
    const wallDir = wallLeft ? -1 : wallRight ? 1 : 0;

    if (!onGround && wallDir !== 0) {
      this.lastWallDir = wallDir;
      this.wallCoyoteUntil = time + 120;
      // Pressing into the wall while falling activates wall-slide
      const pressingIntoWall = (wallDir === -1 && input.left) || (wallDir === 1 && input.right);
      if (pressingIntoWall && this.body.velocity.y > 0) {
        this.body.setVelocityY(Math.min(this.body.velocity.y, TUNING.wallSlideSpeed));
        this.refreshDash(); // Wall-slide refunds Phase Dash
        if (time >= this.nextSlideDustAt) {
          this.nextSlideDustAt = time + 90;
          this.spawnDust(this.x + wallDir * 9, this.y, 2, 0xbae6fd);
        }
      }
    }

    // Preserve velocity briefly right after a wall kick so player doesn't instantly stick back
    if (time < this.wallJumpLockUntil) {
      const savedVx = this.body.velocity.x;
      super.update(time, delta);
      this.body.setVelocityX(savedVx);
      return;
    }

    super.update(time, delta);
  }

  protected override tryAirJump(time = 0): boolean {
    const wallLeft = this.body.blocked.left;
    const wallRight = this.body.blocked.right;
    const activeWall = wallLeft
      ? -1
      : wallRight
        ? 1
        : time <= this.wallCoyoteUntil
          ? this.lastWallDir
          : 0;

    if (activeWall === 0) return false;

    const kickDir = -activeWall;
    this.body.setVelocity(kickDir * TUNING.wallJumpX, -TUNING.wallJumpY);
    this.setFacing(kickDir);
    this.wallCoyoteUntil = 0;
    this.wallJumpLockUntil = time + 130;
    this.refreshDash(); // Wall-kick refunds Phase Dash
    audio.playJump(true);
    this.onJumpEffect(true);
    this.spawnDust(this.x + activeWall * 8, this.y, 5, 0x7ef2d0);
    return true;
  }

  protected override onJumpEffect(isWall: boolean): void {
    this.squash(0.82, 1.22);
    if (!isWall) {
      this.spawnDust(this.x, this.body.bottom, 4, 0xf1f5f9);
    }
  }

  override hurt(fromX: number, time: number): boolean {
    // Phase Dash gives brief dash-through protection against normal contact damage if dashing?
    // Keep hazard damage fair: dashing shouldn't bypass spikes, but can dodge enemies cleanly!
    const ok = super.hurt(fromX, time);
    if (ok) {
      this.dashUntil = 0;
      this.body.setAllowGravity(true);
      this.squash(1.25, 0.78);
    }
    return ok;
  }

  private squash(sx: number, sy: number): void {
    this.scene.tweens.killTweensOf(this);
    this.setScale(sx, sy);
    this.scene.tweens.add({
      targets: this,
      scaleX: 1,
      scaleY: 1,
      duration: 140,
      ease: 'Quad.easeOut',
    });
  }

  private spawnAfterimage(): void {
    const ghost = this.scene.add
      .sprite(this.x, this.y, this.texture.key, this.frame.name)
      .setFlipX(this.flipX)
      .setDepth(DEPTH.player - 1)
      .setTint(0x38bdf8)
      .setAlpha(0.55);

    this.scene.tweens.add({
      targets: ghost,
      alpha: 0,
      scaleX: 0.85,
      scaleY: 0.85,
      duration: 180,
      onComplete: () => ghost.destroy(),
    });
  }

  private spawnDust(x: number, y: number, count: number, tint: number): void {
    if (!this.scene.textures.exists(TEX.particle)) return;
    const emitter = this.scene.add.particles(x, y, TEX.particle, {
      speed: { min: 25, max: 95 },
      angle: { min: 200, max: 340 },
      lifespan: 260,
      gravityY: 200,
      scale: { start: 0.65, end: 0 },
      alpha: { start: 0.85, end: 0 },
      tint,
      emitting: false,
    });
    emitter.setDepth(DEPTH.effects);
    emitter.explode(count);
    this.scene.time.delayedCall(350, () => emitter.destroy());
  }
}

export function createPlayer(scene: GameScene, x: number, y: number): Player {
  return new DecodifyHero(scene, x, y, PLAYER_SPEC);
}
