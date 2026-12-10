import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Locked Firewall Gate (32x64, spans 2 vertical tiles).
 * Unlocks when the player carries at least one Cipher Key (`shard.key`).
 */
export class LockedGate extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.StaticBody;

  unlocked = false;
  lastWarnAt = 0;

  constructor(scene: GameScene, x: number, y: number) {
    // Shift up 16px so placing at floor-adjacent tile `y` spans y-1 and y cleanly
    super(scene, x, y - 16, TEX.lockedGate);
    scene.add.existing(this);
    scene.physics.add.existing(this, true);

    this.setDepth(DEPTH.platforms);
    this.body.setSize(26, 64);
    this.body.setOffset(3, 0);
    this.body.updateFromGameObject();
    scene.groups.gates.add(this);
  }

  unlock(): boolean {
    if (this.unlocked) return false;
    this.unlocked = true;
    this.body.enable = false;
    this.scene.tweens.add({
      targets: this,
      alpha: 0,
      scaleX: 1.5,
      scaleY: 0.2,
      duration: 260,
      ease: 'Quad.easeOut',
      onComplete: () => this.destroy(),
    });
    return true;
  }

  flashLocked(time: number): boolean {
    if (this.unlocked || time - this.lastWarnAt < 1200) return false;
    this.lastWarnAt = time;
    this.setTint(0xff6b6b);
    this.scene.time.delayedCall(180, () => {
      if (this.active) this.clearTint();
    });
    return true;
  }
}
