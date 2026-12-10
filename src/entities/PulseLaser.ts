import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

export interface PulseLaserOptions {
  /** Beam length in tiles (default 3). */
  length?: number;
  /** Direction the beam fires: 'down' | 'right' | 'up' | 'left'. */
  dir?: 'down' | 'right' | 'up' | 'left';
  /** Full cycle period in ms (default 2600). */
  periodMs?: number;
  /** Initial phase offset in ms (default 0). */
  offsetMs?: number;
}

/**
 * Rhythmic cycling laser hazard with clear visual telegraphing before firing.
 * Safe during idle and charge states; lethal during active fire window.
 */
export class PulseLaser extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.StaticBody;

  private beam: Phaser.GameObjects.Rectangle;
  private beamRect: Phaser.GameObjects.Rectangle;
  private beamBody: Phaser.Physics.Arcade.StaticBody;
  private readonly periodMs: number;
  private readonly offsetMs: number;
  private activeState: 'idle' | 'warn' | 'fire' = 'idle';

  constructor(scene: GameScene, x: number, y: number, options: PulseLaserOptions = {}) {
    super(scene, x, y, TEX.laserEmitter);
    scene.add.existing(this);
    this.setDepth(DEPTH.hazards + 1);

    const tiles = Math.max(1, options.length ?? 3);
    const dir = options.dir ?? 'down';
    this.periodMs = Math.max(1200, options.periodMs ?? 2600);
    this.offsetMs = options.offsetMs ?? 0;

    const lengthPx = tiles * GAME.TILE_SIZE;
    const isVert = dir === 'down' || dir === 'up';
    const sign = dir === 'down' || dir === 'right' ? 1 : -1;

    const bx = isVert ? x : x + sign * (16 + lengthPx / 2);
    const by = isVert ? y + sign * (16 + lengthPx / 2) : y;
    const bw = isVert ? 10 : lengthPx;
    const bh = isVert ? lengthPx : 10;

    this.beam = scene.add.rectangle(bx, by, bw, bh, 0xef476f, 0.25).setDepth(DEPTH.hazards);

    // Invisible physics hazard hitbox covering the beam while active
    this.beamRect = scene.add.rectangle(bx, by, isVert ? 8 : lengthPx, isVert ? lengthPx : 8, 0, 0);
    scene.physics.add.existing(this.beamRect, true);
    this.beamBody = this.beamRect.body as Phaser.Physics.Arcade.StaticBody;
    scene.groups.hazards.add(this.beamRect);

    // Emitter itself doesn't need to be in hazards; we destroy beamRect with this
    scene.physics.add.existing(this, true);
    this.body.setSize(24, 24);
    this.body.setOffset(4, 4);
    this.body.enable = false;

    this.once('destroy', () => {
      this.beam.destroy();
      this.beamRect.destroy();
    });

    this.setStateVisual('idle');
  }

  override preUpdate(time: number, delta: number): void {
    super.preUpdate(time, delta);
    const phase = ((time + this.offsetMs) % this.periodMs) / this.periodMs;
    const next: 'idle' | 'warn' | 'fire' = phase < 0.45 ? 'idle' : phase < 0.65 ? 'warn' : 'fire';
    if (next !== this.activeState) {
      this.setStateVisual(next);
    }
    if (this.activeState === 'fire') {
      this.beam.setAlpha(0.75 + 0.25 * Math.sin(time * 0.04));
    }
  }

  private setStateVisual(state: 'idle' | 'warn' | 'fire'): void {
    this.activeState = state;
    if (state === 'idle') {
      this.beamBody.enable = false;
      this.beam.setFillStyle(0x64748b, 0.14);
      this.beam.setScale(0.35);
      this.clearTint();
    } else if (state === 'warn') {
      this.beamBody.enable = false;
      this.beam.setFillStyle(0xfacc15, 0.55);
      this.beam.setScale(0.55);
      this.setTint(0xfacc15);
    } else {
      this.beamBody.enable = true;
      this.beam.setFillStyle(0xff4d6d, 0.92);
      this.beam.setScale(1);
      this.setTint(0xff8ba5);
    }
  }
}
