import { chromium, expect, test } from '@playwright/test';

test('game and map votes, unique circles, majority skip, standings and per-round music', async ({ baseURL }) => {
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
        .some(p => p.shape === 'circle' && p.number === '05'))).toBe(true);
      const guestX = () => host.evaluate(() => window.__partyDebug.players.find(p => p.name === 'Apollo').x);
      const original = await guestX();
      await guest.locator('#game-container').focus();
      await guest.keyboard.down('ArrowRight');
      try { await expect.poll(guestX).toBeGreaterThan(original + 15); }
      finally { await guest.keyboard.up('ArrowRight'); }
      expect(await host.evaluate(() => window.__partyDebug.tiles.every(tile => tile === 0))).toBe(true);
    }
    const audio = page => page.locator('#party-audio');
    await expect.poll(() => audio(host).evaluate(el => el.currentTime)).toBeGreaterThan(0);
    await expect(audio(host)).toHaveAttribute('src', /DK-Water/);
    await guest.locator('#music-button').click();
    await guest.locator('#music-song').selectOption('racing');
    await expect(audio(guest)).toHaveAttribute('src', /DK-Racing/);
    expect(await audio(guest).evaluate(el => el.loop)).toBe(true);
    expect((await guest.context().cookies()).find(c => c.name === 'kottabos.song')?.value).toBe('racing');
    await guest.locator('#music-volume').fill('60');
    await guest.locator('#music-mute').click();
    await guest.reload();
    await expect(guest.locator('#connection-status')).toHaveAttribute('data-state', 'connected');
    await expect(guest.locator('#color-choice')).toHaveValue('#a3e635');
    await expect(guest.locator('#music-mute')).toHaveAttribute('aria-pressed', 'true');
    await expect(guest.locator('#music-volume')).toHaveValue('60');
    await expect(guest.locator('#music-song')).toHaveValue('racing');
    await expect(host.locator('#music-mute')).toHaveAttribute('aria-pressed', 'false');

    await late.goto(invite);
    await late.locator('#nickname').fill('Iris');
    await host.locator('#start-button').click();
    await expect(host.locator('[data-choice]')).toHaveCount(4);
    await expect(guest.locator('#stop-button')).toBeHidden();
    await guest.locator('[data-choice="platform"]').click();
    await host.locator('[data-choice="classic"]').click();
    await expect(guest.locator('#intro-help')).toContainText('joystick');
    await host.locator('#skip-intro').click();
    await expect(guest.locator('#skip-intro')).toContainText('1/2');
    await guest.locator('#skip-intro').click();
    await expect(host.locator('#phase-label')).toHaveAttribute('data-phase', 'playing');
    await expect(audio(host)).toHaveAttribute('src', /DK-Racing/);
    await expect(audio(guest)).toHaveAttribute('src', /Mario-Castle/);
    await late.locator('#join-party').click();
    await expect(late.locator('.local-player')).toContainText('SPECTATING');
    await expect(host.locator('#standings tr')).toHaveCount(2);
    await expect(host.locator('#standings tr').first()).toContainText('Tied winner');
    await expect.poll(() => late.locator('#standings').innerText()).toBe(await host.locator('#standings').innerText());
    await late.locator('[data-choice="rope"]').click({ timeout: 12000 });
    await expect(late.locator('#intro-title')).toHaveText('Jump Wheel');
    await expect(host.locator('#round-label')).toContainText('Round 2');
    await expect(audio(host)).toHaveAttribute('src', /Mario-Castle/);
    await host.locator('#music-button').click();
    await host.locator('#music-song').selectOption('water');
    await expect(audio(host)).toHaveAttribute('src', /DK-Water/);
    await host.locator('#music-button').click();
    await host.locator('#manage-party').click();
    await host.getByRole('button', { name: 'Kick Iris' }).click();
    await expect(late.locator('#notice')).toContainText('host removed you');
    await expect(host.locator('#player-count')).toHaveText('2 / 12');
    await late.reload();
    await expect(late.locator('#home')).toBeVisible();
    await host.locator('#manage-party').click();
    await host.locator('#stop-button').click();
    await expect(host.locator('#phase-label')).toHaveAttribute('data-phase', 'lobby');
    await expect(audio(host)).toHaveAttribute('src', /DK-Water/);
    await expect(audio(guest)).toHaveAttribute('src', /DK-Water/);
    expect(errors).toEqual([]);
  } finally {
    await browser.close();
  }
});
