import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { getLevel } from '@/levels/worlds';
import { audio } from '@/systems/AudioManager';
import { gameState } from '@/systems/GameState';
import { TouchControls } from '@/ui/TouchControls';

function formatHudTime(ms: number): string {
  const sec = ms / 1000;
  const m = Math.floor(sec / 60);
  const s = (sec % 60).toFixed(1).padStart(4, '0');
  return m > 0 ? `${m}:${s}` : `${s}s`;
}

/**
 * Heads-up display, running as a parallel scene above the game.
 */
export class HudScene extends Phaser.Scene {
  private coinsText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private extraText!: Phaser.GameObjects.Text;
  private timerText!: Phaser.GameObjects.Text;
  private dashBadge!: Phaser.GameObjects.Text;
  private livesText!: Phaser.GameObjects.Text;
  private muteBtn!: Phaser.GameObjects.Text;
  private toast!: Phaser.GameObjects.Text;
  private touch?: TouchControls;
  private unsubscribers: Array<() => void> = [];
  private levelId = '';

  constructor() {
    super(SCENES.HUD);
  }

  create(data: { levelId?: string }): void {
    this.levelId = data.levelId ?? gameState.currentLevelId;
    const level = getLevel(this.levelId);

    this.add
      .rectangle(0, 0, GAME.WIDTH, 54, 0x0b1220, 0.56)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud - 1);

    this.add.image(28, 27, TEX.coin).setScrollFactor(0).setDepth(DEPTH.hud);

    this.coinsText = this.add
      .text(46, 27, '', { fontFamily: GAME.FONT, fontSize: '18px', color: '#ffe9a8' })
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud);

    this.scoreText = this.add
      .text(98, 27, '', { fontFamily: GAME.MONO, fontSize: '13px', color: '#dbe7ff' })
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud);

    this.extraText = this.add
      .text(204, 27, '', { fontFamily: GAME.MONO, fontSize: '13px', color: '#5eead4' })
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud);

    this.add
      .text(GAME.WIDTH / 2, 10, level?.name ?? '', {
        fontFamily: GAME.FONT,
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.hud)
      .setShadow(0, 2, '#00000088', 3);

    this.timerText = this.add
      .text(GAME.WIDTH / 2, 31, '00.0s', {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: '#9fb4cc',
      })
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.hud);

    this.dashBadge = this.add
      .text(GAME.WIDTH - 208, 27, 'DASH', {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#06131f',
        backgroundColor: '#38bdf8',
        padding: { x: 6, y: 3 },
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud);

    this.livesText = this.add
      .text(GAME.WIDTH - 92, 27, '', { fontFamily: GAME.FONT, fontSize: '20px', color: '#ff8ba5' })
      .setOrigin(1, 0.5)
      .setDepth(DEPTH.hud);

    this.muteBtn = this.add
      .text(GAME.WIDTH - 58, 27, audio.isMuted ? 'MUTE' : 'SFX', {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        color: audio.isMuted ? '#94a3b8' : '#7ef2d0',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => {
        audio.toggleMute();
        this.refreshMuteLabel();
      });

    this.add
      .text(GAME.WIDTH - 22, 27, '❚❚', {
        fontFamily: GAME.MONO,
        fontSize: '16px',
        color: '#ffffff',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.pauseGame());

    this.toast = this.add
      .text(GAME.WIDTH / 2, GAME.HEIGHT - 74, '', {
        fontFamily: GAME.FONT,
        fontSize: '15px',
        color: '#ffffff',
        backgroundColor: '#0b1220dd',
        padding: { x: 14, y: 8 },
        align: 'center',
        wordWrap: { width: 640 },
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud)
      .setAlpha(0);

    this.refreshStats();
    this.refreshMuteLabel();
    this.setDashState(true); // Phase Dash starts charged each level

    this.unsubscribers.push(
      bus.on('coins:changed', () => this.refreshStats()),
      bus.on('score:changed', () => this.refreshStats()),
      bus.on('lives:changed', () => this.refreshStats()),
      bus.on('fragments:changed', () => this.refreshStats()),
      bus.on('keys:changed', () => this.refreshStats()),
      bus.on('dash:changed', ({ ready }) => this.setDashState(ready)),
      bus.on('toast', ({ text }) => {
        this.refreshMuteLabel();
        if (text) this.showToast(text);
        else this.toast.setAlpha(0);
      }),
    );

    if (level?.hint) {
      this.time.delayedCall(400, () => this.showToast(`${level.hint}  (H: Oracle Tip)`));
    }

    if (typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches) {
      this.touch = new TouchControls(this);
    }

    this.events.once('shutdown', () => {
      this.unsubscribers.forEach((off) => off());
      this.unsubscribers = [];
      this.touch?.destroy();
      this.touch = undefined;
    });
  }

  override update(): void {
    this.timerText.setText(formatHudTime(gameState.elapsedMs));
  }

  private refreshMuteLabel(): void {
    this.muteBtn
      .setText(audio.isMuted ? 'MUTE' : 'SFX')
      .setColor(audio.isMuted ? '#94a3b8' : '#7ef2d0');
  }

  private setDashState(ready: boolean): void {
    this.dashBadge
      .setText(ready ? 'DASH READY' : 'DASH …')
      .setBackgroundColor(ready ? '#38bdf8' : '#334155')
      .setColor(ready ? '#06131f' : '#94a3b8');
  }

  private refreshStats(): void {
    this.coinsText.setText(`${gameState.coins}`);
    this.scoreText.setText(`SCORE ${gameState.score}`);

    const parts: string[] = [];
    if (gameState.totalLevelFragments > 0) {
      parts.push(`♦ ${gameState.levelFragments}/${gameState.totalLevelFragments}`);
    }
    if (gameState.requiredKeys > 0 || gameState.keys > 0) {
      parts.push(`KEY HELD ${gameState.keys}`);
    }
    this.extraText.setText(parts.join('  '));

    const filled = '♥'.repeat(gameState.lives);
    const empty = '♡'.repeat(Math.max(0, 3 - gameState.lives));
    this.livesText.setText(filled + empty);
  }

  private showToast(text: string): void {
    this.tweens.killTweensOf(this.toast);
    this.toast.setText(text).setAlpha(0);

    this.tweens.add({
      targets: this.toast,
      alpha: 1,
      duration: 180,
      onComplete: () => {
        this.time.delayedCall(4200, () => {
          this.tweens.add({ targets: this.toast, alpha: 0, duration: 400 });
        });
      },
    });
  }

  private pauseGame(): void {
    if (this.scene.isPaused(SCENES.GAME)) return;
    this.scene.pause(SCENES.GAME);
    this.scene.launch(SCENES.PAUSE, { levelId: this.levelId });
  }
}
