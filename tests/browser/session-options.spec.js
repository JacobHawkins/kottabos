import { chromium, expect, test } from '@playwright/test';
import { GAME_CATEGORIES, MINIGAMES } from '../../shared/party.js';

test('phone visitors can read every game guide and join directly from an invitation', async ({ baseURL }) => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const host = await browser.newPage({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true });
    await host.goto(baseURL);
    await host.getByRole('button', { name: 'Minigames' }).tap();
    await expect(host.locator('#guide-touch')).toHaveAttribute('aria-pressed', 'true');
    for (const [name, games] of Object.entries(GAME_CATEGORIES).reverse()) {
      const heading = host.getByRole('heading', { name: `${name} (${Object.keys(games).length})` });
      const category = host.locator('#game-list section').filter({ has: heading });
      await heading.scrollIntoViewIfNeeded();
      await expect(heading).toBeInViewport({ ratio: 1 });
      await expect(category.locator('summary')).toHaveText(Object.values(games));
      const last = category.locator('details').last();
      await last.locator('summary').tap();
      await expect(last.locator('.guide-goal')).toBeVisible();
      await expect(last.locator('.guide-input').first()).toBeVisible();
      await expect(last.locator('.guide-effect').first()).toBeVisible();
      await last.locator('summary').tap();
    }
    await host.locator('#guide-keyboard').tap();
    const ghost = host.locator('#game-list details').first();
    await ghost.locator('summary').tap();
    await expect(ghost.locator('.guide-cluster').first().locator('kbd')).toHaveText(['W', 'A', 'S', 'D']);
    await expect(ghost.locator('.guide-effect')).toContainText('teammate');
    await expect(ghost.locator('.guide-joystick')).toHaveCount(0);
    await host.keyboard.press('Escape');
    await host.locator('#nickname').fill('Iris');
    await host.locator('#nickname').press('Enter');
    await expect(host.locator('#party-code')).toHaveText(/^[A-Z]{6}$/);
    await expect(host.locator('#touch-toggle')).toHaveAttribute('aria-pressed', 'true');
    const guest = await browser.newPage();
    await guest.goto(await host.locator('#invite-link').inputValue());
    await expect(guest.locator('#room-code')).toHaveValue(await host.locator('#party-code').innerText());
    await guest.locator('#nickname').fill('Helios');
    await guest.locator('#nickname').press('Enter');
    await expect(host.locator('.player-row')).toHaveCount(2);
    await guest.locator('#leave-button').click();
    await host.locator('#leave-button').click();
  } finally {
    await browser.close();
  }
});

test('an empty ballot pauses until the first phone vote immediately chooses the game', async ({ baseURL }) => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const host = await browser.newPage();
    const guest = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await host.goto(baseURL);
    await host.locator('#nickname').fill('Host');
    await host.locator('#create-party').click();
    await expect(host.locator('#start-button')).toBeVisible();
    await guest.goto(await host.locator('#invite-link').inputValue());
    await guest.locator('#nickname').fill('Phone');
    await guest.locator('#join-party').tap();
    await host.locator('#start-button').click();
    await expect(host.locator('#timer-label')).toHaveText('VOTE CLOSES IN');
    for (const page of [host, guest]) {
      await expect(page.locator('#timer-value')).toHaveText('PAUSED');
      await expect(page.locator('#timer-label')).toHaveText('FIRST VOTE WINS');
      await expect(page.locator('#phase-label')).toHaveAttribute('data-phase', 'gameVote');
      await expect(page.getByRole('group', { name: 'Free-for-all' }).getByRole('button')).toHaveCount(Object.keys(GAME_CATEGORIES['Free-for-all']).length);
      await expect(page.getByRole('group', { name: 'Co-op' }).getByRole('button')).toContainText(Object.values(GAME_CATEGORIES['Co-op']));
    }
    await expect(guest.locator('#timer-label')).toBeInViewport({ ratio: 1 });
    await expect(guest.locator('#timer-value')).toBeInViewport({ ratio: 1 });
    await expect(guest.locator('#vote-options button')).toHaveCount(30);
    await expect(guest.locator('[data-choice=sender]')).toBeInViewport({ ratio: 1 });
    await expect(guest.locator('[data-choice=safari]')).toBeInViewport({ ratio: 1 });
    await guest.setViewportSize({ width: 568, height: 320 });
    await expect(guest.locator('[data-choice=ghosts]')).toBeInViewport({ ratio: 1 });
    await expect(guest.locator('[data-choice=safari]')).toBeInViewport({ ratio: 1 });
    await expect(guest.locator('#timer-label')).toBeInViewport({ ratio: 1 });
    await guest.locator('[data-choice=safari]').tap();
    // Both Playwright servers use a 1500 ms ballot. Don't wait out a second one.
    await expect(host.locator('#phase-label')).toHaveAttribute('data-phase', 'intro', { timeout: 1200 });
    for (const page of [host, guest]) {
      await expect(page.locator('#intro-title')).toHaveText(MINIGAMES.safari);
      await expect(page.locator('#vote-panel')).toBeHidden();
    }
    await expect(host.locator('#intro-help kbd')).toHaveText(['Space', 'Space']);
    await expect(guest.locator('#intro-help kbd')).toHaveText(['Snap', 'Whistle']);
    await expect(guest.locator('#skip-intro')).toBeInViewport({ ratio: 1 });
  } finally {
    await browser.close();
  }
});

test('game vote leads straight to the platform guide, with unique adventurers, majority skip, standings and game themes', async ({ baseURL }) => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const errors = [];
  try {
    const [host, guest, late] = await Promise.all(Array.from({ length: 3 }, () => browser.newPage()));
    [host, guest, late].forEach(page => page.on('pageerror', error => errors.push(error.message)));
    async function enter(page, name, url, button) {
      await page.goto(url);
      await page.locator('#nickname').fill(name);
      await page.locator(button).click();
      await expect(page.locator('#connection-status')).toHaveAttribute('data-state', 'connected');
    }
    await enter(host, 'Daphne', baseURL, '#create-party');
    const invite = await host.locator('#invite-link').inputValue();
    await enter(guest, 'Apollo', invite, '#join-party');
    await expect(guest.locator('#manage-party')).toBeHidden();
    await guest.locator('#color-choice').selectOption('#a3e635');
    await guest.locator('#lock-color').click();
    await expect(guest.locator('#lock-color')).toHaveText('Locked in');
    const debug = await host.evaluate(() => Boolean(window.__partyDebug));
    if (debug) {
      await expect.poll(() => host.evaluate(() => Object.values(window.__partyDebug.renderedCharacters)
        .some(p => p.shape === 'adventurer' && Number(p.frame) % 16 === 4 && p.label === 'Apollo'))).toBe(true);
      const guestX = () => host.evaluate(() => window.__partyDebug.players.find(p => p.name === 'Apollo').x);
      const original = await guestX();
      await guest.locator('#game-container').focus();
      await guest.keyboard.down('ArrowRight');
      try { await expect.poll(guestX).toBeGreaterThan(original + 15); }
      finally { await guest.keyboard.up('ArrowRight'); }
      expect(await host.evaluate(() => window.__partyDebug.tiles.every(tile => tile === 0))).toBe(true);
    }
    const selector = host.getByLabel('How to choose the next game');
    const guestSelector = guest.getByLabel('How to choose the next game');
    await expect(selector).toHaveValue('vote');
    await expect(guestSelector).toBeDisabled();
    await selector.selectOption('random');
    await expect(guestSelector).toHaveValue('random');
    await selector.selectOption('sequential');
    await expect(guestSelector).toHaveValue('sequential');
    await selector.selectOption('vote');
    await expect(guestSelector).toHaveValue('vote');
    const audio = page => page.locator('#party-audio');
    await expect.poll(() => audio(host).evaluate(el => el.currentTime)).toBeGreaterThan(0);
    await expect(audio(host)).toHaveAttribute('src', /samurai-x/);
    await expect(guest.locator('#music-song option:checked')).toHaveText('Auto · Samurai X Theme');
    await guest.locator('#music-button').click();
    await expect(guest.locator('#music-song option')).toHaveCount(13);
    await guest.locator('#music-song').selectOption({ label: 'Smash Yoshi' });
    await expect(audio(guest)).toHaveAttribute('src', /smash-yoshi/);
    expect(await audio(guest).evaluate(el => el.loop)).toBe(true);
    await expect(audio(host)).toHaveAttribute('src', /samurai-x/);
    await guest.locator('#music-volume').fill('60');
    await guest.locator('#music-mute').click();
    await guest.reload();
    await expect(guest.locator('#connection-status')).toHaveAttribute('data-state', 'connected');
    await expect(guest.locator('#color-choice')).toHaveValue('#a3e635');
    await expect(guest.locator('#music-mute')).toHaveAttribute('aria-pressed', 'true');
    await expect(guest.locator('#music-volume')).toHaveValue('60');
    await expect(guest.locator('#music-song')).toHaveValue('smash-yoshi');
    await expect(audio(guest)).toHaveAttribute('src', /smash-yoshi/);
    await expect(host.locator('#music-mute')).toHaveAttribute('aria-pressed', 'false');

    await late.goto(invite);
    await late.locator('#nickname').fill('Iris');
    await guest.locator('#touch-toggle').click();
    await host.locator('#start-button').click();
    await expect(host.locator('#phase-label')).toHaveAttribute('data-phase', 'gameVote');
    await expect(audio(host)).toHaveAttribute('src', /samurai-x/);
    await expect(host.locator('[data-choice]')).toHaveCount(Object.keys(MINIGAMES).length);
    await expect(guest.locator('#stop-button')).toBeHidden();
    await guest.locator('[data-choice="platform"]').click();
    await expect(host.locator('#phase-label')).not.toHaveAttribute('data-phase', 'gameVote');
    expect(await host.locator('#vote-panel').isVisible()).toBe(false);
    await expect(host.locator('#round-label')).toHaveText('Round 1 · Courtyard');
    await expect(guest.locator('#intro-help .guide-joystick')).toBeVisible();
    await expect(host.locator('#intro-help .guide-move')).toHaveAccessibleName('WASD or arrow keys');
    await expect(host.locator('#intro-help .guide-goal')).toContainText('last player');
    await expect(audio(host)).toHaveAttribute('src', /ghost-fighter/);
    await expect(guest.locator('#music-song option:checked')).toHaveText('Auto · Ghost Fighter');
    await host.locator('#skip-intro').click();
    await expect(guest.locator('#skip-intro')).toContainText('1/2');
    await guest.locator('#skip-intro').click();
    await expect(host.locator('#phase-label')).toHaveAttribute('data-phase', 'playing');
    await expect(audio(guest)).toHaveAttribute('src', /ghost-fighter/);
    await late.locator('#join-party').click();
    await expect(late.locator('.local-player')).toContainText('SPECTATING');
    await expect(host.locator('#standings tr')).toHaveCount(2);
    await expect(audio(host)).toHaveAttribute('src', /ghost-fighter/);
    await expect(host.locator('#music-song option:checked')).toHaveText('Auto · Ghost Fighter');
    await expect(host.locator('#standings tr').first()).toContainText('Tied winner');
    await expect.poll(() => late.locator('#standings').innerText()).toBe(await host.locator('#standings').innerText());
    await late.locator('[data-choice="rope"]').click({ timeout: 12000 });
    await expect(audio(late)).toHaveAttribute('src', /ghost-fighter/);
    await expect(late.locator('#intro-title')).toHaveText('Jump Wheel');
    await expect(host.locator('#round-label')).toContainText('Round 2');
    await expect(audio(host)).toHaveAttribute('src', /Mario-Castle/);
    await expect(audio(guest)).toHaveAttribute('src', /Mario-Castle/);
    await host.locator('#music-button').click();
    await host.locator('#music-song').selectOption({ label: 'Last Light' });
    await expect(audio(host)).toHaveAttribute('src', /brink.*wav/);
    await host.locator('#music-song').selectOption('auto');
    await expect(audio(host)).toHaveAttribute('src', /Mario-Castle/);
    await host.locator('#music-button').click();
    await host.locator('#manage-party').click();
    await host.getByRole('button', { name: 'Kick Iris' }).click();
    await expect(late.locator('#notice')).toContainText('host removed you');
    await expect(host.locator('#player-count')).toHaveText('2 / 12');
    await late.reload();
    await expect(late.locator('#home')).toBeVisible();
    await host.locator('#manage-party').click();
    await host.locator('#stop-button').click();
    await expect(host.locator('#phase-label')).toHaveAttribute('data-phase', 'final');
    await expect(audio(host)).toHaveAttribute('src', /brink.*wav/);
    await expect(guest.locator('#music-song option:checked')).toHaveText('Auto · Last Light');
    await host.locator('#skip-ceremony').click();
    await host.locator('#return-lobby').click();
    await expect(host.locator('#phase-label')).toHaveAttribute('data-phase', 'lobby');
    await expect(audio(host)).toHaveAttribute('src', /samurai-x/);
    await expect(audio(guest)).toHaveAttribute('src', /smash-yoshi/);
    expect(errors).toEqual([]);
  } finally {
    await browser.close();
  }
});

test('Draw the Pattern accepts touch and keyboard ink, restores traces, and obeys the host through replay and disband', async ({ baseURL }, testInfo) => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const host = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const guest = await browser.newPage();
    const errors = [];
    for (const page of [host, guest]) page.on('pageerror', err => errors.push(err.message));
    await host.goto(baseURL);
    await host.locator('#nickname').fill('Pencil');
    await host.locator('#create-party').tap();
    await expect(host.locator('#start-button')).toBeVisible();
    await guest.goto(await host.locator('#invite-link').inputValue());
    await guest.locator('#nickname').fill('Crayon');
    await guest.locator('#join-party').click();
    await host.locator('#start-button').tap();
    await expect(host.locator('#invite-link')).toBeHidden();
    await host.locator('[data-choice=rope]').tap();
    await host.locator('[data-choice=pattern]').tap();
    await expect(host.locator('[data-choice=pattern]')).toHaveAttribute('aria-pressed', 'true');
    await expect(guest.locator('[data-choice=pattern]')).toContainText('1 vote');
    await expect(host.locator('#intro-help .guide-joystick')).toBeVisible();
    await expect(host.locator('#intro-help kbd')).toHaveText('Finish shape');
    await expect(guest.locator('#intro-help .guide-keys kbd')).toHaveText('Enter');
    await expect(guest.locator('#skip-all')).toBeHidden();
    await host.locator('#skip-all').tap();
    await expect(host.locator('#phase-label')).toHaveAttribute('data-phase', 'playing');
    await expect(host.locator('#stop-button')).toBeInViewport({ ratio: 1 });
    await expect(guest.locator('#stop-button')).toBeHidden();
    await expect(host.locator('#joystick')).toBeInViewport();
    await expect(host.locator('#rope-hud')).toContainText('Shape 1 of 3');
    const originalShape = await host.locator('#rope-hud').textContent();
    await expect(guest.locator('#rope-hud')).toHaveText(originalShape);

    // Read each player's colored ink directly from the shipped canvas in both builds.
    const inkPixels = page => page.evaluate(() => {
      const rgb = getComputedStyle(document.querySelector('.local-player .avatar')).backgroundColor.match(/\d+/g).map(Number);
      const canvas = document.querySelector('#game-container canvas');
      if (!canvas) return 0;
      const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
      let count = 0;
      for (let i = 0; i < data.length; i += 4) if (data[i] === rgb[0] && data[i + 1] === rgb[1] && data[i + 2] === rgb[2]) count++;
      return count;
    });
    await expect.poll(() => inkPixels(host)).toBeGreaterThan(50);
    const before = await inkPixels(host);
    const stick = await host.locator('#joystick').boundingBox();
    const touch = await host.context().newCDPSession(host);
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: stick.x + stick.width * .85, y: stick.y + stick.height / 2 }] });
    try { await expect.poll(() => inkPixels(host)).toBeGreaterThan(before + 60); }
    finally { await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
    await expect.poll(() => inkPixels(guest)).toBeGreaterThan(50);
    const guestBefore = await inkPixels(guest);
    await guest.locator('#game-container').focus();
    await guest.keyboard.down('KeyD');
    try { await expect.poll(() => inkPixels(guest)).toBeGreaterThan(guestBefore + 100); }
    finally { await guest.keyboard.up('KeyD'); }
    await guest.reload();
    await expect(guest.locator('#rope-hud')).toHaveText(originalShape);
    await expect.poll(() => inkPixels(guest)).toBeGreaterThan(guestBefore + 60);
    await host.screenshot({ path: testInfo.outputPath('draw-pattern-phone.png') });
    await host.setViewportSize({ width: 568, height: 320 });
    const finish = host.locator('#finish-shape'), toggle = host.locator('#touch-toggle');
    await expect(finish).toBeInViewport({ ratio: 1 });
    await expect(toggle).toBeInViewport({ ratio: 1 });
    const a = await finish.boundingBox(), b = await toggle.boundingBox();
    expect(Math.max(b.y - a.y - a.height, a.y - b.y - b.height,
      b.x - a.x - a.width, a.x - b.x - b.width)).toBeGreaterThanOrEqual(8);
    await host.setViewportSize({ width: 390, height: 844 });
    for (let i = 1; i <= 3; i++) {
      await expect(guest.locator('#rope-hud')).toContainText('Shape ' + i);
      if (i === 2) {
        // A stroke along the first edge gives the final standings a visible winning trace.
        const diagonally = /triangle|tree|star/.test(await guest.locator('#rope-hud').textContent());
        await guest.locator('#game-container').focus();
        if (diagonally) await guest.keyboard.down('ArrowDown');
        await guest.keyboard.down('ArrowRight');
        try { await expect.poll(() => inkPixels(guest)).toBeGreaterThan(guestBefore + 180); }
        finally {
          await guest.keyboard.up('ArrowRight');
          if (diagonally) await guest.keyboard.up('ArrowDown');
        }
      }
      await guest.locator('#finish-shape').click();
      await expect(guest.locator('#rope-hud')).toContainText('Submitted');
      await host.locator('#finish-shape').click();
      await expect(host.locator('#pattern-gallery h3')).toContainText('Shape ' + i);
      const cards = host.locator('#pattern-gallery figure');
      await expect(cards).toHaveCount(2);
      await expect(host.locator('#pattern-gallery')).toContainText('Pencil');
      await expect(host.locator('#pattern-gallery')).toContainText('Crayon');
      await expect(host.locator('#pattern-gallery canvas')).toHaveCount(2);
      if (i === 1) await guest.reload();
      await expect(guest.locator('#pattern-gallery')).toHaveText(await host.locator('#pattern-gallery').textContent());
      await expect(host.locator('#finish-shape')).toBeHidden();
    }
    await expect(host.locator('#results-panel')).toBeVisible();
    await expect(host.locator('#standings tr')).toHaveCount(2);
    await expect(host.locator('#standings')).toContainText('%');
    await expect(host.locator('#pattern-winners canvas').first()).toBeVisible();
    await expect(guest.locator('#pattern-winners')).toHaveText(await host.locator('#pattern-winners').textContent());
    await host.locator('[data-choice=pattern]').tap();
    await expect(host.locator('#phase-label')).toHaveAttribute('data-phase', 'playing');
    await host.locator('#stop-button').tap();
    await expect(host.locator('#final-panel')).toBeVisible();
    await host.locator('#skip-ceremony').tap();
    await expect(guest.locator('#final-standings')).toHaveText(await host.locator('#final-standings').textContent());
    await expect(guest.locator('#final-actions')).toBeHidden();
    await host.locator('#return-lobby').tap();
    await expect(guest.locator('#invite-link')).toBeVisible();
    await host.locator('#manage-party').tap();
    await expect(host.locator('#skip-setting')).toBeChecked();
    await host.locator('#manage-panel').getByText('Done').tap();
    await host.locator('#start-button').tap();
    await host.locator('#stop-button').tap();
    await expect(host.locator('#final-standings td:last-child')).toHaveText(['0','0']);
    await host.locator('#disband').tap();
    await host.locator('#confirm-disband').tap();
    for (const page of [host, guest]) {
      await expect(page.locator('#home')).toBeVisible();
      await expect(page.locator('#notice')).toContainText('disbanded');
      await page.reload();
      await expect(page.locator('#home')).toBeVisible();
    }
    expect(errors).toEqual([]);
  } finally {
    await browser.close();
  }
});

test('disband returns every player home and they can immediately form a new party', async ({ baseURL }) => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const [host, guest] = await Promise.all([browser.newPage(), browser.newPage()]);
    // A hosted connection can lose its application close code. Both browsers must
    // handle the party's final message even when the close looks like a network drop.
    for (const page of [host, guest]) {
      await page.addInitScript(() => {
        const getCode = Object.getOwnPropertyDescriptor(CloseEvent.prototype, 'code').get;
        Object.defineProperty(CloseEvent.prototype, 'code', { get() {
          const code = getCode.call(this);
          return code === 4012 ? 1006 : code;
        } });
      });
    }
    await host.goto(baseURL);
    await host.locator('#nickname').fill('Host');
    await host.locator('#create-party').click();
    await expect(host.locator('#connection-status')).toHaveAttribute('data-state', 'connected');
    const invitation = await host.locator('#invite-link').inputValue();
    const oldCode = new URL(invitation).searchParams.get('room');
    await guest.goto(invitation);
    await guest.locator('#nickname').fill('Guest');
    await guest.locator('#join-party').click();
    await host.locator('#start-button').click();
    await host.locator('#stop-button').click();
    await expect(guest.locator('#final-panel')).toBeVisible();
    for (const page of [host, guest]) {
      await page.evaluate(() => {
        window.recoveryStates = [];
        const status = document.getElementById('connection-status');
        new MutationObserver(records => {
          for (const record of records) window.recoveryStates.push(record.oldValue, status.dataset.state);
        }).observe(status, { attributes: true, attributeOldValue: true, attributeFilter: ['data-state'] });
      });
    }
    await host.locator('#disband').click();
    await host.locator('#confirm-disband').click();
    for (const page of [host, guest]) {
      await expect(page.locator('#create-party')).toBeVisible({ timeout: 5000 });
      await expect(page.locator('#join-party')).toBeEnabled();
      await expect(page.locator('#notice')).toContainText('disbanded');
      expect(await page.evaluate(() => window.recoveryStates)).not.toContain('reconnecting');
      expect(await page.evaluate(() => localStorage.getItem('kottabos.recovery.v1'))).toBeNull();
      expect(new URL(page.url()).searchParams.has('room')).toBe(false);
      await expect(page.locator('#room-code')).toHaveValue('');
    }
    await expect.poll(async () => (await (await host.request.get(baseURL + '/api/parties/' + oldCode)).json()).exists).toBe(false);
    await guest.reload();
    await guest.locator('#create-party').click();
    await expect(guest.locator('#connection-status')).toHaveAttribute('data-state', 'connected');
    await host.locator('#room-code').fill(await guest.locator('#party-code').textContent());
    await host.locator('#join-party').click();
    await expect(guest.locator('#players-list li')).toHaveCount(2);
    await host.locator('#leave-button').click();
    await guest.locator('#leave-button').click();
  } finally {
    await browser.close();
  }
});
