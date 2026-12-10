import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ask, askJson, askLines, isAiConfigured } from '@/ai/client';
import { generateRemixLevel } from '@/ai/levelGenerator';
import { enhanceLevelNpcs, requestAdaptiveHint } from '@/ai/oracle';
import type { Npc } from '@/entities/Npc';
import { allLevels } from '@/levels/worlds';
import { validateLevel } from '@/utils/validateLevel';

function clearAiEnv(): void {
  vi.stubEnv('VITE_AI_BASE_URL', '');
  vi.stubEnv('VITE_AI_API_KEY', '');
  vi.stubEnv('VITE_AI_MODEL', '');
}

function flushMicrotasks(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

beforeEach(() => {
  clearAiEnv();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('AI configuration & secrets', () => {
  it('isAiConfigured is false when nothing is explicitly configured', () => {
    expect(isAiConfigured()).toBe(false);
  });

  it('isAiConfigured is true when any VITE_AI_* value is set', () => {
    vi.stubEnv('VITE_AI_BASE_URL', '/llm/v1');
    expect(isAiConfigured()).toBe(true);
  });

  it('reads endpoint + key from env, never hardcodes secrets', () => {
    vi.stubEnv('VITE_AI_BASE_URL', 'https://example.invalid/v1');
    vi.stubEnv('VITE_AI_API_KEY', 'test-key-not-a-real-secret');
    // We don't call the network here; we just prove config plumbing exists.
    expect(isAiConfigured()).toBe(true);
  });
});

describe('ask / askJson / askLines never reject or block offline', () => {
  it('returns null WITHOUT touching the network when no gateway is configured', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    await expect(ask('hello')).resolves.toBeNull();
    await expect(askJson('hello', (v): v is string => typeof v === 'string')).resolves.toBeNull();
    await expect(askLines('hello')).resolves.toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('returns null when a configured gateway rejects (offline)', async () => {
    vi.stubEnv('VITE_AI_BASE_URL', 'https://example.invalid/v1');
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network offline')));

    await expect(ask('hello')).resolves.toBeNull();
    await expect(askJson('hello', (v): v is unknown => true)).resolves.toBeNull();
    await expect(askLines('hello')).resolves.toBeNull();
  });

  it('returns null on timeouts, bad status, empty replies, and malformed JSON', async () => {
    vi.stubEnv('VITE_AI_BASE_URL', 'https://example.invalid/v1');

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, json: async () => ({}) }));
    await expect(ask('x')).resolves.toBeNull();

    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue({
          ok: true,
          json: async () => ({ choices: [{ message: { content: '   ' } }] }),
        }),
    );
    await expect(ask('x')).resolves.toBeNull();

    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue({
          ok: true,
          json: async () => ({ choices: [{ message: { content: 'not json' } }] }),
        }),
    );
    await expect(askJson('x', (v): v is unknown => true)).resolves.toBeNull();

    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new DOMException('Aborted', 'AbortError')));
    await expect(ask('x')).resolves.toBeNull();
  });

  it('parses valid text, JSON, fenced JSON, and line lists when a gateway answers', async () => {
    vi.stubEnv('VITE_AI_BASE_URL', 'https://example.invalid/v1');

    const reply = (content: string) =>
      vi
        .fn()
        .mockResolvedValue({
          ok: true,
          json: async () => ({ choices: [{ message: { content } }] }),
        });

    vi.stubGlobal('fetch', reply('  hello there  '));
    await expect(ask('x')).resolves.toBe('hello there');

    vi.stubGlobal('fetch', reply('{"a":1}'));
    await expect(
      askJson('x', (v): v is { a: number } => typeof (v as { a?: unknown })?.a === 'number'),
    ).resolves.toEqual({ a: 1 });

    vi.stubGlobal('fetch', reply('```json\n{"a":2}\n```'));
    await expect(
      askJson('x', (v): v is { a: number } => typeof (v as { a?: unknown })?.a === 'number'),
    ).resolves.toEqual({ a: 2 });

    vi.stubGlobal('fetch', reply('- one\n2. two\n\n three '));
    await expect(askLines('x')).resolves.toEqual(['one', 'two', 'three']);
  });
});

describe('oracle offline fallbacks', () => {
  it('requestAdaptiveHint returns curated per-level tips when offline', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    const level = allLevels()[0];
    const hint = await requestAdaptiveHint(level, 0, 0);
    expect(hint.source).toBe('fallback');
    expect(hint.text.length).toBeGreaterThan(5);
  });

  it('requestAdaptiveHint returns curated tips when nothing is configured', async () => {
    const hint = await requestAdaptiveHint(allLevels()[0], 3, 0);
    expect(hint.source).toBe('fallback');
  });

  it('enhanceLevelNpcs leaves authored lines intact and reports offline', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));

    let lines: string[] = ['authored'];
    const npc = {
      active: true,
      npcName: 'Relay',
      setLines: (next: string[]) => {
        lines = next;
      },
    } as unknown as Npc;

    const status = vi.fn();
    enhanceLevelNpcs([npc], allLevels()[0], 0, status);
    await flushMicrotasks();

    expect(lines).toEqual(['authored']);
    expect(status).toHaveBeenCalledWith('offline');
  });

  it('enhanceLevelNpcs is a no-op with no NPCs and never rejects', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    expect(() => enhanceLevelNpcs([], allLevels()[0], 0)).not.toThrow();
    await flushMicrotasks();
  });
});

describe('generateRemixLevel offline + malformed resilience', () => {
  it('falls back cleanly when the gateway is unreachable', async () => {
    vi.stubEnv('VITE_AI_BASE_URL', 'https://example.invalid/v1');
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network offline')));
    const result = await generateRemixLevel('neon', 99);
    expect(result.source).toBe('fallback');
    expect(validateLevel(result.level, 'ai-remix').errors).toEqual([]);
  });

  it('falls back when NOTHING is configured (no request made)', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const result = await generateRemixLevel('aurora', 7);
    expect(result.source).toBe('fallback');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('retries once then falls back on malformed JSON', async () => {
    vi.stubEnv('VITE_AI_BASE_URL', 'https://example.invalid/v1');
    const fetchMock = vi
      .fn()
      .mockResolvedValue({
        ok: true,
        json: async () => ({ choices: [{ message: { content: 'not json' } }] }),
      });
    vi.stubGlobal('fetch', fetchMock);

    const result = await generateRemixLevel('neon', 1);
    expect(result.source).toBe('fallback');
    expect(fetchMock).toHaveBeenCalledTimes(2); // one automatic retry
    expect(validateLevel(result.level, 'ai-remix').errors).toEqual([]);
  });

  it('rejects schema-valid JSON that fails level validation, then falls back', async () => {
    vi.stubEnv('VITE_AI_BASE_URL', 'https://example.invalid/v1');
    // Parseable JSON, wrong shape.
    const fetchMock = vi
      .fn()
      .mockResolvedValue({
        ok: true,
        json: async () => ({ choices: [{ message: { content: '{"foo":1}' } }] }),
      });
    vi.stubGlobal('fetch', fetchMock);

    const result = await generateRemixLevel('neon', 1);
    expect(result.source).toBe('fallback');
    expect(validateLevel(result.level, 'ai-remix').errors).toEqual([]);
  });

  it('deterministic fallback output shape for every call', async () => {
    const a = await generateRemixLevel('neon', 1234);
    const b = await generateRemixLevel('neon', 1234);
    expect(a.source).toBe('fallback');
    expect(a.level).toEqual(b.level); // same seed => identical stage
  });
});
