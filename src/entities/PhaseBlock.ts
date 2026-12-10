import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

export interface PhaseBlockOptions {
  channel?: string;
  solid?: boolean;
}

/**
 * A cyber-bridge block controlled by matching `switch.pulse` channels.
 * Toggles between solid platform and ghosted pass-through state.
 */
export class PhaseBlock extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.StaticBody;

  readonly channel: string;
  isSolid: boolean;

  constructor(scene: GameScene, x: number, y: number, options: PhaseBlockOptions = {}) {
    super(scene, x, y, TEX.phaseBlock);
    this.channel = options.channel ?? 'a';
    this.isSolid = options.solid ?? true;

    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    this.setDepth(DEPTH.tiles + 1);
    this.body.setSize(32, 32);
    this.body.updateFromGameObject();

    scene.groups.phaseBlocks.add(this);
    this.applyState();
  }

  toggle(): void {
    this.isSolid = !this.isSolid;
    this.applyState();
  }

  private applyState(): void {
    this.body.enable = this.isSolid;
    this.setAlpha(this.isSolid ? 1 : 0.22);
    if (this.channel === 'b') {
      this.setTint(this.isSolid ? 0x38bdf8 : 0x0284c7);
    } else {
      this.setTint(this.isSolid ? 0xffffff : 0x7e22ce);
    }
  }
}
