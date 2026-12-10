import { TEX } from '@/core/textures';
import { Enemy } from '@/entities/Enemy';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Armored Charger Bot: patrols like a Walker, but when it spots the player on
 * the same floor it telegraphs briefly and lunges forward at high speed.
 */
export class Charger extends Enemy {
  private dir = -1;
  private mode: 'patrol' | 'windup' | 'charge' | 'recover' = 'patrol';
  private modeUntil = 0;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.charger, 0);
    this.body.setSize(24, 24);
    this.body.setOffset(4, 8);
    this.speed = 55;
    this.points = 200;
    this.play('charger-roll');
    scene.groups.enemies.add(this);
  }

  protected tick(time: number, _delta: number): void {
    const scene = this.scene as GameScene;
    const level = scene.level;
    const player = scene.player;

    if (this.body.blocked.left) this.dir = 1;
    if (this.body.blocked.right) this.dir = -1;

    // Ledge turnaround helper
    const atLedge = (() => {
      if (!level || !this.body.blocked.down) return false;
      const aheadX = this.x + this.dir * (this.body.halfWidth + 4);
      const footY = this.body.bottom + 4;
      return !level.isSolidAt(aheadX, footY);
    })();

    if (atLedge) {
      this.dir *= -1;
      if (this.mode === 'charge') {
        this.mode = 'recover';
        this.modeUntil = time + 450;
      }
    }

    if (this.mode === 'patrol') {
      this.clearTint();
      this.setVelocityX(this.dir * this.speed);

      if (player && !player.dead) {
        const dx = player.x - this.x;
        const dy = Math.abs(player.y - this.y);
        if (dy < 36 && Math.abs(dx) < 220 && Math.sign(dx || this.dir) === this.dir) {
          this.mode = 'windup';
          this.modeUntil = time + 360;
          this.setVelocityX(0);
          this.setTint(0xfacc15);
        }
      }
    } else if (this.mode === 'windup') {
      this.setVelocityX(0);
      if (time >= this.modeUntil) {
        this.mode = 'charge';
        this.modeUntil = time + 650;
        this.setTint(0xff6b6b);
      }
    } else if (this.mode === 'charge') {
      this.setVelocityX(this.dir * 235);
      if (time >= this.modeUntil) {
        this.mode = 'recover';
        this.modeUntil = time + 500;
        this.clearTint();
      }
    } else {
      this.setVelocityX(0);
      if (time >= this.modeUntil) {
        this.mode = 'patrol';
      }
    }

    this.setFlipX(this.dir > 0);
  }
}
