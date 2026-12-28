import { chromium, expect, test } from '@playwright/test';
import { Client } from '@colyseus/sdk';
import { GAME_CHOICES } from '../../shared/party.js';
import { aligned, assignment } from '../../shared/railway.js';

// Exercise the browser's real polling, UI and network paths with a virtual
// standard-mapped controller. A physical USB/Bluetooth test is separate.
async function installPad(page) {
  await page.addInitScript(() => {
    const pad = { connected: true, id: 'Test controller', mapping: 'standard', axes: [0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false })) };
    window.testPad = { pad, ticks: 0 };
    Object.defineProperty(navigator, 'getGamepads', { value() { window.testPad.ticks++; return [null, pad]; } });
  });
}

// The first sample after a phase change deliberately ignores held buttons.
// Wait for one neutral poll before each new press and observe its release.
async function sample(page, index, pressed) {
  const previous = await page.evaluate(({ index, pressed }) => {
    if (index != null) window.testPad.pad.buttons[index].pressed = pressed;
    return window.testPad.ticks;
  }, { index, pressed });
  await page.waitForFunction(tick => window.testPad.ticks > tick, previous, { timeout: 4000 });
}

async function pressButton(page, index) {
  await sample(page);
  await sample(page, index, true);
  await sample(page, index, false);
}

test('Quick Blast from controller setup through the festival, replay and touch settings', async ({ baseURL }) => {
  test.setTimeout(105_000);
  const browser = await chromium.launch({ channel: process.env.TEST_HOST_BROWSER || 'chrome' });
  const errors = [];
  try {
    const host = await browser.newPage();
    const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    for (const page of [host, phone]) page.on('pageerror', error => errors.push(error.message));
    await installPad(host);
    const press = index => pressButton(host, index);
    await host.goto(baseURL);
    await host.locator('#nickname').fill('Marigold');
    await host.locator('#create-party').click();
    await expect(host.locator('#start-button')).toBeVisible();
    await phone.goto(await host.locator('#invite-link').inputValue());
    await phone.locator('#nickname').fill('Pip');
    await phone.locator('#join-party').tap();
    await expect(host.locator('#start-button')).toBeEnabled();
    await expect(host.locator('#party')).toHaveClass(/gamepad/);
    await press(2);
    await expect(host.locator('#session-format')).toBeFocused();
    await press(15);
    await expect(phone.locator('#session-format')).toHaveValue('quick');
    await expect(phone.locator('#session-format')).toBeDisabled();
    await press(13);
    await press(0);
    await expect(phone.locator('#game-pool')).toHaveValue('competitive');
    await press(13);
    await press(13);
    await press(0);
    await expect(phone.locator('#session-skip')).toBeChecked();
    await press(9);
    for (let n = 1; n <= 5; n++) {
      await expect(host.locator('#vote-panel')).toBeVisible();
      await expect(phone.locator('[data-choice]:visible')).toHaveCount(18);
      await expect(host.locator('[data-choice=platform]')).toBeFocused();
      await expect(host.locator('#round-label')).toContainText('Round ' + n + ' of 5');
      if (n === 5) await expect(phone.locator('#phase-label')).toHaveText('Final round vote');
      await press(0);
      await host.waitForSelector('#party[data-phase=playing]');
      if (n <= 2) {
        await host.evaluate(() => { window.testPad.pad.axes[0] = 1; });
      }
      await expect(phone.locator('#results-panel')).toBeVisible();
      await host.evaluate(() => { window.testPad.pad.axes[0] = 0; });
    }
    await expect(phone.locator('#timer-label')).toHaveText('FESTIVAL IN');
    await expect(host.locator('#festival')).toBeVisible();
    await expect(phone.locator('#skip-ceremony')).toBeHidden();
    await press(0);
    await expect(phone.locator('#festival-copy strong')).toContainText('Marigold');
    await expect(host.locator('#game-container canvas')).toBeInViewport();
    await phone.setViewportSize({ width: 568, height: 320 });
    await expect(phone.locator('#game-container canvas')).toBeInViewport({ ratio: .98 });
    await press(9);
    await expect(host.locator('#honors li').first()).toContainText('Marigold');
    await expect(phone.locator('#session-summary')).toContainText('Marigold');
    await expect(phone.locator('#play-again')).toBeHidden();
    await press(13);
    await expect(host.locator('#play-again')).toBeFocused();
    await press(0);
    await expect(phone.locator('#round-label')).toHaveText('Round 1 of 5');
    await host.reload();
    await expect(phone.locator('#stop-button')).toBeVisible();
    await phone.locator('#stop-button').tap();
    await expect(phone.locator('#honors')).toBeHidden();
    await phone.locator('#change-settings').tap();
    await expect(phone.locator('#session-format')).toBeFocused();
    await phone.locator('#game-pool').selectOption('coop');
    await expect(host.locator('#game-pool')).toHaveValue('coop');
    await phone.locator('#start-button').tap();
    await expect(host.locator('[data-choice]:visible')).toHaveCount(12);
    await expect(host.locator('[data-choice=ghosts]')).toBeFocused();
    expect(errors).toEqual([]);
  } finally { await browser.close(); }
});

test('one party can control all eight new co-op games with a standard controller', async ({ baseURL }) => {
  const browser = await chromium.launch({ channel: process.env.TEST_HOST_BROWSER || 'chrome' });
  let room;
  try {
    const errors = [];
    const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
    page.on('pageerror', e => errors.push(e.message));
    await installPad(page);
    await page.goto(baseURL);
    await page.locator('#nickname').fill('Scout');
    await page.locator('#create-party').click();
    await expect(page.locator('#party-code')).toHaveText(/^[A-Z]{6}$/);
    room = await new Client(baseURL).joinById(await page.locator('#party-code').innerText(), { name: 'Guide' });
    for (const type of ['welcome', 'notice', 'pong', 'roundRecord', 'testimony']) room.onMessage(type, () => {});
    await expect.poll(() => room.state.players?.size).toBe(2);
    const s = room.state;
    const me = [...s.players.values()].find(p => p.name === 'Scout');
    const first = page.locator('#number-controls button').first();
    const quick = { intervals: [45] };
    for (const id of GAME_CHOICES.slice(22)) {
      await expect(page.locator('#start-button')).toBeVisible();
      await expect(page.locator('#start-button')).toBeEnabled();
      await pressButton(page, 9);
      await expect.poll(() => s.phase, quick).toBe('gameVote');
      room.send('vote', { phase: s.phase, round: s.round, choice: id });
      if (!s.skipIntros) {
        await expect(page.locator('#intro-help .guide-gamepad').first()).toBeVisible();
        await page.locator('#skip-all').click();
      }
      // Match the controller's frame polling. A backoff between locator checks
      // can consume most of the guardian's 1.2 second shield window.
      await page.waitForFunction(game => {
        const party = document.querySelector('#party');
        const button = document.querySelector('#number-controls:not([hidden]) button');
        if (party.dataset.phase !== 'playing' || party.dataset.game !== game || !button || button.disabled) return false;
        if (game === 'sender') return button.textContent.includes('Shield now!');
        if (game === 'gap') return document.querySelector('#rope-hud').textContent.includes('Jump!');
        return true;
      }, id, { polling: 'raf', timeout: 10_000 });
      await pressButton(page, 0);
      await expect(first).toContainText('A · ');
      await expect.poll(() => {
        if (s.gameId !== id) return false;
        if (id === 'moving') return me.haul === 1;
        if (id === 'critters') return s.critters.evidence !== 0;
        if (id === 'pantry') return s.pantry.ringer === me.id;
        if (id === 'railway') {
          const { train, i } = assignment(s.railway, me.id);
          return aligned(train, i);
        }
        if (id === 'knight') return !!s.knight.units[0].pressed || s.knight.units[0].stride > 0;
        if (id === 'gap') return me.jumpedAtMs >= 0;
        return me.actionAtMs >= 0;
      }, { ...quick, message: id + ' should accept the first A press' }).toBe(true);
      if (id === 'critters') {
        await pressButton(page, 15);
        await pressButton(page, 2);
        await pressButton(page, 3);
        const mine = s.critters.detectives.find(d => d.id === me.id);
        await expect.poll(() => [mine.cursor, mine.mark, mine.vote], quick).toEqual([1, 1, 1]);
      }
      if (id === 'gap') {
        await page.waitForFunction(() => document.querySelector('#rope-hud').textContent.includes('Bridge!'),
          null, { polling: 'raf', timeout: 4000 });
        await pressButton(page, 1);
        await expect.poll(() => s.entities.find(e => e.owner !== me.id).power, quick).toBeGreaterThan(0);
      }
      await page.locator('#stop-button').click();
      await page.locator('#return-lobby').click();
    }
    expect(errors).toEqual([]);
  } finally {
    if (room) await room.leave();
    await browser.close();
  }
});

test('controller moves, votes, skips, punches once per press and hands back to keyboard', async ({ baseURL }) => {
  const browser = await chromium.launch({ channel: process.env.TEST_HOST_BROWSER || 'chrome' });
  let room;
  try {
    const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await installPad(page);
    const press = index => pressButton(page, index);
    page.setDefaultTimeout(10_000);
    await page.goto(baseURL);
    await page.locator('#nickname').fill('Scout');
    await page.locator('#create-party').click();
    await expect(page.locator('#party')).toHaveClass(/gamepad/);
    room = await new Client(baseURL).joinById(await page.locator('#party-code').innerText(), { name: 'Guide' });
    for (const type of ['welcome', 'pong', 'notice', 'roundRecord']) room.onMessage(type, () => {});
    await expect(page.locator('#start-button')).toBeEnabled();
    await expect.poll(() => room.state.players?.size).toBe(2);
    const me = [...room.state.players.values()].find(p => p.name === 'Scout');
    const start = me.x;
    await page.evaluate(() => { window.testPad.pad.axes = [1, 0]; });
    await expect.poll(() => me.x).toBeGreaterThan(start + 10);
    await page.evaluate(() => { window.testPad.pad.axes = [0, 0]; });
    await press(9);
    await expect(page.locator('#vote-hint')).toContainText('D-pad');
    await press(13);
    await expect(page.locator('[data-choice=moving]')).toBeFocused();
    await press(13);
    await expect(page.locator('[data-choice=knight]')).toBeFocused();
    await press(13);
    await expect(page.locator('[data-choice=platform]')).toBeFocused();
    await press(12);
    await press(12);
    await press(12);
    await expect(page.locator('[data-choice=ghosts]')).toBeFocused();
    const ballot = page.locator('#vote-options button');
    const count = await ballot.evaluateAll(nodes => nodes.findIndex(node => node.dataset.choice === 'bites'));
    for (let i = 0; i < count; i++) await press(15);
    await expect(page.locator('[data-choice=bites]')).toBeFocused();
    await press(0);
    await expect(page.locator('#intro-help')).toContainText('Punch');
    await expect(page.locator('#intro-help kbd')).toHaveText(['Left stick', 'D-pad', 'A']);
    await press(0);
    await expect(page.locator('#skip-intro')).toContainText('Voted to skip');
    room.send('vote', { phase: 'intro', round: room.state.round, choice: 'skip' });
    const punch = page.locator('#rope-action');
    await expect(punch).toHaveText('A · Punch');
    await expect(punch).toBeEnabled();
    await sample(page);
    await sample(page, 0, true);
    await expect(punch).toBeDisabled();
    await expect.poll(() => me.actionAtMs).toBeGreaterThanOrEqual(0);
    const previous = me.actionAtMs;
    await expect(punch).toBeEnabled();
    await expect.poll(() => room.state.roundElapsedMs - previous).toBeGreaterThan(2250);
    expect(me.actionAtMs).toBe(previous);
    await page.evaluate(() => { window.testPad.pad.connected = false; });
    await expect(punch).toHaveText('Punch · Space');
    await page.keyboard.press('Space');
    await expect.poll(() => me.actionAtMs).toBeGreaterThan(previous);
    await page.locator('#stop-button').click();
    await page.locator('#return-lobby').click();
    // This button stays enabled while hidden on the final leaderboard.
    await expect(page.locator('#start-button')).toBeVisible();
    await expect(page.locator('#start-button')).toBeEnabled();
    await page.evaluate(() => {
      window.testPad.pad.buttons[0].pressed = false;
      window.testPad.pad.connected = true;
    });
    await expect(page.locator('#party')).toHaveClass(/gamepad/);
    await press(9);
    await expect(page.locator('#vote-panel')).toBeVisible();
    await page.locator('[data-choice=dive]').click();
    // An idle pad should not replace the selected mouse/keyboard guide.
    await expect(page.locator('#intro-title')).toHaveText('Deep Dive');
    await expect(page.locator('#intro-help kbd')).toHaveText('Space');
    await press(0);
    await expect(page.locator('#intro-help kbd')).toHaveText('A');
    const surface = page.locator('#number-controls button');
    await expect(surface).toBeEnabled();
    await expect(surface).toContainText('A · Surface');
    await expect.poll(() => page.locator('#timer-label').textContent(), { intervals: [30] }).toBe('BITE IN');
    await press(0);
    await expect.poll(() => me.diveStatus).toBe('banked');
    expect(me.fieldScore).toBeGreaterThan(0);
    expect(errors).toEqual([]);
  } finally {
    if (room?.connection?.isOpen) await room.leave();
    await browser.close();
  }
});

test('controller alternates face buttons for fuel and reads Echo prompts on the trees', async ({ baseURL }, info) => {
  const browser = await chromium.launch({ channel: process.env.TEST_HOST_BROWSER || 'chrome' });
  let room;
  try {
    const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await installPad(page);
    await page.goto(baseURL);
    await page.locator('#nickname').fill('Scout');
    await page.locator('#create-party').click();
    await expect(page.locator('#party')).toHaveClass(/gamepad/);
    room = await new Client(baseURL).joinById(await page.locator('#party-code').innerText(), { name: 'Guide' });
    for (const type of ['welcome', 'pong', 'notice', 'roundRecord', 'echoAnswer']) room.onMessage(type, () => {});
    const start = async choice => {
      await expect(page.locator('#start-button')).toBeVisible();
      await expect(page.locator('#start-button')).toBeEnabled();
      await pressButton(page, 9);
      await expect.poll(() => room.state.phase).toBe('gameVote');
      room.send('vote', { phase: 'gameVote', round: room.state.round, choice });
      await expect(page.locator('#phase-label')).toHaveAttribute('data-phase', 'playing');
      await expect(page.locator('#party')).toHaveAttribute('data-game', choice);
    };
    const hud = page.locator('#rope-hud');
    await start('rocket');
    await expect(page.locator('#rope-action')).toHaveText('A');
    await expect(page.locator('#duck-action')).toHaveText('B');
    await expect(hud).toContainText('Next A');
    await pressButton(page, 0);
    await expect(hud).toContainText('1 fuel · Next B');
    await pressButton(page, 1);
    await expect(hud).toContainText('2 fuel · Next A');
    await page.locator('#stop-button').click();
    await page.locator('#return-lobby').click();

    await start('echo');
    const choices = page.locator('#number-controls');
    await expect(choices).toBeHidden();
    // Each tree should have its own colored badge during playback.
    await expect.poll(() => page.locator('#game-container canvas').evaluate(canvas => {
      const ctx = canvas.getContext('2d');
      return [0x95f593, 0xff827d, 0x8cdcff, 0xffdd61].every((color, i) => {
        const pixels = ctx.getImageData(144 + i * 192 - 32, 120, 64, 64).data;
        let count = 0;
        for (let p = 0; p < pixels.length; p += 4) {
          if ((pixels[p] << 16 | pixels[p + 1] << 8 | pixels[p + 2]) === color) count++;
        }
        return count > 100;
      });
    })).toBe(true);
    await page.screenshot({ path: info.outputPath('echo-controller.png') });
    await expect(hud).toContainText('Repeat');
    await pressButton(page, 0);
    await pressButton(page, 3);
    await expect(choices).toBeHidden();
    await page.keyboard.press('2');
    await expect(choices).toBeVisible();
    await expect(choices.locator('button').first()).toHaveText('1 · Apple');
    await expect(hud).toContainText('Saved');
    const me = [...room.state.players.values()].find(p => p.name === 'Scout');
    await expect.poll(() => [...me.echoNotes]).toEqual([0, 3, 1]);
    expect(errors).toEqual([]);
  } finally {
    if (room?.connection?.isOpen) await room.leave();
    await browser.close();
  }
});
