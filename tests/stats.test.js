import assert from 'node:assert/strict';
import test from 'node:test';
import { readStats, recordRound } from '../client/stats.js';

const round = {
  playerId: 'first-seat', round: 1, sessionRound: 1, gameId: 'platform', playedAt: 1800000000000,
  points: 4, place: 1, players: 4, won: true, tied: false,
};

function browser(t) {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const items = new Map();
  const storage = { getItem: key => items.get(key) ?? null, setItem: (key, value) => items.set(key, value) };
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
  t.after(() => original ? Object.defineProperty(globalThis, 'localStorage', original) : delete globalThis.localStorage);
  return storage;
}

test('results survive a refresh and repeated recovery without duplicating points or storing private fields', async t => {
  const store = browser(t);
  assert.deepEqual(readStats().recent, []);
  recordRound({ ...round, name: 'Private nickname', token: 'private-token' });
  assert.doesNotMatch(store.getItem('kottabos.stats.v1'), /private/i);
  const reopened = await import('../client/stats.js?reopened');
  reopened.recordRound(round);
  reopened.recordRound({ ...round, round: 2, sessionRound: 1, tied: true, points: 2 });
  reopened.recordRound(round);
  reopened.recordRound({ ...round, playerId: 'new-seat', gameId: 'brink', won: false, place: 3, points: 2 });
  const { recent, competitive, byGame } = reopened.readStats();
  assert.deepEqual(competitive, { points: 8, rounds: 3, wins: 2, shared: 1 });
  assert.deepEqual(byGame[0], ['platform', { points: 6, rounds: 2, wins: 2, shared: 1 }]);
  assert.deepEqual(recent.map(r => r.gameId), ['brink', 'platform', 'platform']);
  assert.deepEqual(recent.at(-1), round);
});

test('competitive rates compare consecutive groups of five, counting shared wins and excluding co-op', t => {
  browser(t);
  for (let i = 1; i <= 10; i++) {
    const won = i === 1 || i >= 7;
    recordRound({ ...round, round: i * 2, won, tied: i === 1, points: won && i !== 1 ? 4 : 1, place: won ? 1 : 4 });
    recordRound({ ...round, round: i * 2 + 1, gameId: 'ghosts', place: 0, points: i <= 3 ? 3 : 0, won: i <= 3 });
    if (i === 5) assert.deepEqual(readStats().rates, [['All time', '20%'], ['Latest 5', '20%']]);
  }
  const { competitive, team, rates } = readStats();
  assert.deepEqual(team, { points: 9, rounds: 10, wins: 3, shared: 0 });
  assert.equal(competitive.shared, 1);
  assert.deepEqual(rates, [['All time', '50%'], ['Latest 5', '80%'], ['Previous 5', '20%']]);
});

test('zero-point team losses survive reload, count once and preserve older one-point losses', async t => {
  const storage = browser(t);
  const loss = { ...round, gameId: 'ghosts', place: 0, points: 0, won: false };
  recordRound(loss);
  const reopened = await import('../client/stats.js?team-loss');
  reopened.recordRound(loss);
  assert.deepEqual(reopened.readStats().team, { rounds: 1, points: 0, wins: 0, shared: 0 });
  assert.deepEqual(reopened.readStats().recent, [loss]);

  const oldLoss = { ...loss, points: 1 };
  storage.setItem('kottabos.stats.v1', JSON.stringify({
    games: { ghosts: { rounds: 1, points: 1, wins: 0, shared: 0 } }, recent: [oldLoss],
  }));
  recordRound({ ...loss, round: 2 });
  const { recent, team } = readStats();
  assert.deepEqual(team, { rounds: 2, points: 1, wins: 0, shared: 0 });
  assert.deepEqual(recent.map(r => r.points), [0, 1]);
});

test('the 50 most recent rounds stay in order and lifetime totals keep growing', t => {
  browser(t);
  for (let i = 1; i <= 65; i++) recordRound({ ...round, round: i });
  recordRound(round);
  const { recent, competitive } = readStats();
  assert.equal(recent.length, 50);
  assert.equal(recent[0].round, 65);
  assert.equal(recent.at(-1).round, 16);
  assert.equal(competitive.rounds, 65);
  assert.equal(competitive.points, 260);
});

test('bad local data, zero-point competitive rounds and spectators do not count, and a blank drawing is not a win', t => {
  const store = browser(t);
  store.setItem('kottabos.stats.v1', '{');
  assert.equal(readStats().byGame.length, 0);
  store.setItem('kottabos.stats.v1', JSON.stringify({ games: { platform: { rounds: 'bad' } }, recent: [null, {}] }));
  const invalidTeam = { ...round, gameId: 'ghosts', points: 0, place: 0 };
  for (const invalid of [null, { ...round, points: 0 }, { ...round, gameId: 'unknown' }, { ...round, place: 0 },
    invalidTeam, { ...invalidTeam, won: false, players: 1 }]) {
    recordRound(invalid);
  }
  assert.deepEqual(readStats().recent, []);
  recordRound({ ...round, gameId: 'pattern', points: 1, place: 1, won: false });
  assert.deepEqual(readStats().competitive, { rounds: 1, points: 1, wins: 0, shared: 0 });
});

test('blocked storage and full disks leave a usable in-memory record with a warning', async t => {
  const store = browser(t);
  recordRound(round);
  for (const operation of ['setItem', 'getItem']) {
    const page = await import('../client/stats.js?' + operation);
    store[operation] = () => { throw new Error('Storage unavailable'); };
    page.recordRound({ ...round, round: 2 });
    page.recordRound({ ...round, round: 2 });
    const { saved, competitive } = page.readStats();
    assert.equal(saved, false);
    assert.equal(competitive.rounds, operation === 'getItem' ? 1 : 2);
  }
});
