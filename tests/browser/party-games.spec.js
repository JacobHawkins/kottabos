import { chromium, expect, test } from '@playwright/test';
import { Client } from '@colyseus/sdk';
import { MINIGAMES } from '../../shared/party.js';
import { REVEAL_MS } from '../../shared/ferry.js';
import { diveAction } from '../../shared/dive.js';

// Use the same room patches available to an opponent. No test-only messages
// or changes to the server clock are needed to test play after elimination.
const quick = { intervals: [35] };
async function walkBot(room, moving, x, y, stop) {
  let seq = moving.lastInputSeq;
  const timer = setInterval(() => {
    const dx = x - moving.x, dy = y - moving.y;
    const scale = Math.max(1, Math.hypot(dx, dy));
    room.send('input', { x: dx / scale, y: dy / scale, seq: ++seq });
  }, 33);
  try { await expect.poll(stop, quick).toBe(true); }
  finally { clearInterval(timer); }
}

async function fuse({ page, peers, me, state, capture }) {
  await expect(page.locator('#timer-label')).toHaveText('FUSE POPS IN');
  await expect(page.locator('#joystick')).toBeInViewport();
  await capture('fuse');
  // Seven seats start with one heart. Run the random carrier to the host.
  const carrier = state.players.get(state.carrierId);
  if (carrier !== me) {
    await walkBot(peers.get(carrier.name), carrier, me.x, me.y, () => state.carrierId === me.id);
  }
  await expect(page.locator('#rope-hud')).toContainText('You have the fuse');
  await expect(page.locator('#rope-hud')).toContainText('send a gust');
  await expect(page.locator('#joystick')).toBeHidden();
  await expect(page.locator('#stage-banner')).toBeHidden();
  const canvas = page.locator('#game-container canvas');
  await expect(canvas).toHaveCSS('touch-action', 'none');
  const { x, y, width, height } = await canvas.boundingBox();
  const cdp = await page.context().newCDPSession(page);
  for (const [type, fraction] of [['touchStart', .2], ['touchMove', .8], ['touchEnd', null]]) {
    await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: fraction ? [{ x: x + width * fraction, y: y + height / 2 }] : [] });
  }
  await cdp.detach();
  await expect.poll(() => state.entities.find(e => e.kind === 'gust')?.owner, quick).toBe(me.id);
  await capture('gust');
  await page.reload();
  await expect(page.locator('#rope-hud')).toContainText('Gust in');
  await expect(page.locator('#rope-hud')).toContainText('send a gust');
  const first = me.actionAtMs;
  await page.mouse.move(x + width * .6, y + height * .8);
  await page.mouse.down();
  await page.mouse.move(x + width * .4, y + height * .2);
  await page.mouse.up();
  await expect.poll(() => me.actionAtMs).toBeGreaterThan(first);
}

async function ferry({ page, peers, me, state, capture }) {
  const buttons = page.locator('#number-controls button');
  await expect(page.locator('#joystick')).toBeHidden();
  const lives = me.hearts;
  for (let bell = 1; bell <= lives; bell++) {
    await expect.poll(() => state.ferryBell, quick).toBe(bell);
    // Three bots join the host on Sun. The other three split up.
    [...peers.values()].forEach((peer, i) => peer.send('action', {
      action: 'board', bell, round: state.round, boat: i < 3 ? 0 : i < 5 ? 1 : 2,
    }));
    await buttons.nth(1).tap();
    await expect(buttons.nth(1)).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('1');
    await expect(buttons.first()).toHaveAttribute('aria-pressed', 'true');
    expect(me.ferryBoat).toBe(-1);
    if (bell === 1) {
      await capture('boarding');
      await page.reload();
      await expect(buttons.first()).toHaveAttribute('aria-pressed', 'true');
      expect(me.ferryBoat).toBe(-1);
    }
    await expect.poll(() => state.gameStage, quick).toBe('reveal');
    await expect(buttons.first()).toBeDisabled();
    expect(me.ferryBoat).toBe(0);
    expect(state.sunkBoat).toBe(0);
    if (bell === 1) {
      await expect.poll(() => state.stageEndsMs - state.roundElapsedMs, quick).toBeLessThan(REVEAL_MS - 540);
      await capture('reveal');
    }
  }
  await expect(page.locator('#rope-hud')).toContainText('Place a ghost');
  await expect(page.locator('#stage-banner')).toBeHidden();
  await buttons.last().tap();
  await expect.poll(() => me.ferryBoat, quick).toBe(2);
  await capture('ghost');
  await expect(buttons.last()).toBeDisabled();
  await expect(page.locator('#rope-hud')).toContainText('Ghosts locked');
}

async function heist({ page, peers, me, state, capture }) {
  const bot = [...state.players.values()].find(p => p.id !== me.id);
  await page.locator('#game-container').focus();
  async function move(key, done) {
    await page.keyboard.down(key);
    try { await expect.poll(done, quick).toBe(true); }
    finally { await page.keyboard.up(key); }
  }
  await move('ArrowUp', () => me.haul > 0);
  await move('ArrowDown', () => me.fieldScore > 0);
  await expect(page.locator('#rope-hud')).toContainText('Banked 1');
  await walkBot(peers.get(bot.name), bot, bot.x, 440, () => bot.y >= 408);
  await move('ArrowUp', () => me.y <= 360);
  await expect.poll(() => state.roundElapsedMs).toBeGreaterThan(2400);
  await capture('heist');
  await expect(page.locator('#rope-hud')).toContainText('Out · Banked 1', { timeout: 30000 });
  await expect(page.locator('#stage-banner')).toBeHidden();
  await expect(page.locator('#joystick')).toBeHidden();
  const left = page.locator('#number-controls button').first();
  await expect(left).toBeInViewport({ ratio: 1 });
  await left.tap();
  await expect.poll(() => state.entities[0].owner).toBe(me.id);
  await expect(left).toBeDisabled();
  await capture('mirror');
  await page.reload();
  await expect(page.locator('#rope-hud')).toContainText('Out · Banked 1');
  await expect(left).toBeDisabled();
}

async function stack({ page, me, state, capture }) {
  await expect.poll(() => state.roundElapsedMs, quick).toBeGreaterThan(1300);
  await page.keyboard.press('Space');
  await expect.poll(() => me.tower.length).toBe(1);
  await expect(page.locator('#number-controls button')).toBeDisabled();
  await capture('stack');
  await page.reload();
  await expect(page.locator('#rope-hud')).toContainText('1 built');
}

async function echo({ page, me, state, capture }) {
  const controls = page.locator('#number-controls button');
  await expect(controls).toHaveCount(4);
  const sequence = [];
  for (let beat = 1; beat <= 3; beat++) {
    await expect.poll(() => state.echo.beat === beat && state.echo.note >= 0, quick).toBe(true);
    sequence.push(state.echo.note);
  }
  await capture('echo');
  await expect(controls.first()).toBeEnabled();
  const canvas = page.locator('#game-container canvas');
  const { x, y, width, height } = await canvas.boundingBox();
  await page.touchscreen.tap(x + width * (144 + 192 * sequence[0]) / 864, y + height / 2);
  await controls.nth(sequence[1]).tap();
  await page.keyboard.press(String(sequence[2] + 1));
  await expect(page.locator('#rope-hud')).toContainText('Saved');
  expect(me.echoNotes.length).toBe(0);
  await expect.poll(() => [...me.echoNotes]).toEqual(sequence);
  expect(me.echoCorrect).toBe(3);
}

async function dive({ page, peers, me, state, capture }) {
  const rival = [...state.players.values()].find(p => p.id !== me.id);
  const button = page.locator('#number-controls button');
  for (let wave = 1; wave <= 2; wave++) {
    await expect.poll(() => state.dive.wave === wave && rival.haul >= 1, quick).toBe(true);
    peers.get(rival.name).send('action', diveAction(state, rival, 0));
    await expect.poll(() => rival.diveStatus, quick).toBe('banked');
    await expect(page.locator('#rope-hud')).toContainText('Shark! Surface now');
    await expect(button).toBeEnabled();
    if (wave === 1) await capture('dive');
    await expect.poll(() => button.textContent(), quick).toBe('Haul lost');
    await expect(button).toBeDisabled();
    if (wave === 1) await capture('bite');
    expect(me.alive).toBe(true);
  }
  await expect.poll(() => state.dive.wave, quick).toBe(3);
  await expect(page.locator('#stage-banner')).toBeHidden();
  await expect(button).toHaveText('Surface +1');
  await button.tap();
  await expect.poll(() => me.diveStatus, quick).toBe('banked');
  expect(me.fieldScore).toBe(1);
  await expect(page.locator('#rope-hud')).not.toContainText('♥');
  await capture('pearl');
}

async function patch({ page, me, capture }) {
  const buttons = page.locator('#number-controls button');
  await expect(buttons.nth(1)).toBeInViewport({ ratio: 1 });
  await buttons.nth(1).tap();
  await expect.poll(() => me.patchAngle, quick).toBe(me.patchTarget);
  await capture('patch');
  await page.keyboard.press('Enter');
  await expect.poll(() => me.patchLocked, quick).toBe(true);
  await expect.poll(() => me.fieldScore, quick).toBe(1);
}

async function safari({ page, me, state, capture }) {
  const button = page.locator('#number-controls button');
  await expect(button).toHaveText('Snap');
  await page.locator('#game-container canvas').tap();
  await expect.poll(() => me.film, quick).toBe(7);
  await capture('safari');
  for (let left = 6; left >= 0; left--) {
    await button.tap();
    await expect.poll(() => me.film, quick).toBe(left);
  }
  await expect(button).toHaveText('Whistle');
  await button.tap();
  await expect.poll(() => state.entities.find(e => e.kind === 'bird')?.owner, quick).toBe(me.id);
  await capture('bird');
}

for (const [id, play, song, width, height, guests = 1] of [
  ['fuse', fuse, /DK-Racing/, 390, 844, 6],
  ['ferry', ferry, /dk-walrus/, 320, 568, 6],
  ['heist', heist, /zelda-deku/, 844, 390],
  ['stack', stack, /banjo-peak/, 390, 844],
  ['echo', echo, /smash-yoshi/, 320, 568, 2],
  ['dive', dive, /dk-walrus/, 844, 390],
  ['patch', patch, /Mario-Castle/, 375, 667],
  ['safari', safari, /hunter-x-hunter/, 390, 844],
]) {
  test(MINIGAMES[id] + ' starts from the phone ballot and responds to player input', async ({ baseURL }, info) => {
    const browser = await chromium.launch({ channel: process.env.TEST_HOST_BROWSER || 'chrome' });
    const peers = new Map(), errors = [];
    try {
      const page = await browser.newPage({ viewport: { width, height }, isMobile: true, hasTouch: true });
      const capture = name => page.screenshot({ path: info.outputPath(name + '.png') });
      page.on('pageerror', e => errors.push(e.message));
      await page.goto(baseURL);
      await page.locator('#nickname').fill('Host');
      await page.locator('#create-party').tap();
      await expect(page.locator('#party-code')).toHaveText(/^[A-Z]{6}$/);
      const code = await page.locator('#party-code').innerText();
      for (let i = 1; i <= guests; i++) {
        const name = 'Guest ' + i;
        const room = await new Client(baseURL).joinById(code, { name });
        for (const type of ['welcome', 'notice', 'pong', 'ferryChoice', 'echoAnswer']) room.onMessage(type, () => {});
        peers.set(name, room);
      }
      await page.locator('#start-button').tap();
      await expect(page.locator('[data-choice=safari]')).toBeInViewport({ ratio: 1 });
      await page.locator('[data-choice=' + id + ']').tap();
      await capture('ballot');
      await expect(page.locator('#phase-label')).toHaveAttribute('data-phase', 'playing');
      await expect(page.locator('#phase-label')).toHaveText(MINIGAMES[id]);
      await expect(page.locator('#party-audio')).toHaveAttribute('src', song);
      await expect(page.locator('#game-container canvas')).toBeInViewport();
      const state = peers.get('Guest 1').state;
      await expect.poll(() => state.phase, quick).toBe('playing');
      const me = [...state.players.values()].find(p => p.name === 'Host');
      await play({ page, peers, me, state, capture });
      expect(errors).toEqual([]);
    } finally {
      await Promise.allSettled([...peers.values()].map(peer => peer.leave()));
      await browser.close();
    }
  });
}
