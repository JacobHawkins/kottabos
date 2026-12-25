import { defineConfig } from '@playwright/test';

const baseURL = process.env.PLAYTEST_URL;
if (!baseURL?.startsWith('https://')) throw new Error('Set PLAYTEST_URL to the authorized HTTPS playtest origin.');
export default defineConfig({
  testDir: './tests/browser',
  testMatch: ['production.spec.js', 'twelve-player.spec.js', 'session-options.spec.js'],
  grep: /Chrome\/Edge invitation|twelve-player party|disband returns every player home/,
  timeout: 150_000,
  // A full vote, instruction screen and countdown take 32 seconds.
  expect: { timeout: 40_000 },
  workers: 1,
  retries: 0,
  reporter: 'list',
  outputDir: 'test-results/remote',
  use: { baseURL },
});
