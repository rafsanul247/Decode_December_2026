import Phaser from 'phaser';
import { buildFallbackRemixLevel, generateRemixLevel } from '@/ai/levelGenerator';
import { GAME, SCENES } from '@/config/game';
import { resolveTheme } from '@/config/theme';
import { createBackground } from '@/core/background';
import { registerLevel, WORLDS, type World } from '@/levels/worlds';
import { audio } from '@/systems/AudioManager';
import { gameState } from '@/systems/GameState';
import { save } from '@/systems/SaveManager';
import { Button } from '@/ui/Button';
import type { LevelDef, ThemeName } from '@/types';

interface Card {
  level: LevelDef;
  container: Phaser.GameObjects.Container;
  frame: Phaser.GameObjects.Rectangle;
  locked: boolean;
}

function formatTime(ms: number): string {
  const sec = ms / 1000;
  const m = Math.floor(sec / 60);
  const s = (sec % 60).toFixed(1).padStart(4, '0');
  return m > 0 ? `${m}:${s}` : `${s}s`;
}

/**
 * Level select. Shows every world & level, best stats (coins, fragments, time),
 * the `U` judge unlock shortcut, and an optional AI Remix stage generator (`G`).
 */
export class LevelSelectScene extends Phaser.Scene {
  private cards: Card[] = [];
  private selected = 0;
  private generating = false;
  private remixBtn?: Button;
  private statusLabel!: Phaser.GameObjects.Text;

  constructor() {
    super(SCENES.LEVEL_SELECT);
  }

  create(): void {
    this.cards = [];
    this.generating = false;

    const theme = resolveTheme('neon');
    createBackground(this, theme, GAME.WIDTH);

    this.add
      .text(GAME.WIDTH / 2, 42, 'Choose a Level', {
        fontFamily: GAME.FONT,
        fontSize: '38px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#0b1220',
        strokeThickness: 8,
      })
      .setOrigin(0.5);

    this.add
      .text(GAME.WIDTH / 2, 76, 'Beat a sector to unlock the next · Collect Data Fragments (♦)', {
        fontFamily: GAME.FONT,
        fontSize: '14px',
        color: '#dbe7ff',
      })
      .setOrigin(0.5);

    WORLDS.forEach((world, worldIndex) => {
      const headerY = 112 + worldIndex * 166;
      this.add
        .text(GAME.WIDTH / 2, headerY, world.name, {
          fontFamily: GAME.MONO,
          fontSize: '13px',
          fontStyle: 'bold',
          color: '#7ef2d0',
        })
        .setOrigin(0.5);

      world.levels.forEach((level, localIndex) => {
        this.createCard(world, level, localIndex, headerY + 76);
      });
    });

    this.remixBtn = new Button(this, GAME.WIDTH / 2, 456, 'AI Remix Stage (G)', {
      width: 240,
      height: 36,
      onClick: () => void this.launchAiRemix(),
    });

    this.statusLabel = this.add
      .text(
        GAME.WIDTH / 2,
        486,
        'Generates via OpenAI-compatible /v1 gateway with instant offline fallback',
        {
          fontFamily: GAME.MONO,
          fontSize: '11px',
          color: '#9fb4cc',
        },
      )
      .setOrigin(0.5);

    this.add
      .text(
        GAME.WIDTH / 2,
        GAME.HEIGHT - 20,
        '← → ↑ ↓  select     ENTER  play     1-6  quick play     G  AI remix     U  unlock all     ESC  back',
        { fontFamily: GAME.MONO, fontSize: '12px', color: '#dbe7ff' },
      )
      .setOrigin(0.5);

    this.select(0, false);

    this.input.keyboard?.on('keydown-LEFT', () => this.move(-1));
    this.input.keyboard?.on('keydown-RIGHT', () => this.move(1));
    this.input.keyboard?.on('keydown-UP', () => this.move(-3));
    this.input.keyboard?.on('keydown-DOWN', () => this.move(3));
    this.input.keyboard?.on('keydown-ENTER', () => this.startSelected());
    this.input.keyboard?.on('keydown-SPACE', () => this.startSelected());
    this.input.keyboard?.on('keydown-G', () => void this.launchAiRemix());
    this.input.keyboard?.on('keydown-U', () => {
      save.unlockAll(WORLDS.flatMap((w) => w.levels.map((l) => l.id)));
      audio.playUnlock();
      this.scene.restart();
    });
    this.input.keyboard?.on('keydown-ESC', () => this.scene.start(SCENES.TITLE));
    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => {
      const match = /^Digit([1-9])$/.exec(event.code);
      if (!match) return;
      const index = Number(match[1]) - 1;
      if (index < this.cards.length) {
        this.select(index, false);
        this.startSelected();
      }
    });
  }

  private createCard(world: World, level: LevelDef, localIndex: number, y: number): void {
    const unlocked = save.isUnlocked(level.id);
    const width = 228;
    const height = 120;
    const gap = 24;
    const total = world.levels.length * width + (world.levels.length - 1) * gap;
    const x = GAME.WIDTH / 2 - total / 2 + width / 2 + localIndex * (width + gap);

    const frame = this.add.rectangle(0, 0, width, height, 0x16202e, 0.92).setOrigin(0.5);
    frame.setStrokeStyle(2, 0xffffff, 0.2);

    const number = this.add
      .text(-width / 2 + 12, -height / 2 + 10, level.id, {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: '#9fb4cc',
      })
      .setOrigin(0, 0);

    const themeTag = this.add
      .text(width / 2 - 12, -height / 2 + 10, (level.theme ?? 'meadow').toUpperCase(), {
        fontFamily: GAME.MONO,
        fontSize: '10px',
        color: '#7ef2d0',
      })
      .setOrigin(1, 0);

    const name = this.add
      .text(0, -14, level.name, {
        fontFamily: GAME.FONT,
        fontSize: '19px',
        fontStyle: 'bold',
        color: unlocked ? '#ffffff' : '#7d8ea6',
        align: 'center',
        wordWrap: { width: width - 24 },
      })
      .setOrigin(0.5);

    const best = save.bestFor(level.id);
    const totalFrags = (level.objects ?? []).filter((o) => o.type === 'pickup.fragment').length;
    const fragInfo = totalFrags > 0 ? ` · ♦${best?.fragments ?? 0}/${totalFrags}` : '';
    const timeInfo = best?.bestTimeMs ? ` · ${formatTime(best.bestTimeMs)}` : '';
    const statsText = best
      ? `${best.coins}c · ${best.score}pts${fragInfo}${timeInfo}`
      : 'not cleared yet';

    const stats = this.add
      .text(0, 18, statsText, {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        color: '#b9c9dd',
        align: 'center',
      })
      .setOrigin(0.5);

    const badge = this.add
      .text(0, height / 2 - 18, unlocked ? 'PLAY' : 'LOCKED', {
        fontFamily: GAME.FONT,
        fontSize: '13px',
        fontStyle: 'bold',
        color: unlocked ? '#7ef2d0' : '#c98a8a',
      })
      .setOrigin(0.5);

    const container = this.add.container(x, y, [frame, number, themeTag, name, stats, badge]);
    container.setSize(width, height);
    container.setInteractive({ useHandCursor: true });

    const cardIndex = this.cards.length;
    container.on('pointerover', () => this.select(cardIndex));
    container.on('pointerdown', () => {
      this.select(cardIndex, false);
      this.startSelected();
    });

    this.cards.push({ level, container, frame, locked: !unlocked });
  }

  private select(index: number, sound = true): void {
    if (this.cards.length === 0) return;
    this.selected = (index + this.cards.length) % this.cards.length;
    if (sound) audio.playUiSelect();
    this.cards.forEach((card, i) => {
      const active = i === this.selected;
      card.frame.setStrokeStyle(active ? 3 : 2, active ? 0xffd166 : 0xffffff, active ? 0.95 : 0.2);
      card.frame.setFillStyle(active ? 0x1f2d40 : 0x16202e, 0.94);
    });
  }

  private move(delta: number): void {
    this.select(this.selected + delta);
  }

  private startSelected(): void {
    const card = this.cards[this.selected];
    if (!card || this.generating) return;

    if (card.locked) {
      audio.playHurt();
      this.cameras.main.shake(120, 0.004);
      return;
    }

    audio.playUiConfirm();
    gameState.startRun(card.level.id);
    this.scene.start(SCENES.GAME, { levelId: card.level.id });
  }

  private async launchAiRemix(): Promise<void> {
    if (this.generating) return;
    this.generating = true;
    audio.playUiConfirm();
    this.statusLabel
      .setText('Synthesizing AI Remix Stage (auto-fallback if offline)...')
      .setColor('#ffd166');
    this.remixBtn?.setAlpha(0.6);

    const themes: ThemeName[] = ['neon', 'aurora', 'dusk', 'cave'];
    const pick = themes[Math.floor(Math.random() * themes.length)];
    const seed = Date.now();

    let level: LevelDef;
    let source: 'ai' | 'fallback' = 'fallback';
    try {
      const result = await generateRemixLevel(pick, seed);
      level = result.level;
      source = result.source;
    } catch {
      // Absolute last-resort safety net; generateRemixLevel already falls back.
      level = buildFallbackRemixLevel(pick, seed);
      source = 'fallback';
    }

    try {
      if (!this.sys.isActive()) return;
      registerLevel(level);
      this.statusLabel
        .setText(
          source === 'ai'
            ? 'AI Stage validated! Launching...'
            : 'Offline mode: launching procedural fallback stage!',
        )
        .setColor('#7ef2d0');

      gameState.startRun(level.id);
      this.scene.start(SCENES.GAME, { levelId: level.id });
    } finally {
      this.generating = false;
      if (this.sys.isActive()) this.remixBtn?.setAlpha(1);
    }
  }
}
