import { GAME } from '@/config/game';
import { TEX } from '@/core/textures';
import { Enemy } from '@/entities/Enemy';
import type { GameScene } from '@/scenes/GameScene';

export interface DroneOptions {
  dx?: number;
  dy?: number;
  speed?: number;
}

/**
 * Hovering Sentinel Drone enemy. Patrols along a path (default horizontal)
 * immune to gravity and stompable from above.
 */
export class Drone extends Enemy {
  private readonly startX: number;
  private readonly startY: number;
  private readonly targetX: number;
  private readonly targetY: number;
  private readonly travelDist: number;
  private progress = 0;
  private dir = 1;

  constructor(scene: GameScene, x: number, y: number, options: DroneOptions = {}) {
    super(scene, x, y, TEX.drone, 0);
    this.startX = x;
    this.startY = y;
    const dx = (options.dx ?? 4) * GAME.TILE_SIZE;
    const dy = (options.dy ?? 0) * GAME.TILE_SIZE;
    this.targetX = x + dx;
    this.targetY = y + dy;
    this.travelDist = Math.max(1, Math.hypot(dx, dy));

    this.speed = Math.max(20, options.speed ?? 85);
    this.points = 150;

    this.body.setAllowGravity(false);
    this.body.setImmovable(true);
    this.body.setSize(22, 18);
    this.body.setOffset(5, 7);
    this.play('drone-hover');
    scene.groups.enemies.add(this);
    // Re-apply allowGravity(false) after adding to physics group
    this.body.setAllowGravity(false);
    this.body.setImmovable(true);
  }

  protected tick(time: number, delta: number): void {
    const step = (this.speed * (delta / 1000)) / this.travelDist;
    this.progress += this.dir * step;
    if (this.progress >= 1) {
      this.progress = 1;
      this.dir = -1;
    } else if (this.progress <= 0) {
      this.progress = 0;
      this.dir = 1;
    }

    const nx = this.startX + (this.targetX - this.startX) * this.progress;
    const ny =
      this.startY + (this.targetY - this.startY) * this.progress + Math.sin(time * 0.006) * 4;
    this.setPosition(nx, ny);
    this.setFlipX(this.targetX < this.startX ? this.dir > 0 : this.dir < 0);
  }
}
