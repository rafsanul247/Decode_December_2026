import { askJson } from '@/ai/client';
import { seededRandom } from '@/utils/math';
import { validateLevel } from '@/utils/validateLevel';
import type { LevelDef, SpawnSpec, ThemeName } from '@/types';

export interface GeneratedStageResult {
  level: LevelDef;
  source: 'ai' | 'fallback';
}

const AI_SYSTEM_PROMPT = `You design 2D platformer levels for Decodify. Return ONE valid JSON object only.
Schema:
{
  "id": "ai-remix",
  "world": 2,
  "name": string,
  "theme": "meadow" | "cave" | "dusk" | "neon" | "aurora",
  "playerStart": { "x": 2, "y": 11 },
  "legend": { "#": "solid", "=": "oneway", "^": "spike", "S": "spring" },
  "map": string[],
  "objects": { "type": string, "x": number, "y": number }[],
  "hint": string
}
Strict rules:
- map MUST have exactly 15 rows, each row MUST be exactly 48 characters wide.
- Use '.' for empty space. Only use '.', '#', '=', '^', 'S'.
- Rows 13 and 14 should be mostly '#' floor with 2-3 small jumpable gaps (3-5 tiles wide).
- playerStart must be on an empty '.' tile above floor (e.g. x:2, y:11).
- Include exactly one {"type":"goal","x":45,"y":12} standing above floor.
- Include 6-10 "coin", 2 "pickup.fragment", 1 "checkpoint", 1-2 "orb.dash", and 2-3 enemies ("enemy.walker", "enemy.drone", or "enemy.charger").
- No prose, no markdown fences.`;

/**
 * Generates a validated custom level using the AI gateway, with automatic
 * schema/playability validation and a deterministic procedural fallback when offline.
 */
export async function generateRemixLevel(
  theme: ThemeName = 'neon',
  seed = Date.now(),
): Promise<GeneratedStageResult> {
  const prompt = `Create a fun 48x15 "${theme}" remix stage (seed ${seed % 10000}) featuring Phase Dash gaps, Dash Orbs, and enemies.`;

  const isValid = (value: unknown): value is LevelDef => {
    return validateLevel(value, 'ai-remix').errors.length === 0;
  };

  let aiLevel: LevelDef | null = null;

  try {
    aiLevel = await askJson<LevelDef>(prompt, isValid, {
      system: AI_SYSTEM_PROMPT,
      temperature: 0.75,
    });

    if (!aiLevel) {
      aiLevel = await askJson<LevelDef>(
        `${prompt}\nIMPORTANT: Every row in map must be exact same length (48 chars), 15 rows, include playerStart on '.', and exactly one "goal" object.`,
        isValid,
        { system: AI_SYSTEM_PROMPT, temperature: 0.5 },
      );
    }
  } catch {
    aiLevel = null; // Offline / malformed / unreachable => procedural fallback.
  }

  if (aiLevel) {
    return {
      level: {
        ...aiLevel,
        id: 'ai-remix',
        world: 2,
      },
      source: 'ai',
    };
  }

  return {
    level: buildFallbackRemixLevel(theme, seed),
    source: 'fallback',
  };
}

/**
 * Pure deterministic procedural level generator used when the AI gateway is
 * offline, slow, or returns invalid JSON. Always passes `validateLevel()`.
 */
export function buildFallbackRemixLevel(theme: ThemeName = 'neon', seed = 42): LevelDef {
  const rand = seededRandom(seed);
  const width = 48;
  const height = 15;
  const grid: string[][] = Array.from({ length: height }, () => Array<string>(width).fill('.'));

  // Solid base floor at rows 13-14
  for (let x = 0; x < width; x++) {
    grid[13][x] = '#';
    grid[14][x] = '#';
  }

  // Carve two playable gaps and place dash orbs / platforms
  const gap1 = 12 + Math.floor(rand() * 4); // 12..15
  const gap2 = 29 + Math.floor(rand() * 4); // 29..32
  for (let dx = 0; dx < 4; dx++) {
    grid[13][gap1 + dx] = '.';
    grid[14][gap1 + dx] = '.';
    grid[13][gap2 + dx] = '.';
    grid[14][gap2 + dx] = '.';
  }

  // Elevated one-way platforms
  for (let x = 7; x <= 10; x++) grid[10][x] = '=';
  for (let x = 19; x <= 23; x++) grid[9][x] = '=';
  for (let x = 35; x <= 39; x++) grid[10][x] = '=';

  // Safe spring & spike placement
  grid[12][25] = 'S';
  grid[12][21] = '^';
  grid[12][22] = '^';

  const objects: SpawnSpec[] = [
    {
      type: 'npc.decoder',
      x: 4,
      y: 12,
      name: 'Synth',
      lines: [
        'Procedural Fallback Sector ready.',
        'Phase Dash across the chasms ahead!',
        'Grab the cyan fragments up high.',
      ],
    },
    { type: 'coin', x: 7, y: 9 },
    { type: 'coin', x: 8, y: 9 },
    { type: 'coin', x: 9, y: 9 },
    { type: 'orb.dash', x: gap1 + 2, y: 11 },
    { type: 'pickup.fragment', x: 21, y: 7 },
    { type: 'enemy.walker', x: 18, y: 12 },
    { type: 'checkpoint', x: 27, y: 12 },
    { type: 'orb.dash', x: gap2 + 2, y: 11 },
    { type: 'enemy.drone', x: 36, y: 8, dx: 4, dy: 0, speed: 80 },
    { type: 'pickup.fragment', x: 37, y: 9 },
    { type: 'enemy.charger', x: 41, y: 12 },
    { type: 'coin', x: 42, y: 12 },
    { type: 'coin', x: 43, y: 12 },
    { type: 'goal', x: 45, y: 12 },
  ];

  const themeTitles: Record<ThemeName, string> = {
    meadow: 'Echo Meadow Remix',
    cave: 'Subterranean Remix',
    dusk: 'Twilight Signal Remix',
    neon: 'Neon Grid Remix',
    aurora: 'Aurora Drift Remix',
  };

  return {
    id: 'ai-remix',
    world: 2,
    name: themeTitles[theme] ?? 'Signal Remix',
    theme,
    playerStart: { x: 2, y: 11 },
    legend: { '#': 'solid', '=': 'oneway', '^': 'spike', S: 'spring' },
    map: grid.map((row) => row.join('')),
    objects,
    hint: 'Procedural Remix Stage — Phase Dash (Shift/X) over gaps!',
  };
}
