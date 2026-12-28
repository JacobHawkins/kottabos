import { chromium, expect, test } from '@playwright/test';
import { Client } from '@colyseus/sdk';
import { MINIGAMES } from '../../shared/party.js';
import { PLAYER_COLORS } from '../../shared/constants.js';
import { BITES } from '../../shared/bites.js';
import { punchAction } from '../../shared/field.js';
import { ESCAPE_WARNING_MS } from '../../shared/ghosts.js';
import { BUN, DOUGH, STATIONS, CRYSTAL, CORE_RADIUS } from '../../shared/coop.js';

// Read the same room patches a second player sees. All host inputs go through the UI.
async function walkTo(page, player, axis, target) {
  const sign = Math.sign(target - player[axis]);
  if (Math.abs(target - player[axis]) <= 8) return;
  const key = axis === 'x' ? (sign > 0 ? 'ArrowRight' : 'ArrowLeft') : (sign > 0 ? 'ArrowDown' : 'ArrowUp');
  await page.locator('#game-container').focus();
  await page.keyboard.down(key);
  try {
    await expect.poll(() => sign * (target - player[axis]), { intervals: [20] }).toBeLessThanOrEqual(8);
  } finally { await page.keyboard.up(key); }
}

async function nudgeRight(page, player, pixels) {
  const start = player.x;
  const stick = page.locator('#joystick');
  await expect(stick).toBeInViewport();
  const { x, y, width, height } = await stick.boundingBox();
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x + width * .92, y: y + height / 2 }] });
  try { await expect.poll(() => player.x - start, { intervals: [20] }).toBeGreaterThan(pixels); }
  finally {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await cdp.detach();
  }
}

async function maze(page, room, me) {
  const hud = page.locator('#rope-hud');
  await nudgeRight(page, me, 36);
  await expect.poll(() => me.distance).toBeGreaterThan(0);
  await page.locator('#game-container').focus();
  await page.keyboard.down('ArrowUp');
  try { await expect(hud).toContainText('Fell!'); }
  finally { await page.keyboard.up('ArrowUp'); }
  await expect(hud).toContainText('Best progress');
  expect(me.alive).toBe(true);
  await expect(page.locator('#joystick')).toHaveAttribute('aria-disabled', 'false');
  const giveUp = page.getByRole('button', { name: 'Give up' });
  await expect(giveUp).toBeInViewport();
  await giveUp.tap();
  const status = page.locator('#rock-status');
  await expect(status).toHaveText('Rock ready');
  await expect(page.locator('#rock-hud')).toContainText('Gave up');
  await expect(giveUp).toBeHidden();
  await expect(page.locator('#joystick')).toBeHidden();
  const board = page.locator('#game-container canvas');
  await board.tap();
  await expect.poll(() => room.state.rocks[0]?.owner, { intervals: [25] }).toBe(me.id);
  const ready = me.rockReadyMs;
  await expect(status).toContainText('Rock in');
  await page.reload();
  await expect(page.locator('#rock-hud')).toContainText('Gave up');
  await expect(giveUp).toBeHidden();
  expect(me.rockReadyMs).toBe(ready);
  await expect(status).toHaveText('Rock ready');
  await board.click();
  await expect.poll(() => me.rockReadyMs).toBeGreaterThan(ready);
  room.send('action', { action: 'giveUp', round: room.state.round });
  await expect.poll(() => room.state.phase).toBe('results');
  expect(me.roundPoints).toBe(2);
}

async function territory(page, room, me) {
  const state = room.state;
  const other = [...state.players.values()].find(p => p.id !== me.id);
  const start = { x: other.x, y: other.y };
  const index = Math.floor(start.y / state.cellSize) * state.columns + Math.floor(start.x / state.cellSize);
  const ownerColor = p => PLAYER_COLORS.indexOf(p.color) + 1;
  await expect.poll(() => state.tiles[index]).toBe(ownerColor(other));
  // Leave a painted tile unoccupied so the phone can cross the field and steal it.
  let seq = 0;
  const bot = setInterval(() => room.send('input', { x: -1, y: 0, seq: ++seq }), 33);
  try { await expect.poll(() => start.x - other.x, { intervals: [40] }).toBeGreaterThan(state.cellSize); }
  finally { clearInterval(bot); }
  const previous = other.fieldScore;
  await nudgeRight(page, me, state.cellSize);
  await expect(page.locator('#rope-hud')).toContainText(/Your tiles [2-9]/);
  await walkTo(page, me, 'x', start.x);
  await walkTo(page, me, 'y', start.y);
  await expect.poll(() => state.tiles[index]).toBe(ownerColor(me));
  expect(other.fieldScore).toBeLessThan(previous);
  await expect(page.locator('#rope-hud')).toContainText('Your tiles ' + me.fieldScore);
  await walkTo(page, me, 'x', other.x + 24);
  const punch = page.locator('#rope-action');
  await expect(punch).toHaveText('Punch');
  await expect(punch).toBeInViewport({ ratio: 1 });
  await punch.tap();
  await expect.poll(() => other.stunnedUntilMs > state.roundElapsedMs, { intervals: [30] }).toBe(true);
  await expect(punch).toBeDisabled();
  await page.screenshot({ path: test.info().outputPath('punch-portrait.png') });
  await expect(punch).toBeEnabled();
  room.send('action', punchAction(state, other));
  await expect.poll(() => punch.textContent(), { intervals: [35] }).toBe('Stunned!');
  await expect.poll(() => page.locator('#rope-hud').textContent(), { intervals: [35] }).toContain('Shielded');
  await expect(punch).toBeEnabled();
}

async function bites(page, room, me) {
  const hud = page.locator('#rope-hud');
  await expect(hud).toContainText('Crumb 1 / Berry 3 / Firefly 7');
  const targets = [...room.state.entities].filter(e => e.kind !== 'firefly');
  targets.sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y));
  const target = targets[0];
  const before = me.fieldScore;
  await walkTo(page, me, 'x', target.x);
  await walkTo(page, me, 'y', target.y);
  await expect.poll(() => room.state.entities.some(e => e.id === target.id)).toBe(false);
  expect(me.fieldScore).toBeGreaterThanOrEqual(before + BITES[target.kind].value);
  await expect(hud).toContainText('Your bites ' + me.fieldScore + ' pts');
  await page.setViewportSize({ width: 844, height: 390 });
  const punch = page.locator('#rope-action');
  await expect(punch).toBeInViewport({ ratio: 1 });
  await expect(page.locator('#joystick')).toBeInViewport({ ratio: 1 });
  const other = [...room.state.players.values()].find(p => p.id !== me.id);
  await walkTo(page, me, 'x', other.x);
  await walkTo(page, me, 'y', other.y - 24);
  await page.keyboard.press('Space');
  await expect.poll(() => other.stunnedUntilMs > room.state.roundElapsedMs, { intervals: [30] }).toBe(true);
  await expect(punch).toBeDisabled();
  await page.screenshot({ path: test.info().outputPath('punch-landscape.png') });
}

async function ghosts(page, room, me) {
  const state = room.state;
  const partner = [...state.players.values()].find(p => p.id !== me.id);
  const hud = page.locator('#rope-hud');
  const lives = page.locator('#hunt-lives');
  await expect(lives).toHaveText('2 team lives');
  await expect(lives).toBeInViewport();
  await expect(page.locator('#timer-label')).toHaveText('MIDNIGHT IN');
  await expect(hud).toContainText('0/7 caught');
  await nudgeRight(page, me, 28);
  // Let the partner find and freeze a moving wisp, then bring the phone
  // player into flashlight range without standing on the trap.
  const wisp = state.entities[0];
  let seq = 0;
  const bot = setInterval(() => {
    const x = wisp.x - partner.x, y = wisp.y - partner.y;
    const distance = Math.hypot(x, y);
    if (distance > 28) room.send('input', { x: x / distance, y: y / distance, seq: ++seq });
  }, 33);
  try {
    await expect.poll(() => Math.hypot(wisp.x - partner.x, wisp.y - partner.y), { intervals: [40] }).toBeLessThan(40);
  } finally { clearInterval(bot); }
  await walkTo(page, me, 'x', wisp.x + (wisp.x < 288 ? 86 : -86));
  await walkTo(page, me, 'y', wisp.y);
  await expect(hud).toContainText('1/7 caught');
  await expect.poll(() => state.entities[0]?.id).not.toBe(wisp.id);
  // Split up so the next targets cannot walk into both players. Watch one
  // escape, reload on the last life and verify a real shared loss.
  await walkTo(page, me, 'x', partner.x < 288 ? 560 : 16);
  await expect.poll(() => state.entities[0].due - state.roundElapsedMs, { intervals: [50] }).toBeLessThan(ESCAPE_WARNING_MS - 150);
  await page.screenshot({ path: test.info().outputPath('escape-warning.png') });
  await expect(lives).toHaveText('Last team life!');
  await expect(hud).toContainText('Ghost escaped!');
  const due = state.entities[0].due;
  await page.reload();
  await expect(lives).toHaveText('Last team life!');
  expect(state.entities[0].due).toBe(due);
  await expect(hud).toContainText('1/7 caught');
  await expect(page.locator('#joystick')).toHaveAttribute('aria-disabled', 'false');
  await expect(page.locator('#result-text')).toHaveText('Out of lives! 1/7 caught · 0 points');
  await expect(page.locator('#team-results li')).toHaveText([/Team loss/, /Team loss/]);
  await page.screenshot({ path: test.info().outputPath('team-loss.png') });
}

async function walkPartner(room, player, target) {
  let seq = player.lastInputSeq;
  const distance = () => Math.hypot(target.x - player.x, target.y - player.y);
  const bot = setInterval(() => {
    const d = distance();
    if (d > 12) room.send('input', { x: (target.x - player.x) / d, y: (target.y - player.y) / d, seq: ++seq });
  }, 33);
  try { await expect.poll(distance, { intervals: [30] }).toBeLessThan(18); }
  finally { clearInterval(bot); }
}

async function desktopShot(page, name) {
  await page.setViewportSize({ width: 1366, height: 768 });
  await expect(page.locator('#game-container canvas')).toBeInViewport();
  await expect(page.locator('#rope-hud')).toBeInViewport();
  await page.screenshot({ path: test.info().outputPath(name + '.png') });
}

async function switches(page, room, me) {
  const state = room.state;
  const partner = [...state.players.values()].find(p => p.id !== me.id);
  const distance = pad => Math.hypot(pad.x - me.x, pad.y - me.y);
  const [mine, theirs] = [...state.entities].sort((a, b) => distance(a) - distance(b));
  const hud = page.locator('#rope-hud');
  await expect(hud).toContainText('0/7 circuits');
  await walkTo(page, me, 'x', mine.x);
  await walkTo(page, me, 'y', mine.y);
  await expect.poll(() => mine.owner).toBe(me.id);
  await expect(hud).toContainText('Stay here · 1 open');
  await desktopShot(page, 'switches');
  await walkPartner(room, partner, theirs);
  await expect.poll(() => state.team.done).toBe(1);
  await expect(hud).toContainText('1/7 circuits');
}

async function bakery(page, room, me) {
  const state = room.state;
  const partner = [...state.players.values()].find(p => p.id !== me.id);
  const [pantry, oven, rack, counter] = STATIONS;
  const hud = page.locator('#rope-hud');
  await expect(hud).toContainText('0/10 served');
  await walkTo(page, me, 'x', pantry.x);
  await walkTo(page, me, 'y', pantry.y);
  await expect.poll(() => me.haul).toBe(DOUGH);
  await expect(hud).toContainText('Dough → Oven');
  await desktopShot(page, 'bakery');
  // The second player can collect and deliver what the first one baked.
  await Promise.all([walkTo(page, me, 'x', oven.x), walkPartner(room, partner, rack)]);
  await expect.poll(() => partner.haul).toBe(BUN);
  await walkPartner(room, partner, counter);
  await expect.poll(() => state.team.done).toBe(1);
  await expect(hud).toContainText('1/10 served');
}

async function meteors(page, room, me) {
  const state = room.state;
  const partner = [...state.players.values()].find(p => p.id !== me.id);
  const hud = page.locator('#rope-hud');
  await expect(page.locator('#hunt-lives')).toHaveText('3 team lives');
  await expect(hud).toContainText('/9 waves');
  await desktopShot(page, 'meteors');
  // Regroup inside the crystal. The random first shot can cross either
  // starting position, so check a deliberate block on the second wave.
  await Promise.all([
    walkTo(page, me, 'x', CRYSTAL.x), walkTo(page, me, 'y', CRYSTAL.y),
    walkPartner(room, partner, CRYSTAL),
  ]);
  await expect.poll(() => state.team.done === 1 && state.gameStage === 'incoming', { intervals: [30] }).toBe(true);
  const { lives } = state.team;
  const angle = state.entities[0].power;
  await walkTo(page, me, 'x', CRYSTAL.x + Math.cos(angle) * (CORE_RADIUS + 24));
  await walkTo(page, me, 'y', CRYSTAL.y + Math.sin(angle) * (CORE_RADIUS + 24));
  await expect.poll(() => state.team.done, { intervals: [30] }).toBe(2);
  expect(state.team.lives).toBe(lives);
  await expect(hud).toContainText('2/9 waves');
}

for (const [gameId, play] of Object.entries({ maze, territory, bites, ghosts, switches, bakery, meteors })) {
  test(MINIGAMES[gameId] + ' starts by vote and responds to player movement', async ({ baseURL }) => {
    const browser = await chromium.launch({ channel: process.env.TEST_HOST_BROWSER || 'chrome' });
    let room;
    try {
      const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.goto(baseURL);
      await page.locator('#nickname').fill('Scout');
      await page.locator('#create-party').tap();
      await expect(page.locator('#start-button')).toBeVisible();
      room = await new Client(baseURL).joinById(await page.locator('#party-code').innerText(), { name: 'Guide' });
      for (const message of ['welcome', 'notice', 'pong', 'roundRecord']) room.onMessage(message, () => {});
      await page.locator('#start-button').tap();
      await page.locator('[data-choice="' + gameId + '"]').tap();
      await expect(page.locator('#phase-label')).toHaveAttribute('data-phase', 'playing');
      await expect(page.locator('#phase-label')).toHaveText(MINIGAMES[gameId]);
      await expect(page.locator('#game-container canvas')).toBeInViewport();
      if (await page.evaluate(() => Boolean(window.__partyDebug))) {
        await expect.poll(() => page.evaluate(() => {
          const { playerId, renderedCharacters } = window.__partyDebug;
          return [renderedCharacters[playerId]?.label, ...Object.entries(renderedCharacters)
            .filter(([id]) => id !== playerId).map(([, character]) => character.label)];
        })).toEqual(['YOU', '']);
      }
      await expect(page.locator('#joystick')).toHaveAttribute('aria-disabled', 'false');
      await expect.poll(() => room.state.phase).toBe('playing');
      const me = [...room.state.players.values()].find(p => p.name === 'Scout');
      await play(page, room, me);
      expect(errors).toEqual([]);
    } finally {
      if (room) await room.leave();
      await browser.close();
    }
  });
}
