import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Mid-level respawn beacon. Touching it saves your respawn position for the
 * current level attempt so hazard/pit deaths resume here instead of `playerStart`.
 */
export class Checkpoint extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.StaticBody;

  activated = false;

  constructor(scene: GameScene, x: number, y: number) {
    // 32x48 sprite anchored nicely on the tile above floor
    super(scene, x, y - 8, TEX.checkpoint);
    scene.add.existing(this);
    scene.physics.add.existing(this, true);

    this.setDepth(DEPTH.items);
    this.setTint(0x94a3b8);
    this.body.setSize(24, 44);
    this.body.setOffset(4, 4);
    this.body.updateFromGameObject();
    scene.groups.checkpoints.add(this);
  }

  activate(): boolean {
    if (this.activated) return false;
    this.activated = true;
    this.setTint(0x7ef2d0);
    this.scene.tweens.add({
      targets: this,
      scaleY: 1.18,
      duration: 140,
      yoyo: true,
      ease: 'Back.easeOut',
    });
    return true;
  }
}
