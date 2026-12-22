import { chromium, expect, test } from '@playwright/test';
import { Client } from '@colyseus/sdk';
import { MINIGAMES } from '../../shared/party.js';
import { REVEAL_MS } from '../../shared/ferry.js';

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

for (const [id, play, song, width, height] of [
  ['fuse', fuse, /DK-Racing/, 390, 844],
  ['ferry', ferry, /dk-walrus/, 320, 568],
  ['heist', heist, /zelda-deku/, 844, 390],
]) {
  test(MINIGAMES[id] + ' supports voting, playing and taking part after elimination', async ({ baseURL }, info) => {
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
      for (let i = 1; i <= (id === 'heist' ? 1 : 6); i++) {
        const name = 'Guest ' + i;
        const room = await new Client(baseURL).joinById(code, { name });
        for (const type of ['welcome', 'notice', 'pong', 'ferryChoice']) room.onMessage(type, () => {});
        peers.set(name, room);
      }
      await page.locator('#start-button').tap();
      await expect(page.locator('[data-choice=heist]')).toBeInViewport({ ratio: 1 });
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
