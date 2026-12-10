import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

export interface SignalSwitchOptions {
  channel?: string;
}

/**
 * Pulse Switch: touching it toggles all `PhaseBlock` entities on the same channel.
 */
export class SignalSwitch extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.StaticBody;

  readonly channel: string;
  private nextTriggerAt = 0;
  private flipped = false;

  constructor(scene: GameScene, x: number, y: number, options: SignalSwitchOptions = {}) {
    super(scene, x, y, TEX.signalSwitch);
    this.channel = options.channel ?? 'a';

    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    this.setDepth(DEPTH.items);
    this.body.setSize(24, 18);
    this.body.setOffset(4, 14);
    this.body.updateFromGameObject();

    if (this.channel === 'b') this.setTint(0x38bdf8);

    scene.groups.switches.add(this);
  }

  trigger(time: number): boolean {
    if (time < this.nextTriggerAt) return false;
    this.nextTriggerAt = time + 450;
    this.flipped = !this.flipped;

    this.scene.tweens.add({
      targets: this,
      scaleY: 0.72,
      duration: 90,
      yoyo: true,
    });
    return true;
  }
}
