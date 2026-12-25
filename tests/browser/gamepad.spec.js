import { chromium, expect, test } from '@playwright/test';
import { Client } from '@colyseus/sdk';

// Exercise the browser's real polling, UI and network paths with a virtual
// standard-mapped controller. A physical USB/Bluetooth test is separate.
async function installPad(page) {
  await page.addInitScript(() => {
    const pad = { connected: true, id: 'Test controller', mapping: 'standard', axes: [0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false })) };
    let ticks = 0;
    Object.defineProperty(navigator, 'getGamepads', { value() { ticks++; return [null, pad]; } });
    window.testPad = {
      pad,
      async press(index) {
        // Hold for at least one actual poll, then wait for the release.
        for (const pressed of [true, false]) {
          pad.buttons[index].pressed = pressed;
          const previous = ticks;
          while (ticks === previous) await new Promise(requestAnimationFrame);
        }
      },
    };
  });
}

test('controller moves, votes, skips, punches once per press and hands back to keyboard', async ({ baseURL }) => {
  const browser = await chromium.launch({ channel: process.env.TEST_HOST_BROWSER || 'chrome' });
  let room;
  try {
    const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await installPad(page);
    const press = index => page.evaluate(key => window.testPad.press(key), index);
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
    await page.evaluate(() => { window.testPad.pad.buttons[0].pressed = true; });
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
    await expect(page.locator('#start-button')).toBeEnabled();
    await page.evaluate(() => {
      window.testPad.pad.buttons[0].pressed = false;
      window.testPad.pad.connected = true;
    });
    await expect(page.locator('#party')).toHaveClass(/gamepad/);
    await press(9);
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
    await room?.leave();
    await browser.close();
  }
});
