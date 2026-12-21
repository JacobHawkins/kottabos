import { chromium, expect, test } from '@playwright/test';
import { Client } from '@colyseus/sdk';
import { BRINK } from '../../shared/brink.js';

test('Village ball, Brink ring-out, scroll-safe taps and keyboard throws', async ({ baseURL }, testInfo) => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const errors = [], rooms = [];
  page.on('pageerror', e => errors.push(e.message));
  try {
    await page.goto(baseURL);
    await page.locator('#nickname').fill('Poppy');
    await page.locator('#create-party').tap();
    await expect(page.locator('#party-code')).toHaveText(/^[A-Z]{6}$/);
    const code = await page.locator('#party-code').innerText();
    for (const name of ['Sage', 'Ollie', 'Flint']) {
      const room = await new Client(baseURL).joinById(code, { name });
      for (const message of ['welcome', 'notice', 'pong']) room.onMessage(message, () => {});
      rooms.push(room);
    }
    const state = () => rooms[0].state;
    const me = () => [...state().players.values()].find(p => p.name === 'Poppy');
    await expect.poll(() => state()?.players?.size).toBe(4);
    const board = page.locator('#game-container');
    const canvas = board.locator('canvas');
    await expect(canvas).toBeVisible();
    await board.focus();
    // Walk into the ball and verify the kick over a second connection.
    await page.keyboard.down('ArrowDown');
    try { await expect.poll(() => me().y, { intervals: [20] }).toBeGreaterThan(230); }
    finally { await page.keyboard.up('ArrowDown'); }
    await page.keyboard.down('ArrowRight');
    try { await expect.poll(() => Math.abs(state().ball.vx), { intervals: [20] }).toBeGreaterThan(30); }
    finally { await page.keyboard.up('ArrowRight'); }

    await page.locator('#start-button').tap();
    await page.locator('[data-choice=brink]').tap();
    await expect(page.locator('#phase-label')).toHaveAttribute('data-phase', 'playing');
    await expect(page.locator('#timer-label')).toHaveText('EDGE MOVES IN');
    await expect(page.locator('#party-audio')).toHaveAttribute('src', /smash-yoshi/);
    await board.focus();
    await page.keyboard.down('ArrowLeft');
    try { await expect(page.locator('#rock-status')).toHaveText('Rock ready'); }
    finally { await page.keyboard.up('ArrowLeft'); }
    await expect(page.locator('#joystick')).toBeHidden();
    await expect(canvas).toBeInViewport();
    const { x, y, width, height } = await canvas.boundingBox();
    const cx = x + width / 2, cy = y + height / 2;
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx, cy + 28);
    await page.mouse.up();
    await page.touchscreen.tap(cx, cy);
    await expect.poll(() => state().rocks.length, { intervals: [25] }).toBe(1);
    const rock = state().rocks[0];
    expect(rock.owner).toBe(me().id);
    expect(Math.abs(rock.x - BRINK.width / 2)).toBeLessThan(3);
    expect(Math.abs(rock.y - BRINK.height / 2)).toBeLessThan(3);
    await expect(page.locator('#rock-status')).toContainText('Rock in');
    await page.screenshot({ path: testInfo.outputPath('brink-flight.png') });
    await page.locator('#game-container').focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('#rock-status')).toHaveText('Rock ready');
    await page.keyboard.press('Enter');
    await expect.poll(() => state().rocks[0]?.x, { intervals: [25] }).toBe(BRINK.width / 2 + BRINK.tileSize / 4);
    await expect(page.locator('#timer-value')).toHaveClass(/urgent/);
    await page.screenshot({ path: testInfo.outputPath('brink-warning.png') });
    expect(errors).toEqual([]);
  } finally {
    await Promise.all(rooms.map(room => room.leave()));
    await browser.close();
  }
});
