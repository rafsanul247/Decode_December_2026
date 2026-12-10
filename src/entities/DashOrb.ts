import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Floating Phase Orb: restores Phase Dash mid-air and gives a crisp micro-boost,
 * then regenerates after a short cooldown.
 */
export class DashOrb extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.StaticBody;

  private cooldownUntil = 0;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.dashOrb);
    scene.add.existing(this);
    scene.physics.add.existing(this, true);

    this.setDepth(DEPTH.items);
    this.body.setSize(24, 24);
    this.body.setOffset(2, 2);
    this.body.updateFromGameObject();
    scene.groups.dashOrbs.add(this);

    scene.tweens.add({
      targets: this,
      scale: 1.12,
      duration: 700,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  trigger(time: number): boolean {
    if (time < this.cooldownUntil) return false;
    this.cooldownUntil = time + 1600;
    this.setAlpha(0.28);
    this.setTint(0x64748b);

    this.scene.time.delayedCall(1600, () => {
      if (!this.active) return;
      this.setAlpha(1);
      this.clearTint();
    });
    return true;
  }
}
