import Phaser from 'phaser';
import { seededRandom } from '@/utils/math';

/**
 * All art in the starter is **generated at runtime** with the canvas API.
 *
 * That is a deliberate choice:
 *  - no external asset downloads, no licensing questions
 *  - every pixel is replaceable — see docs/ASSETS.md
 *  - participants can read exactly how a sprite is made
 *
 * To use your own art, drop a PNG in `public/assets/` and either load it in
 * PreloadScene or replace a generator here.
 */

export const TEX = {
  hero: 'hero',
  walker: 'walker',
  drone: 'drone',
  charger: 'charger',
  npc: 'npc',
  coin: 'coin',
  fragment: 'fragment',
  cipherKey: 'cipher-key',
  lockedGate: 'locked-gate',
  checkpoint: 'checkpoint',
  dashOrb: 'dash-orb',
  signalSwitch: 'signal-switch',
  phaseBlock: 'phase-block',
  laserEmitter: 'laser-emitter',
  goal: 'goal',
  spring: 'spring',
  spike: 'spike',
  platform: 'platform',
  particle: 'particle',
  tileGrass: 'tile-grass',
  tileDirt: 'tile-dirt',
  tileOneway: 'tile-oneway',
} as const;

/** The hero sheet is 8 frames of 32×32, laid out left to right. */
export const HERO_FRAME_SIZE = 32;
export const HERO_FRAME_COUNT = 8;

type Ctx = CanvasRenderingContext2D;

function makeCanvas(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  draw: (ctx: Ctx) => void,
): void {
  if (scene.textures.exists(key)) return;
  const texture = scene.textures.createCanvas(key, width, height);
  if (!texture) return;
  const ctx = texture.getContext();
  ctx.imageSmoothingEnabled = false;
  draw(ctx);
  texture.refresh();
}

function rounded(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function circle(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.closePath();
}

/* ------------------------------------------------------------------ tiles */

function drawDirt(ctx: Ctx): void {
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(0, 0, 32, 32);

  // subtle banding so large ground masses do not look flat
  ctx.fillStyle = 'rgba(0, 0, 0, 0.10)';
  ctx.fillRect(0, 22, 32, 10);

  const rand = seededRandom(7);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
  for (let i = 0; i < 9; i++) {
    ctx.fillRect(Math.floor(rand() * 28), 10 + Math.floor(rand() * 20), 3, 2);
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  for (let i = 0; i < 5; i++) {
    ctx.fillRect(Math.floor(rand() * 28), 4 + Math.floor(rand() * 16), 2, 2);
  }

  ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, 31, 31);
}

function drawGrassTop(ctx: Ctx): void {
  drawDirt(ctx);

  ctx.fillStyle = '#4fae56';
  ctx.fillRect(0, 0, 32, 9);
  ctx.fillStyle = '#6fd272';
  ctx.fillRect(0, 0, 32, 4);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
  ctx.fillRect(0, 9, 32, 2);

  // little blades poking down into the dirt
  ctx.fillStyle = '#4fae56';
  for (let i = 0; i < 4; i++) {
    const x = 3 + i * 8;
    ctx.fillRect(x, 9, 3, 3);
    ctx.fillRect(x + 1, 12, 1, 2);
  }
}

function drawOneway(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = '#c98a4b';
  ctx.fillRect(0, 6, 32, 8);
  ctx.fillStyle = '#e8ab63';
  ctx.fillRect(0, 6, 32, 3);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
  ctx.fillRect(0, 12, 32, 2);
  // a hint of support so the platform reads as solid
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.fillRect(6, 14, 3, 4);
  ctx.fillRect(23, 14, 3, 4);
}

function drawSpike(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = '#3d4450';
  ctx.fillRect(2, 26, 28, 5);
  ctx.fillStyle = '#c9d1d9';
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    const x = 2 + i * 7;
    ctx.beginPath();
    ctx.moveTo(x, 26);
    ctx.lineTo(x + 3.5, 12);
    ctx.lineTo(x + 7, 26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  for (let i = 0; i < 4; i++) {
    const x = 2 + i * 7;
    ctx.fillRect(x + 3, 16, 1, 8);
  }
}

function drawSpring(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  // base
  ctx.fillStyle = '#4b5563';
  ctx.fillRect(3, 27, 26, 5);
  // coil
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(9, 26);
  ctx.lineTo(23, 23);
  ctx.lineTo(9, 20);
  ctx.lineTo(23, 17);
  ctx.stroke();
  // top plate
  ctx.fillStyle = '#ef476f';
  rounded(ctx, 4, 11, 24, 7, 3);
  ctx.fill();
  ctx.fillStyle = '#ff7a99';
  ctx.fillRect(6, 11, 20, 3);
}

function drawPlatform(ctx: Ctx): void {
  ctx.clearRect(0, 0, 96, 24);
  ctx.fillStyle = '#b07a3c';
  rounded(ctx, 0, 2, 96, 18, 5);
  ctx.fill();
  ctx.fillStyle = '#d79a55';
  ctx.fillRect(2, 3, 92, 5);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.fillRect(2, 17, 92, 3);
  ctx.fillStyle = '#5d3d1c';
  [10, 48, 86].forEach((x) => {
    circle(ctx, x, 11, 2);
    ctx.fill();
  });
}

/* ------------------------------------------------------------------- items */

function drawFragment(ctx: Ctx): void {
  ctx.clearRect(0, 0, 26, 26);
  ctx.fillStyle = '#0ea5e9';
  ctx.beginPath();
  ctx.moveTo(13, 1);
  ctx.lineTo(24, 13);
  ctx.lineTo(13, 25);
  ctx.lineTo(2, 13);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#5eead4';
  ctx.beginPath();
  ctx.moveTo(13, 4);
  ctx.lineTo(21, 13);
  ctx.lineTo(13, 22);
  ctx.lineTo(5, 13);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#e0f2fe';
  ctx.beginPath();
  ctx.moveTo(13, 7);
  ctx.lineTo(17, 13);
  ctx.lineTo(13, 16);
  ctx.lineTo(9, 13);
  ctx.closePath();
  ctx.fill();
}

function drawCipherKey(ctx: Ctx): void {
  ctx.clearRect(0, 0, 28, 28);
  // keycard / circuit key
  ctx.fillStyle = '#0f172a';
  rounded(ctx, 3, 5, 22, 18, 4);
  ctx.fill();
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2;
  rounded(ctx, 3, 5, 22, 18, 4);
  ctx.stroke();

  ctx.fillStyle = '#facc15';
  rounded(ctx, 6, 9, 7, 7, 2);
  ctx.fill();
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(15, 10, 7, 2);
  ctx.fillRect(15, 14, 5, 2);
  ctx.fillStyle = '#7ef2d0';
  circle(ctx, 19, 19, 1.5);
  ctx.fill();
}

function drawLockedGate(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 64);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(4, 0, 24, 64);
  ctx.fillStyle = '#ef476f';
  for (let y = 4; y < 60; y += 10) {
    ctx.fillRect(8, y, 16, 4);
  }
  ctx.fillStyle = '#0f172a';
  rounded(ctx, 6, 22, 20, 20, 4);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2;
  rounded(ctx, 6, 22, 20, 20, 4);
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  circle(ctx, 16, 31, 3);
  ctx.fill();
  ctx.fillRect(14.5, 32, 3, 5);
}

function drawCheckpoint(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 48);
  ctx.fillStyle = '#334155';
  ctx.fillRect(13, 12, 6, 36);
  ctx.fillStyle = '#64748b';
  ctx.fillRect(8, 44, 16, 4);
  // beacon orb
  circle(ctx, 16, 12, 8);
  ctx.fillStyle = '#1e293b';
  ctx.fill();
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2;
  ctx.stroke();
  circle(ctx, 16, 12, 4);
  ctx.fillStyle = '#7ef2d0';
  ctx.fill();
}

function drawDashOrb(ctx: Ctx): void {
  ctx.clearRect(0, 0, 28, 28);
  circle(ctx, 14, 14, 12);
  ctx.fillStyle = 'rgba(0, 240, 255, 0.22)';
  ctx.fill();
  circle(ctx, 14, 14, 8);
  ctx.fillStyle = '#06b6d4';
  ctx.fill();
  ctx.strokeStyle = '#a5f3fc';
  ctx.lineWidth = 2;
  ctx.stroke();
  // arrow chevron inside
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(11, 9);
  ctx.lineTo(19, 14);
  ctx.lineTo(11, 19);
  ctx.closePath();
  ctx.fill();
}

function drawSignalSwitch(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = '#334155';
  rounded(ctx, 4, 24, 24, 8, 3);
  ctx.fill();
  ctx.fillStyle = '#a855f7';
  rounded(ctx, 7, 16, 18, 9, 3);
  ctx.fill();
  ctx.fillStyle = '#e9d5ff';
  ctx.fillRect(10, 18, 12, 2);
}

function drawPhaseBlock(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = '#1e1b4b';
  ctx.fillRect(0, 0, 32, 32);
  ctx.strokeStyle = '#a855f7';
  ctx.lineWidth = 2;
  ctx.strokeRect(1.5, 1.5, 29, 29);
  ctx.fillStyle = '#c084fc';
  ctx.fillRect(6, 6, 20, 3);
  ctx.fillRect(6, 23, 20, 3);
  ctx.fillStyle = '#7e22ce';
  ctx.fillRect(10, 12, 12, 8);
}

function drawLaserEmitter(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = '#334155';
  rounded(ctx, 4, 4, 24, 24, 5);
  ctx.fill();
  ctx.fillStyle = '#ef476f';
  circle(ctx, 16, 16, 6);
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  circle(ctx, 16, 16, 2.5);
  ctx.fill();
}

function drawDrone(ctx: Ctx): void {
  ctx.clearRect(0, 0, 64, 32);
  const frame = (ox: number, hover: number) => {
    // rotors
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(ox + 4, 6 + hover, 10, 2);
    ctx.fillRect(ox + 18, 6 + hover, 10, 2);
    // chassis
    ctx.fillStyle = '#0284c7';
    rounded(ctx, ox + 6, 9 + hover, 20, 14, 6);
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    rounded(ctx, ox + 8, 10 + hover, 16, 5, 4);
    ctx.fill();
    // scanner eye
    ctx.fillStyle = '#0f172a';
    rounded(ctx, ox + 10, 14 + hover, 12, 6, 2);
    ctx.fill();
    ctx.fillStyle = '#fb7185';
    circle(ctx, ox + 16, 17 + hover, 2.2);
    ctx.fill();
  };
  frame(0, 0);
  frame(32, 2);
}

function drawCharger(ctx: Ctx): void {
  ctx.clearRect(0, 0, 64, 32);
  const frame = (ox: number, shift: number) => {
    // heavy armored hull
    ctx.fillStyle = '#dc2626';
    rounded(ctx, ox + 4, 8, 24, 18, 5);
    ctx.fill();
    ctx.fillStyle = '#f87171';
    rounded(ctx, ox + 6, 9, 20, 6, 4);
    ctx.fill();
    // visor
    ctx.fillStyle = '#18181b';
    ctx.fillRect(ox + 6, 15, 20, 5);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(ox + 8, 16, 6, 3);
    ctx.fillRect(ox + 18, 16, 6, 3);
    // treads
    ctx.fillStyle = '#27272a';
    rounded(ctx, ox + 5 + shift, 26, 9, 5, 2);
    ctx.fill();
    rounded(ctx, ox + 18 - shift, 26, 9, 5, 2);
    ctx.fill();
  };
  frame(0, 0);
  frame(32, 2);
}

function drawCoin(ctx: Ctx): void {
  ctx.clearRect(0, 0, 24, 24);
  circle(ctx, 12, 12, 10);
  ctx.fillStyle = '#c98a12';
  ctx.fill();
  circle(ctx, 12, 12, 8);
  ctx.fillStyle = '#ffd166';
  ctx.fill();
  circle(ctx, 12, 12, 5);
  ctx.fillStyle = '#f2b632';
  ctx.fill();
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(9, 8, 3, Math.PI * 0.9, Math.PI * 1.7);
  ctx.strokeStyle = '#fff3c4';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#b8790a';
  ctx.fillRect(11, 7, 2, 10);
}

function drawGoal(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 96);
  // pole
  ctx.fillStyle = '#b9c2cc';
  ctx.fillRect(13, 6, 6, 90);
  ctx.fillStyle = '#e8eef4';
  ctx.fillRect(13, 6, 2, 90);
  // ball on top
  circle(ctx, 16, 6, 4);
  ctx.fillStyle = '#ffd166';
  ctx.fill();
  // flag
  ctx.fillStyle = '#ef476f';
  ctx.beginPath();
  ctx.moveTo(19, 10);
  ctx.lineTo(31, 18);
  ctx.lineTo(19, 26);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ff8ba5';
  ctx.beginPath();
  ctx.moveTo(19, 10);
  ctx.lineTo(26, 14);
  ctx.lineTo(19, 18);
  ctx.closePath();
  ctx.fill();
}

function drawNpc(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  // antenna
  ctx.strokeStyle = '#9fb4cc';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(16, 7);
  ctx.lineTo(16, 3);
  ctx.stroke();
  circle(ctx, 16, 3, 2);
  ctx.fillStyle = '#ffd166';
  ctx.fill();
  // body
  ctx.fillStyle = '#5aa9f2';
  rounded(ctx, 7, 7, 18, 20, 7);
  ctx.fill();
  ctx.fillStyle = '#8ac6ff';
  rounded(ctx, 9, 8, 14, 8, 5);
  ctx.fill();
  // visor
  ctx.fillStyle = '#122030';
  rounded(ctx, 9, 14, 14, 7, 3);
  ctx.fill();
  ctx.fillStyle = '#7ef2d0';
  circle(ctx, 13, 17, 1.6);
  ctx.fill();
  circle(ctx, 19, 17, 1.6);
  ctx.fill();
  // feet
  ctx.fillStyle = '#2f5f8f';
  rounded(ctx, 8, 26, 6, 4, 2);
  ctx.fill();
  rounded(ctx, 18, 26, 6, 4, 2);
  ctx.fill();
}

function drawWalker(ctx: Ctx): void {
  // two 32×32 frames side by side
  ctx.clearRect(0, 0, 64, 32);
  const frame = (ox: number, squash: number, footShift: number) => {
    const h = 18 + squash;
    const top = 30 - h;
    ctx.fillStyle = '#8f5cf7';
    rounded(ctx, ox + 6, top, 20, h, 8);
    ctx.fill();
    ctx.fillStyle = '#b58bff';
    rounded(ctx, ox + 8, top + 2, 16, 7, 5);
    ctx.fill();

    // eyes
    ctx.fillStyle = '#ffffff';
    circle(ctx, ox + 12, top + 8, 3);
    ctx.fill();
    circle(ctx, ox + 20, top + 8, 3);
    ctx.fill();
    ctx.fillStyle = '#241a12';
    circle(ctx, ox + 12.8, top + 8.4, 1.4);
    ctx.fill();
    circle(ctx, ox + 20.8, top + 8.4, 1.4);
    ctx.fill();

    // feet
    ctx.fillStyle = '#4a2f99';
    rounded(ctx, ox + 7 + footShift, 27, 7, 4, 2);
    ctx.fill();
    rounded(ctx, ox + 18 - footShift, 27, 7, 4, 2);
    ctx.fill();
  };
  frame(0, 0, 1);
  frame(32, 2, -1);
}

function drawHero(ctx: Ctx): void {
  const ink = '#241a12';
  const body = '#f7a83c';
  const bodyDark = '#d9842a';
  const scarf = '#ef476f';
  const shoe = '#2c2f3a';

  const drawFrame = (index: number) => {
    const ox = index * HERO_FRAME_SIZE;
    ctx.save();
    ctx.clearRect(ox, 0, 32, 32);

    const isRun = index >= 1 && index <= 4;
    const phase = isRun ? index - 1 : 0;
    const bob = isRun && phase % 2 === 1 ? 1 : 0;
    const hurt = index === 7;

    let footA = 26;
    let footB = 26;
    let offA = -6;
    let offB = 2;

    if (isRun) {
      const swing = [0, 2, 0, -2][phase] ?? 0;
      const lift = [0, 1, 0, 1][phase] ?? 0;
      offA = -6 + swing;
      offB = 2 - swing;
      footA = 26 - lift;
      footB = 26 - (1 - lift);
    } else if (index === 5) {
      // jump: feet tucked
      footA = 24;
      footB = 24;
      offA = -5;
      offB = 1;
    } else if (index === 6) {
      // fall: feet spread
      offA = -8;
      offB = 4;
    } else if (hurt) {
      footA = 25;
      footB = 25;
      offA = -8;
      offB = 4;
    }

    // shoes
    ctx.fillStyle = shoe;
    rounded(ctx, ox + 16 + offA, footA, 6, 4, 2);
    ctx.fill();
    rounded(ctx, ox + 16 + offB, footB, 6, 4, 2);
    ctx.fill();

    // body
    ctx.fillStyle = body;
    rounded(ctx, ox + 8, 7 + bob, 16, 20, 7);
    ctx.fill();
    ctx.fillStyle = bodyDark;
    rounded(ctx, ox + 8, 21 + bob, 16, 6, 5);
    ctx.fill();

    // scarf
    ctx.fillStyle = scarf;
    rounded(ctx, ox + 8, 16 + bob, 16, 4, 2);
    ctx.fill();
    ctx.fillRect(ox + 21, 18 + bob, 5, 3);

    // eyes
    ctx.fillStyle = '#ffffff';
    circle(ctx, ox + 13, 12.5 + bob, 2.9);
    ctx.fill();
    circle(ctx, ox + 20, 12.5 + bob, 2.9);
    ctx.fill();

    if (hurt) {
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.4;
      [13, 20].forEach((x) => {
        ctx.beginPath();
        ctx.moveTo(ox + x - 1.6, 11 + bob);
        ctx.lineTo(ox + x + 1.6, 14.2 + bob);
        ctx.moveTo(ox + x + 1.6, 11 + bob);
        ctx.lineTo(ox + x - 1.6, 14.2 + bob);
        ctx.stroke();
      });
    } else {
      ctx.fillStyle = ink;
      circle(ctx, ox + 14, 13.2 + bob, 1.3);
      ctx.fill();
      circle(ctx, ox + 21, 13.2 + bob, 1.3);
      ctx.fill();
    }

    // arms
    ctx.fillStyle = body;
    if (index === 5) {
      rounded(ctx, ox + 5, 10 + bob, 4, 8, 2);
      ctx.fill();
    } else {
      rounded(ctx, ox + 5, 15 + bob, 4, 7, 2);
      ctx.fill();
      rounded(ctx, ox + 23, 15 + bob, 4, 7, 2);
      ctx.fill();
    }

    // outline
    ctx.strokeStyle = 'rgba(36, 26, 18, 0.55)';
    ctx.lineWidth = 1;
    rounded(ctx, ox + 8, 7 + bob, 16, 20, 7);
    ctx.stroke();

    ctx.restore();
  };

  for (let i = 0; i < HERO_FRAME_COUNT; i++) drawFrame(i);
}

/* ------------------------------------------------------------------- entry */

export function createGameTextures(scene: Phaser.Scene): void {
  makeCanvas(scene, TEX.tileDirt, 32, 32, drawDirt);
  makeCanvas(scene, TEX.tileGrass, 32, 32, drawGrassTop);
  makeCanvas(scene, TEX.tileOneway, 32, 32, drawOneway);
  makeCanvas(scene, TEX.spike, 32, 32, drawSpike);
  makeCanvas(scene, TEX.spring, 32, 32, drawSpring);
  makeCanvas(scene, TEX.platform, 96, 24, drawPlatform);
  makeCanvas(scene, TEX.coin, 24, 24, drawCoin);
  makeCanvas(scene, TEX.fragment, 26, 26, drawFragment);
  makeCanvas(scene, TEX.cipherKey, 28, 28, drawCipherKey);
  makeCanvas(scene, TEX.lockedGate, 32, 64, drawLockedGate);
  makeCanvas(scene, TEX.checkpoint, 32, 48, drawCheckpoint);
  makeCanvas(scene, TEX.dashOrb, 28, 28, drawDashOrb);
  makeCanvas(scene, TEX.signalSwitch, 32, 32, drawSignalSwitch);
  makeCanvas(scene, TEX.phaseBlock, 32, 32, drawPhaseBlock);
  makeCanvas(scene, TEX.laserEmitter, 32, 32, drawLaserEmitter);
  makeCanvas(scene, TEX.goal, 32, 96, drawGoal);
  makeCanvas(scene, TEX.npc, 32, 32, drawNpc);
  makeCanvas(scene, TEX.walker, 64, 32, drawWalker);
  makeCanvas(scene, TEX.drone, 64, 32, drawDrone);
  makeCanvas(scene, TEX.charger, 64, 32, drawCharger);
  makeCanvas(scene, TEX.particle, 8, 8, (ctx) => {
    circle(ctx, 4, 4, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  });

  // Hero, walker, drone, and charger are strips, so we slice them into frames manually.
  makeCanvas(scene, TEX.hero, HERO_FRAME_SIZE * HERO_FRAME_COUNT, HERO_FRAME_SIZE, (ctx) => {
    drawHero(ctx);
  });
  addStripFrames(scene, TEX.hero, HERO_FRAME_COUNT, HERO_FRAME_SIZE);

  addStripFrames(scene, TEX.walker, 2, 32);
  addStripFrames(scene, TEX.drone, 2, 32);
  addStripFrames(scene, TEX.charger, 2, 32);
}

function addStripFrames(scene: Phaser.Scene, key: string, count: number, size: number): void {
  const texture = scene.textures.get(key);
  if (texture.frameTotal > 1) return;
  for (let i = 0; i < count; i++) {
    texture.add(i, 0, i * size, 0, size, size);
  }
}
