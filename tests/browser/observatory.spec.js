import { chromium, expect, test } from '@playwright/test';
import { Client } from '@colyseus/sdk';
import { PLAYER_SPEED, STEP_MS } from '../../shared/constants.js';
import {
  ALL_CAPS, CAPS, CENTER_PORTAL, GROVE, GROVE_EXIT, GROVE_TUNE, HOME_TUNE,
  OBSERVATORY, PIANO, PLATES, VILLAGE, WATERFALL, WIND_FLOWERS,
} from '../../shared/lobby.js';

// Guests use only normal sequenced inputs. Await each short batch so the kick
// lines up with the middle of the ball even when the browser is slow.
async function walk({ room, player }, axis, target) {
  const stride = PLAYER_SPEED * STEP_MS / 1000;
  const { mapName } = room.state;
  while (room.state.mapName === mapName && Math.abs(target - player[axis]) > .1) {
    const steps = (target - player[axis]) / stride;
    const count = Math.min(4, Math.ceil(Math.abs(steps)));
    let seq = player.lastInputSeq;
    for (let i = 0; i < count; i++) {
      room.send('input', { seq: ++seq, x: 0, y: 0, [axis]: Math.max(-1, Math.min(1, steps / count)) });
    }
    await expect.poll(() => player.lastInputSeq, { intervals: [20] }).toBe(seq);
  }
}

async function visit(guest, point) {
  const { mapName } = guest.room.state;
  await walk(guest, 'x', point.x);
  if (guest.room.state.mapName === mapName) await walk(guest, 'y', point.y);
}

async function playTune(guest, tune) {
  for (const note of tune) {
    const key = PIANO[note - 1];
    await visit(guest, { x: key.x + key.width / 2, y: key.y + key.height / 2 });
  }
}

test('the waterfall and both piano riddles take the whole party through three playgrounds and back', async ({ baseURL }, testInfo) => {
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
    const vega = rooms[0].state.hostId;
    async function together(mapName) {
      await expect(page.locator('#round-label')).toHaveText(mapName === 'Village' ? 'Free play' : mapName);
      await expect.poll(() => rooms.every(({ state }) =>
        state.mapName === mapName && state.players.size === 4 && state.players.get(vega)?.connected)).toBe(true);
      await expect(board).toBeVisible();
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
    await together(OBSERVATORY);
    await expect(page.locator('#start-button')).toBeEnabled();
    await expect(page.locator('#game-container')).toHaveAccessibleName(/1, 2, 1.*6, 7, 8, 7/);
    await board.screenshot({ path: testInfo.outputPath('observatory.png') });
    await page.reload();
    await together(OBSERVATORY);
    await page.locator('#game-container').focus();
    await page.keyboard.down('ArrowDown');
    try { await expect.poll(() => rooms[0].state.pianoNotes, { intervals: [30] }).toBeGreaterThan(0); }
    finally { await page.keyboard.up('ArrowDown'); }
    await page.keyboard.down('ArrowUp');
    try { await expect.poll(() => rooms[0].state.pianoNotes, { intervals: [30] }).toBe(0); }
    finally { await page.keyboard.up('ArrowUp'); }

    // One person solves each riddle and another walks through the new portal.
    const [orion, luna, sol] = guests;
    expect(orion.room.state.starPortal).toBe('');
    await playTune(sol, GROVE_TUNE);
    await expect.poll(() => rooms.every(room => room.state.starPortal === GROVE)).toBe(true);
    await expect(page.locator('.village-guide')).toContainText(GROVE);
    await board.screenshot({ path: testInfo.outputPath('grove-portal.png') });
    await visit(orion, CENTER_PORTAL);
    await together(GROVE);
    await board.screenshot({ path: testInfo.outputPath('grove.png') });

    await Promise.all([visit(orion, CAPS[0]), visit(luna, CAPS[1])]);
    await expect.poll(() => rooms.every(room => room.state.litCaps === 0b00011)).toBe(true);
    await page.reload();
    await together(GROVE);
    expect(orion.room.state.litCaps).toBe(0b00011);
    // The original browser's first refresh passed the controls to Orion.
    await expect(page.locator('#start-button')).toBeHidden();
    orion.room.send('gameSelection', 'sequential');
    await expect(page.locator('#game-selection')).toHaveValue('sequential');
    await Promise.all([visit(orion, CAPS[2]), visit(luna, CAPS[4]), visit(sol, CAPS[3])]);
    await expect.poll(() => rooms.every(room => room.state.litCaps === ALL_CAPS)).toBe(true);
    await expect(page.locator('.village-guide')).toContainText('fireflies');
    await board.screenshot({ path: testInfo.outputPath('grove-lit.png') });

    // Stop just inside the flower. The next step is twice the normal stride.
    const flower = WIND_FLOWERS[0];
    await visit(orion, { x: flower.x, y: flower.y + 28 });
    const expiry = orion.player.windUntilMs;
    expect(expiry).toBeGreaterThan(orion.room.state.tick * STEP_MS);
    await expect.poll(() => rooms.every(room => room.state.players.get(orion.player.id).windUntilMs === expiry)).toBe(true);
    await visit(sol, GROVE_EXIT);
    await together(OBSERVATORY);
    await playTune(orion, HOME_TUNE);
    await expect.poll(() => rooms.every(room => room.state.starPortal === 'Village')).toBe(true);
    await expect(page.locator('.village-guide')).toContainText('Village');
    await board.screenshot({ path: testInfo.outputPath('home-portal.png') });
    await visit(luna, CENTER_PORTAL);
    await together('Village');
    await expect(page.locator('.village-guide')).toContainText('waterfall turned pink');
    orion.room.send('gameSelection', 'vote');
    orion.room.send('start');
    await expect(page.locator('#vote-panel')).toBeVisible();
    expect(errors).toEqual([]);
  } finally {
    await Promise.all(rooms.map(room => room.leave()));
    await browser.close();
  }
});
