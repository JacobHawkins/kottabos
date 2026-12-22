import { chromium, expect, test } from '@playwright/test';
import { Client } from '@colyseus/sdk';
import { PLAYER_SPEED, STEP_MS } from '../../shared/constants.js';
import { OBSERVATORY, PLATES, VILLAGE, WATERFALL } from '../../shared/lobby.js';

// Guests use only normal sequenced inputs. Await each short batch so the kick
// lines up with the middle of the ball even when the browser is slow.
async function walk({ room, player }, axis, target) {
  const stride = PLAYER_SPEED * STEP_MS / 1000;
  while (room.state.mapName === 'Village' && Math.abs(target - player[axis]) > .1) {
    const steps = (target - player[axis]) / stride;
    const count = Math.min(4, Math.ceil(Math.abs(steps)));
    let seq = player.lastInputSeq;
    for (let i = 0; i < count; i++) {
      room.send('input', { seq: ++seq, x: 0, y: 0, [axis]: Math.max(-1, Math.min(1, steps / count)) });
    }
    await expect.poll(() => player.lastInputSeq, { intervals: [20] }).toBe(seq);
  }
}

test('a village goal unlocks a shared waterfall trip and the new playground survives refresh', async ({ baseURL }, testInfo) => {
  const browser = await chromium.launch({ channel: process.env.TEST_HOST_BROWSER || 'chrome' });
  const rooms = [], errors = [];
  try {
    const page = await browser.newPage({ viewport: { width: 1536, height: 900 } });
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(baseURL);
    await page.locator('#nickname').fill('Vega');
    await page.locator('#create-party').click();
    const board = page.locator('#game-container canvas');
    await expect(board).toBeVisible();
    const code = await page.locator('#party-code').innerText();
    const guests = [];
    for (const name of ['Orion', 'Luna', 'Sol']) {
      const room = await new Client(baseURL).joinById(code, { name });
      rooms.push(room);
      for (const message of ['welcome', 'notice', 'pong']) room.onMessage(message, () => {});
      const player = () => [...(room.state.players?.values() || [])].find(p => p.name === name);
      await expect.poll(player).toBeTruthy();
      guests.push({ room, player: player() });
    }
    const center = VILLAGE.width / 2;
    await Promise.all(guests.map(async (guest, i) => {
      if (i < 2) {
        await walk(guest, 'x', PLATES[i].x);
        await walk(guest, 'y', PLATES[i].y);
      } else {
        await walk(guest, 'y', 280);
        await walk(guest, 'x', center);
      }
    }));
    await expect(page.locator('.village-guide')).toContainText('gate is open');
    await walk(guests[2], 'y', 260);
    await expect(page.locator('.village-guide')).toContainText('waterfall turned pink');
    await board.screenshot({ path: testInfo.outputPath('waterfall.png') });
    // Someone other than the kicker can lead everyone through.
    await walk(guests[0], 'y', 310);
    await walk(guests[0], 'x', center);
    await walk(guests[0], 'y', WATERFALL.y);
    await expect(page.locator('#round-label')).toHaveText(OBSERVATORY);
    await expect.poll(() => rooms.every(room => room.state.mapName === OBSERVATORY)).toBe(true);
    await expect(page.locator('#start-button')).toBeEnabled();
    await board.screenshot({ path: testInfo.outputPath('observatory.png') });
    await page.reload();
    await expect(page.locator('#round-label')).toHaveText(OBSERVATORY);
    await expect(board).toBeVisible();
    await page.locator('#game-container').focus();
    await page.keyboard.down('ArrowDown');
    try { await expect.poll(() => rooms[0].state.pianoNotes, { intervals: [30] }).toBeGreaterThan(0); }
    finally { await page.keyboard.up('ArrowDown'); }
    expect(rooms[0].state.players.size).toBe(4);
    expect(errors).toEqual([]);
  } finally {
    await Promise.all(rooms.map(room => room.leave()));
    await browser.close();
  }
});
