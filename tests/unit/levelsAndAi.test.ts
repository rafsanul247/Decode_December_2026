import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildFallbackRemixLevel, generateRemixLevel } from '@/ai/levelGenerator';
import { requestAdaptiveHint } from '@/ai/oracle';
import { allLevels, WORLDS } from '@/levels/worlds';
import { SaveManager, type StorageLike } from '@/systems/SaveManager';
import { validateLevel } from '@/utils/validateLevel';
import type { ThemeName } from '@/types';

function memoryStorage(): StorageLike {
  const data = new Map<string, string>();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}

describe('World levels and progression', () => {
  it('registers at least 6 valid levels across 2 worlds with unique IDs', () => {
    const levels = allLevels();
    expect(WORLDS.length).toBeGreaterThanOrEqual(2);
    expect(levels.length).toBeGreaterThanOrEqual(6);

    const ids = new Set<string>();
    for (const lvl of levels) {
      expect(ids.has(lvl.id)).toBe(false);
      ids.add(lvl.id);
      const { errors, warnings } = validateLevel(lvl, lvl.id);
      expect(errors).toEqual([]);
      expect(warnings).toEqual([]);
    }
  });

  it('tracks best fragments and fastest clear time in SaveManager', () => {
    const save = new SaveManager(memoryStorage());
    save.recordBest('1-3', { coins: 8, score: 400, fragments: 2, bestTimeMs: 32500 });
    save.recordBest('1-3', { coins: 6, score: 500, fragments: 3, bestTimeMs: 28100 });
    save.recordBest('1-3', { coins: 10, score: 300, fragments: 1, bestTimeMs: 41000 });

    expect(save.bestFor('1-3')).toEqual({
      coins: 10,
      score: 500,
      fragments: 3,
      bestTimeMs: 28100,
    });
  });
});

describe('AI offline fallbacks', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('builds valid fallback remix levels for every theme', () => {
    const themes: ThemeName[] = ['meadow', 'cave', 'dusk', 'neon', 'aurora'];
    for (const theme of themes) {
      const level = buildFallbackRemixLevel(theme, 123);
      const { errors, warnings } = validateLevel(level, `fallback-${theme}`);
      expect(errors).toEqual([]);
      expect(warnings).toEqual([]);
    }
  });

  it('falls back cleanly when the AI gateway is unreachable during level generation', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network offline')));
    const result = await generateRemixLevel('neon', 99);
    expect(result.source).toBe('fallback');
    expect(validateLevel(result.level, 'ai-remix').errors).toEqual([]);
  });

  it('falls back cleanly when requesting an adaptive hint offline', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network offline')));
    const firstLevel = WORLDS[0].levels[0];
    const hint = await requestAdaptiveHint(firstLevel, 2, 0);
    expect(hint.source).toBe('fallback');
    expect(hint.text.length).toBeGreaterThan(5);
  });
});
