import { registerEntity } from '@/core/Registry';
import { Checkpoint } from '@/entities/Checkpoint';
import { CipherKey } from '@/entities/CipherKey';
import { Coin } from '@/entities/Coin';
import { DashOrb } from '@/entities/DashOrb';
import { DataFragment } from '@/entities/DataFragment';
import { Goal } from '@/entities/Goal';
import { LockedGate } from '@/entities/LockedGate';
import { MovingPlatform } from '@/entities/MovingPlatform';
import { Npc } from '@/entities/Npc';
import { PhaseBlock } from '@/entities/PhaseBlock';
import { PulseLaser } from '@/entities/PulseLaser';
import { SignalSwitch } from '@/entities/SignalSwitch';
import { Charger } from '@/entities/enemies/Charger';
import { Drone } from '@/entities/enemies/Drone';
import { Walker } from '@/entities/enemies/Walker';

/* ------------------------------------------------------------ built-ins */

registerEntity('coin', (scene, spec) => new Coin(scene, spec.x, spec.y));

registerEntity('enemy.walker', (scene, spec) => new Walker(scene, spec.x, spec.y));

registerEntity('goal', (scene, spec) => new Goal(scene, spec.x, spec.y));

registerEntity('platform.moving', (scene, spec) => {
  return new MovingPlatform(scene, spec.x, spec.y, {
    dx: Number(spec.dx ?? 0),
    dy: Number(spec.dy ?? 0),
    speed: Number(spec.speed ?? 80),
  });
});

registerEntity('npc.keeper', (scene, spec) => {
  return new Npc(scene, spec.x, spec.y, {
    name: String(spec.name ?? 'Keeper'),
    lines: Array.isArray(spec.lines) ? spec.lines.map(String) : [],
    texture: typeof spec.texture === 'string' ? spec.texture : undefined,
  });
});

/* ----------------------------------------------------- custom mechanics */

registerEntity('pickup.fragment', (scene, spec) => new DataFragment(scene, spec.x, spec.y));

registerEntity('shard.key', (scene, spec) => new CipherKey(scene, spec.x, spec.y));

registerEntity('gate.locked', (scene, spec) => new LockedGate(scene, spec.x, spec.y));

registerEntity('checkpoint', (scene, spec) => new Checkpoint(scene, spec.x, spec.y));

registerEntity('orb.dash', (scene, spec) => new DashOrb(scene, spec.x, spec.y));

registerEntity('switch.pulse', (scene, spec) => {
  return new SignalSwitch(scene, spec.x, spec.y, {
    channel: typeof spec.channel === 'string' ? spec.channel : 'a',
  });
});

registerEntity('block.phase', (scene, spec) => {
  return new PhaseBlock(scene, spec.x, spec.y, {
    channel: typeof spec.channel === 'string' ? spec.channel : 'a',
    solid: typeof spec.solid === 'boolean' ? spec.solid : true,
  });
});

registerEntity('hazard.laser', (scene, spec) => {
  const dir =
    spec.dir === 'right' || spec.dir === 'up' || spec.dir === 'left' || spec.dir === 'down'
      ? spec.dir
      : 'down';
  return new PulseLaser(scene, spec.x, spec.y, {
    length: Number(spec.length ?? 3),
    dir,
    periodMs: Number(spec.periodMs ?? 2600),
    offsetMs: Number(spec.offsetMs ?? 0),
  });
});

registerEntity('enemy.drone', (scene, spec) => {
  return new Drone(scene, spec.x, spec.y, {
    dx: Number(spec.dx ?? 4),
    dy: Number(spec.dy ?? 0),
    speed: Number(spec.speed ?? 85),
  });
});

registerEntity('enemy.charger', (scene, spec) => new Charger(scene, spec.x, spec.y));

registerEntity('npc.decoder', (scene, spec) => {
  return new Npc(scene, spec.x, spec.y, {
    name: String(spec.name ?? 'Oracle'),
    lines: Array.isArray(spec.lines) ? spec.lines.map(String) : ['Signal clear.'],
    texture: typeof spec.texture === 'string' ? spec.texture : undefined,
  });
});
