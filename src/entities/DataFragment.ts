import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Rare Data Fragment collectible (worth 50 pts and tracked per-level).
 */
export class DataFragment extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.Body;

  collected = false;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.fragment);
    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setDepth(DEPTH.items + 1);
    this.body.setAllowGravity(false);
    this.body.setImmovable(true);
    this.body.setSize(20, 20);
    this.body.setOffset(3, 3);

    scene.groups.fragments.add(this);

    scene.tweens.add({
      targets: this,
      y: y - 5,
      scale: 1.1,
      duration: 850,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  collect(): boolean {
    if (this.collected) return false;
    this.collected = true;
    this.body.enable = false;
    this.scene.tweens.killTweensOf(this);
    this.scene.tweens.add({
      targets: this,
      y: this.y - 24,
      alpha: 0,
      scale: 1.9,
      angle: 90,
      duration: 280,
      onComplete: () => this.destroy(),
    });
    return true;
  }
}
