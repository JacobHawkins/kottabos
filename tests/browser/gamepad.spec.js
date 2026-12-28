import { chromium, expect, test } from '@playwright/test';
import { Client } from '@colyseus/sdk';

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
    await expect(page.locator('[data-choice=platform]')).toBeFocused();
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
