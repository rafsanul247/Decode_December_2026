import { bus } from '@/core/EventBus';

export interface CheckpointPos {
  x: number;
  y: number;
}

/**
 * Run state that must survive a scene restart: lives, coins, score, checkpoints.
 *
 * Kept as a module singleton on purpose — restarting the GameScene (death,
 * retry) should not wipe the run or active checkpoint.
 */
class GameState {
  lives = 3;
  /** Coins collected across the whole run (shown in the HUD). */
  coins = 0;
  score = 0;
  /** Coins collected in the current level (saved as the level best). */
  levelCoins = 0;
  /** Data fragments collected in the current level. */
  levelFragments = 0;
  totalLevelFragments = 0;
  /** Cipher keys held in the current level attempt. */
  keys = 0;
  requiredKeys = 0;
  /** Deaths in the current level (used for adaptive hints & stats). */
  deaths = 0;
  /** Speedrun elapsed time for the current level in ms. */
  elapsedMs = 0;
  /** Active checkpoint world coordinates for respawning on death. */
  checkpoint: CheckpointPos | null = null;
  currentLevelId = '';

  startRun(levelId: string): void {
    this.lives = 3;
    this.coins = 0;
    this.score = 0;
    this.deaths = 0;
    this.checkpoint = null;
    this.elapsedMs = 0;
    this.startLevel(levelId);
  }

  /** Entering a new level keeps lives/score, resets per-level counters. */
  startLevel(levelId: string): void {
    const isSameLevelRetry = this.currentLevelId === levelId && this.checkpoint !== null;
    this.currentLevelId = levelId;
    this.levelCoins = 0;
    this.levelFragments = 0;
    this.totalLevelFragments = 0;
    this.keys = 0;
    this.requiredKeys = 0;
    if (!isSameLevelRetry) {
      this.checkpoint = null;
      this.elapsedMs = 0;
      this.deaths = 0;
    }
  }

  configureLevelTargets(totalFragments: number, requiredKeys: number): void {
    this.totalLevelFragments = totalFragments;
    this.requiredKeys = requiredKeys;
  }

  clearCheckpoint(): void {
    this.checkpoint = null;
    this.elapsedMs = 0;
    this.deaths = 0;
  }

  setCheckpoint(x: number, y: number): boolean {
    if (this.checkpoint && Math.hypot(this.checkpoint.x - x, this.checkpoint.y - y) < 8) {
      return false;
    }
    this.checkpoint = { x, y };
    bus.emit('checkpoint:activated', { x, y });
    return true;
  }

  addCoin(): void {
    this.coins += 1;
    this.levelCoins += 1;
    this.addScore(10);
    bus.emit('coins:changed', { coins: this.coins });
  }

  addFragment(): void {
    this.levelFragments += 1;
    this.addScore(50);
    bus.emit('fragments:changed', {
      collected: this.levelFragments,
      total: this.totalLevelFragments,
    });
  }

  addKey(): void {
    this.keys += 1;
    this.addScore(25);
    bus.emit('keys:changed', { keys: this.keys, required: this.requiredKeys });
  }

  useKey(): boolean {
    if (this.keys <= 0) return false;
    this.keys -= 1;
    bus.emit('keys:changed', { keys: this.keys, required: this.requiredKeys });
    return true;
  }

  addScore(points: number): void {
    this.score += points;
    bus.emit('score:changed', { score: this.score });
  }

  /** Returns true when the player still has lives left. */
  loseLife(): boolean {
    this.deaths += 1;
    this.lives = Math.max(0, this.lives - 1);
    bus.emit('lives:changed', { lives: this.lives });
    return this.lives > 0;
  }

  reset(): void {
    this.lives = 3;
    this.coins = 0;
    this.score = 0;
    this.levelCoins = 0;
    this.levelFragments = 0;
    this.totalLevelFragments = 0;
    this.keys = 0;
    this.requiredKeys = 0;
    this.deaths = 0;
    this.elapsedMs = 0;
    this.checkpoint = null;
    this.currentLevelId = '';
  }
}

export const gameState = new GameState();
