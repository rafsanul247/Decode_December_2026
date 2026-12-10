import { ask, askLines } from '@/ai/client';
import type { Npc } from '@/entities/Npc';
import type { LevelDef } from '@/types';

const FALLBACK_HINTS: Record<string, string[]> = {
  '1-1': [
    'Stomp Walkers from above to bounce higher toward overhead coins.',
    'Hold Jump longer for high arcs; tap it lightly for short hops.',
  ],
  '1-2': [
    'Ride the moving wooden platform all the way across the chasm.',
    'Use the spring to launch onto the high cloud-level coin ledge.',
  ],
  '1-3': [
    'Press Shift or X mid-air to Phase Dash across wide chasms and through drones.',
    'Touch cyan Phase Orbs mid-air to immediately recharge your Phase Dash.',
  ],
  '2-1': [
    'Hold toward a vertical shaft wall while falling to Wall Slide, then Jump to kick up.',
    'Wait for the Armored Charger to wind up yellow, then Phase Dash right past it.',
  ],
  '2-2': [
    'Purple Signal Switches solidify purple bridges; blue switches unlock the key path.',
    'Pulse Lasers flash yellow for half a second before firing — wait for the reset.',
  ],
  '2-3': [
    'Collect both Cipher Keys behind the A and B Signal Switch bridges to open both gates.',
    'Chain both cyan Dash Orbs across the final pit and Phase Dash past the last laser.',
  ],
};

/**
 * Asynchronously enriches NPC dialogue using the optional AI endpoint.
 * Falls back silently to authored level JSON lines if offline or slow.
 */
export function enhanceLevelNpcs(
  npcs: Npc[],
  level: LevelDef,
  deaths: number,
  onStatus?: (mode: 'ai' | 'offline') => void,
): void {
  if (npcs.length === 0) return;

  const target = npcs[0];
  const prompt = [
    `You are "${target.npcName}", a friendly guide NPC in the 2D platformer Decodify.`,
    `The player is in level "${level.name}" (${level.id}, theme: ${level.theme ?? 'meadow'}).`,
    deaths > 0
      ? `The player has died ${deaths} time(s) here. Be encouraging and give a tactical tip.`
      : 'Welcome the player and hint at the level challenge.',
    'Write exactly 3 short lines (max 11 words each). No quotes, no numbering.',
  ].join('\n');

  const report = (mode: 'ai' | 'offline'): void => {
    try {
      onStatus?.(mode);
    } catch {
      // Listener errors must never surface as unhandled rejections.
    }
  };

  void askLines(prompt, { temperature: 0.7 })
    .then((lines) => {
      if (!target.active) return;
      if (lines && lines.length > 0) {
        target.setLines(lines.slice(0, 3));
        report('ai');
      } else {
        report('offline');
      }
    })
    .catch(() => {
      // AI dialogue is optional; authored level JSON lines stay intact.
      if (target.active) report('offline');
    });
}

/**
 * Fetches an adaptive context-aware hint from AI, falling back deterministically
 * to curated level tips when offline.
 */
export async function requestAdaptiveHint(
  level: LevelDef,
  deaths: number,
  keysHeld: number,
): Promise<{ text: string; source: 'ai' | 'fallback' }> {
  const prompt = [
    `Give ONE concise gameplay tip (max 18 words) for Decodify level "${level.name}".`,
    `Context: deaths=${deaths}, keysHeld=${keysHeld}, levelHint="${level.hint ?? ''}".`,
    'Mention controls if helpful (WASD/Arrows move, Space jump, Shift/X Phase Dash, wall-jump).',
  ].join(' ');

  let aiTip: string | null = null;
  try {
    aiTip = await ask(prompt, { temperature: 0.5 });
  } catch {
    aiTip = null; // Never let an AI failure escape; curated tips remain.
  }

  if (aiTip) {
    return { text: aiTip.replace(/^["']|["']$/g, '').slice(0, 140), source: 'ai' };
  }

  const pool = FALLBACK_HINTS[level.id] ?? [
    level.hint ?? 'Use Shift or X to Phase Dash across gaps and dodge enemies.',
  ];
  const pick = pool[deaths % pool.length] ?? pool[0];
  return { text: pick, source: 'fallback' };
}
