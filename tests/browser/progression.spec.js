import { chromium, expect, test } from '@playwright/test';

test('five shared wins lead to session scores, a host handoff and a persistent personal history', async ({ baseURL }, info) => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const errors = [];
  try {
    const host = await browser.newPage();
    const phone = await browser.newPage({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true });
    for (const page of [host, phone]) page.on('pageerror', error => errors.push(error.message));
    await host.goto(baseURL);
    await host.locator('#nickname').fill('Athena');
    await host.locator('#create-party').click();
    await expect(host.locator('#start-button')).toBeVisible();
    await phone.goto(await host.locator('#invite-link').inputValue());
    await phone.locator('#stats-button').tap();
    await expect(phone.locator('#stats-empty')).toBeVisible();
    await phone.keyboard.press('Escape');
    await phone.locator('#nickname').fill('Artemis');
    await phone.locator('#join-party').tap();

    await host.locator('#manage-party').click();
    await host.locator('#skip-setting').click();
    await expect(host.locator('#skip-setting')).toBeChecked();
    await host.keyboard.press('Escape');
    await host.locator('#start-button').click();
    for (let round = 1; round <= 5; round++) {
      await host.locator('[data-choice=platform]').click({ timeout: 12_000 });
      await expect(phone.locator('#phase-label')).toHaveText('Round results');
      await expect(phone.locator('#round-label')).toContainText('Round ' + round);
      await expect(phone.locator('#timer-label')).toHaveText(round === 5 ? 'LEADERBOARD IN' : 'NEXT ROUND IN');
    }
    for (const page of [host, phone]) {
      await expect(page.locator('#phase-label')).toHaveText('Leaderboard');
      await expect(page.locator('#round-label')).toHaveText('After round 5');
      await expect(page.locator('#timer-value')).toHaveText(/^[12]:\d\d$/);
      await expect(page.locator('#final-standings td:first-child')).toHaveText(['1', '1']);
      await expect(page.locator('#final-standings td:nth-child(3)')).toHaveText(['+5', '+5']);
      await expect(page.locator('#final-standings td:last-child')).toHaveText(['5', '5']);
      await expect(page.locator('#final-actions')).toBeHidden();
      await expect(page.locator('#vote-panel')).toBeHidden();
    }
    await expect(host.locator('#continue-session')).toBeVisible();
    await expect(phone.locator('#continue-session')).toBeHidden();
    await host.screenshot({ path: info.outputPath('leaderboard.png') });
    await host.reload();
    await expect(host.locator('#phase-label')).toHaveText('Leaderboard');
    await expect(host.locator('#continue-session')).toBeHidden();
    await expect(phone.locator('#continue-session')).toBeInViewport();
    await expect(phone.locator('#final-standings tr:has(.you-tag)')).toContainText('Artemis');
    await phone.screenshot({ path: info.outputPath('leaderboard-phone.png') });
    await phone.locator('#continue-session').tap();
    await expect(host.locator('#phase-label')).toHaveText('Game vote');
    await phone.locator('#stop-button').tap();
    await expect(host.locator('#phase-label')).toHaveText('Final leaderboard');
    await expect(host.locator('#festival')).toBeVisible();
    await phone.locator('#skip-ceremony').tap();
    await expect(host.locator('#session-summary')).toContainText('Joint champions');
    await expect(host.locator('#final-standings td:last-child')).toHaveText(['5', '5']);

    for (const page of [host, phone]) {
      await page.locator('#leave-button').click();
      await expect(page.locator('#home')).toBeVisible();
      await page.reload();
      await page.locator('#stats-button').click();
      await expect(page.locator('#stats-rounds')).toHaveText('5');
      await expect(page.locator('#stats-points')).toHaveText('5');
      await expect(page.locator('#stats-wins')).toContainText('5 shared wins');
      await page.getByText('Recent rounds', { exact: true }).click();
      await expect(page.locator('#stats-history tr')).toHaveCount(5);
      await expect(page.locator('#stats-history tr').first()).toContainText('Round 5');
      await expect(page.locator('#stats-history tr').last()).toContainText('Round 1');
      expect(await page.locator('#stats-panel').evaluate(panel => panel.scrollWidth <= panel.clientWidth)).toBe(true);
      await page.screenshot({ path: info.outputPath(page === phone ? 'stats-phone.png' : 'stats.png') });
    }
    expect(errors).toEqual([]);
  } finally {
    await browser.close();
  }
});
