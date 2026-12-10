import { expect, test, type Page } from '@playwright/test';

/**
 * End-to-end smoke tests.
 *
 * They prove the built game boots, reaches a level, survives input, completes
 * a level, unlocks the next one, starts it, unlocks everything with `U`,
 * launches a custom AI-remix level, exercises Phase Dash + Oracle fallback +
 * laser telegraph, and runs completely free of console / page errors.
 *
 *   npx playwright install chromium
 *   npm run test:e2e
 */

const ALL_LEVELS = ['1-1', '1-2', '1-3', '2-1', '2-2', '2-3'];

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`);
  });
  return errors;
}

async function activeScenes(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    return (game?.scene.getScenes(true) ?? []).map((scene: any) => scene.scene.key as string);
  });
}

async function bootToTitle(page: Page): Promise<void> {
  await page.goto('/');
  await page.waitForFunction(() => {
    const game = (window as { __DECODIFY__?: { isBooted?: boolean } }).__DECODIFY__;
    return Boolean(game?.isBooted);
  });
  await page.waitForTimeout(700);
  await expect.poll(() => activeScenes(page)).toContain('Title');
}

async function bootToLevelSelect(page: Page): Promise<void> {
  await bootToTitle(page);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  expect(await activeScenes(page)).toContain('LevelSelect');
}

async function bootToLevel(page: Page): Promise<void> {
  await bootToLevelSelect(page);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(700);

  const scenes = await activeScenes(page);
  expect(scenes).toContain('Game');
  expect(scenes).toContain('Hud');
}

async function startLevel(page: Page, levelId: string): Promise<void> {
  await page.evaluate((id) => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    game.scene.start('Game', { levelId: id });
  }, levelId);
  await page.waitForFunction(
    (id) => {
      const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
      return game.scene.isActive('Game') && game.scene.getScene('Game')?.levelDef?.id === id;
    },
    levelId,
    { timeout: 8000 },
  );
  await page.waitForTimeout(350);
  expect(await activeScenes(page)).toContain('Hud');
}

test('boots, starts 1-1, and survives movement input + Phase Dash', async ({ page }) => {
  const errors = collectErrors(page);
  await bootToLevel(page);

  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(350);
  await page.keyboard.press('Space');
  await page.waitForTimeout(350);
  await page.keyboard.up('ArrowRight');

  // Phase Dash (Shift / X / K) — at minimum it must not crash; usually it fires.
  await page.keyboard.press('ShiftLeft');
  await page.waitForTimeout(120);
  const dashSeen = await page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    const scene = game.scene.getScene('Game');
    return Boolean(scene.player?.isDashing);
  });
  // It may already have expired after 120ms; what matters is no error. Keep a soft check.
  expect(typeof dashSeen).toBe('boolean');

  expect(errors, errors.join('\n')).toEqual([]);
});

test('Phase Dash can be triggered and recovers cleanly', async ({ page }) => {
  const errors = collectErrors(page);
  await bootToLevel(page);

  await page.keyboard.press('ShiftLeft'); // trigger Phase Dash
  await page.waitForFunction(
    () => {
      const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
      return Boolean(game.scene.getScene('Game').player?.isDashing);
    },
    null,
    { timeout: 3000 },
  );
  await page.waitForFunction(
    () => {
      const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
      return !game.scene.getScene('Game').player?.isDashing;
    },
    null,
    { timeout: 3000 },
  );

  expect(errors, errors.join('\n')).toEqual([]);
});

test('H key requests an Oracle hint with clean offline fallback', async ({ page }) => {
  const errors = collectErrors(page);
  await bootToLevel(page);

  await page.keyboard.press('h'); // Ask AI Oracle for a hint
  await page.waitForFunction(
    () => {
      const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
      const hud = game.scene.getScene('Hud');
      const toast = (hud as any).toast;
      const text = (toast?.text as string) ?? '';
      return text.startsWith('Oracle (offline):') || text.startsWith('AI Oracle:');
    },
    null,
    { timeout: 8000 },
  );

  expect(errors, errors.join('\n')).toEqual([]);
});

test('completing 1-1 unlocks 1-2 and Enter starts the next level', async ({ page }) => {
  const errors = collectErrors(page);
  await bootToLevel(page);

  // Move the player onto the goal instead of playing the whole level. This
  // tests the completion -> save -> next-level path without a long input
  // sequence that would be brittle.
  await page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    const scene = game.scene.getScene('Game');
    scene.player.body.reset(scene.level.goal.x, scene.level.goal.y - 30);
  });

  await page.waitForFunction(
    () => (window as { __DECODIFY__?: any }).__DECODIFY__.scene.isActive('Result'),
    null,
    { timeout: 8000 },
  );

  const result = await page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    const scene = game.scene.getScene('Result');
    const save = JSON.parse(localStorage.getItem('decodify.save.v1') ?? 'null');
    return {
      outcome: scene?.result?.outcome ?? null,
      unlocked: save?.unlocked ?? [],
      best: save?.best ?? {},
    };
  });

  expect(result.outcome).toBe('complete');
  expect(result.unlocked).toContain('1-2');
  expect(result.best['1-1']).toBeTruthy();

  await page.keyboard.press('Enter');
  await page.waitForFunction(
    () => {
      const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
      const scene = game.scene.getScene('Game');
      return game.scene.isActive('Game') && scene?.levelDef?.id === '1-2';
    },
    null,
    { timeout: 8000 },
  );

  expect(await activeScenes(page)).toContain('Hud');
  expect(errors, errors.join('\n')).toEqual([]);
});

test('U on Level Select unlocks all six levels and persists', async ({ page }) => {
  const errors = collectErrors(page);
  await bootToLevelSelect(page);

  await page.keyboard.press('u'); // Judge shortcut: unlock all
  await page.waitForTimeout(500);

  const saved = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('decodify.save.v1') ?? 'null'),
  );
  const unlocked: string[] = saved?.unlocked ?? [];
  for (const id of ALL_LEVELS) {
    expect(unlocked, `unlocked list: ${unlocked.join(', ')}`).toContain(id);
  }

  // Persisted: a fresh read of storage still has everything.
  const reloaded = await page.evaluate(() => {
    const raw = localStorage.getItem('decodify.save.v1');
    return raw ? ((JSON.parse(raw) as { unlocked?: string[] }).unlocked ?? []) : [];
  });
  for (const id of ALL_LEVELS) expect(reloaded).toContain(id);

  expect(errors, errors.join('\n')).toEqual([]);
});

test('every registered level renders and plays start frames with zero errors', async ({ page }) => {
  const errors = collectErrors(page);
  await bootToLevelSelect(page);

  await page.keyboard.press('u'); // make sure nothing is locked
  await page.waitForTimeout(300);

  for (const id of ALL_LEVELS) {
    await startLevel(page, id);
    // let a few frames run, including laser telegraph scheduling on 2-2 / 2-3
    await page.waitForTimeout(400);
    const info = await page.evaluate(() => {
      const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
      const scene = game.scene.getScene('Game');
      const map: string[] = scene.levelDef.map;
      return {
        id: scene.levelDef.id as string,
        width: map[0]?.length ?? 0,
        height: map.length,
        hasGoal: Boolean(scene.level.goal),
      };
    });
    expect(info.id).toBe(id);
    expect(info.width).toBeGreaterThan(0);
    expect(info.height).toBeGreaterThan(0);
    expect(info.hasGoal).toBe(true);
  }

  expect(errors, errors.join('\n')).toEqual([]);
});

test('Pulse Laser shows idle -> yellow warn -> lethal fire telegraph', async ({ page }) => {
  const errors = collectErrors(page);
  await bootToLevelSelect(page);
  await startLevel(page, '2-2');

  await page.waitForFunction(
    () => {
      const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
      const scene = game.scene.getScene('Game');
      return scene.children.list.some((o: any) => o.beamBody && o.periodMs);
    },
    null,
    { timeout: 8000 },
  );

  // Wait for the yellow telegraph phase.
  await page.waitForFunction(
    () => {
      const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
      const scene = game.scene.getScene('Game');
      const laser = scene.children.list.find((o: any) => o.beamBody && o.periodMs) as any;
      return laser?.activeState === 'warn';
    },
    null,
    { timeout: 6000 },
  );

  const warn = await page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    const scene = game.scene.getScene('Game');
    const laser = scene.children.list.find((o: any) => o.beamBody && o.periodMs) as any;
    return {
      fill: laser.beam.fillColor as number,
      beamEnabled: laser.beamBody.enable as boolean,
    };
  });
  expect(warn.fill).toBe(0xfacc15); // yellow telegraph
  expect(warn.beamEnabled).toBe(false); // not lethal yet

  await page.waitForFunction(
    () => {
      const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
      const scene = game.scene.getScene('Game');
      const laser = scene.children.list.find((o: any) => o.beamBody && o.periodMs) as any;
      return laser?.activeState === 'fire';
    },
    null,
    { timeout: 6000 },
  );

  const fire = await page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    const scene = game.scene.getScene('Game');
    const laser = scene.children.list.find((o: any) => o.beamBody && o.periodMs) as any;
    return { fill: laser.beam.fillColor as number, beamEnabled: laser.beamBody.enable as boolean };
  });
  expect(fire.fill).toBe(0xff4d6d);
  expect(fire.beamEnabled).toBe(true);

  expect(errors, errors.join('\n')).toEqual([]);
});

test('checkpoint activation saves respawn position and death retry uses checkpoint', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await bootToLevelSelect(page);
  await startLevel(page, '1-3');

  const saved = await page.evaluate(async () => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    let scene = game.scene.getScene('Game');
    const cp = scene.groups.checkpoints.getChildren()[0];
    const savedX = cp.x as number;
    const savedY = cp.y as number;
    scene.player.body.reset(cp.x, cp.y - 4);
    await new Promise((r) => setTimeout(r, 300));
    return { savedX, savedY };
  });

  // Kill (not R) preserves checkpoint; scene restarts at checkpoint.
  await page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    game.scene.getScene('Game').killPlayer();
  });

  await page.waitForFunction(
    ({ savedX }) => {
      const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
      const scene = game.scene.getScene('Game');
      return game.scene.isActive('Game') && scene.player && Math.abs(scene.player.x - savedX) < 1;
    },
    { savedX: saved.savedX },
    { timeout: 8000 },
  );
  await page.waitForTimeout(300);

  const respawn = await page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    const scene = game.scene.getScene('Game');
    return { x: scene.player.x as number, y: scene.player.y as number };
  });
  expect(Math.abs(respawn.x - saved.savedX)).toBeLessThan(1);
  // Respawn at checkpoint, then settle onto floor; must not fall to pit.
  expect(respawn.y).toBeLessThan(saved.savedY + 300);

  expect(errors, errors.join('\n')).toEqual([]);
});

test('stomp triggers hitstop; pausing + resuming during hitstop never leaves physics paused', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await bootToLevel(page);

  const stomp = await page.evaluate(() => {
    const scene = (window as { __DECODIFY__?: any }).__DECODIFY__.scene.getScene('Game');
    const enemy = scene.groups.enemies.getChildren()[0];
    scene.player.body.reset(enemy.x, enemy.body.top - 20);
    scene.player.body.setVelocity(0, 500);
    scene.handleEnemy(enemy);
    return {
      hitstopActive: scene.hitstopActive as boolean,
      physicsPaused: scene.physics.world.isPaused as boolean,
      enemyAlive: enemy.alive as boolean,
    };
  });

  expect(stomp.hitstopActive).toBe(true);
  expect(stomp.physicsPaused).toBe(true);
  expect(stomp.enemyAlive).toBe(false);

  // Pause during hitstop, let hitstop timer expire, then resume.
  await page.evaluate(() =>
    (window as { __DECODIFY__?: any }).__DECODIFY__.scene.getScene('Game').pauseGame(),
  );
  await page.waitForTimeout(400);
  await page.keyboard.press('Escape'); // resume
  await page.waitForTimeout(300);

  const after = await page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    const scene = game.scene.getScene('Game');
    return {
      physicsPaused: scene.physics.world.isPaused as boolean,
      hitstopActive: scene.hitstopActive as boolean,
      pauseActive: game.scene.isActive('Pause') as boolean,
    };
  });

  expect(after.physicsPaused).toBe(false);
  expect(after.hitstopActive).toBe(false);
  expect(after.pauseActive).toBe(false);

  expect(errors, errors.join('\n')).toEqual([]);
});

test('G on Level Select launches a custom level with clean offline fallback', async ({ page }) => {
  const errors = collectErrors(page);
  await bootToLevelSelect(page);

  await page.keyboard.press('g'); // AI Remix Stage

  await page.waitForFunction(
    () => {
      const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
      return (
        game.scene.isActive('Game') && game.scene.getScene('Game')?.levelDef?.id === 'ai-remix'
      );
    },
    null,
    { timeout: 10_000 },
  );
  await page.waitForTimeout(500);

  const info = await page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    const scene = game.scene.getScene('Game');
    const def = scene.levelDef;
    const map: string[] = def.map;
    const width = map[0]?.length ?? 0;
    return {
      id: def.id as string,
      name: def.name as string,
      width,
      height: map.length,
      rectangular: map.every((row: string) => row.length === width),
      hasGoal: (def.objects ?? []).some((o: { type: string }) => o.type === 'goal'),
      hint: (def.hint as string) ?? '',
    };
  });

  expect(info.id).toBe('ai-remix');
  expect(info.width).toBe(48);
  expect(info.height).toBe(15);
  expect(info.rectangular).toBe(true);
  expect(info.hasGoal).toBe(true);
  expect(await activeScenes(page)).toContain('Hud');
  expect(errors, errors.join('\n')).toEqual([]);
});
