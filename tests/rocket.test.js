import test from 'node:test';
import assert from 'node:assert/strict';
import { PartyState, PlayerState } from '../server/state.js';
import { createRound, act, updateRound } from '../server/minigames/rocket.js';
import { WIND_MS, RELEASE_MS, WIND_BURST } from '../shared/arcade.js';

function launchRange(count = 2) {
  const state = new PartyState({ gameId: 'rocket', phase: 'playing', round: 3 });
  const players = Array.from({ length: count }, (_, i) => new PlayerState({ id: String(i), name: 'Pilot ' + i }));
  for (const p of players) state.players.set(p.id, p);
  const round = createRound(state);
  return { state, players, press: (p, action, fields) => act(state, p, { action, round: 3, ...fields }, round),
    step: dtMs => updateRound(state, round, { dtMs }) };
}

test('each pilot must start on left and alternate, including across reconnection', () => {
  const { state, players: [a, b], press } = launchRange();
  press(a, 'right'); press(a, 'left', { round: 2 }); press(a, 'wind');
  assert.equal(a.charge, 0);
  press(a, 'left', { charge: 5000 }); press(a, 'left');
  assert.equal(a.charge, 1);
  press(b, 'right');
  assert.equal(b.charge, 0);
  a.connected = false;
  press(a, 'right');
  assert.equal(a.charge, 1);
  a.connected = true;
  press(a, 'right'); press(a, 'right'); press(a, 'left');
  assert.equal(a.charge, 3);
  state.phase = 'countdown';
  press(a, 'right');
  assert.equal(a.charge, 3);
  state.phase = 'playing';
  const late = new PlayerState({ id: 'late', participating: false });
  state.players.set(late.id, late);
  press(late, 'left');
  assert.equal(late.charge, 0);
});

test('rapid alternating packets are bounded and launch freezes fuel for all twelve lanes', () => {
  const { state, players, press, step } = launchRange(12);
  const [a, b, idle] = players;
  assert.equal(new Set(players.map(p => p.lane)).size, 12);
  for (let i = 0; i < 1000; i++) press(a, i % 2 ? 'right' : 'left');
  assert.equal(a.charge, WIND_BURST);
  press(b, 'left');
  step(100);
  press(a, 'left'); press(a, 'right');
  const fuel = a.charge;
  step(WIND_MS - 100);
  assert.equal(state.gameStage, 'flight');
  press(a, 'left'); press(b, 'right');
  assert.equal(a.charge, fuel);
  assert.equal(b.charge, 1);
  step(RELEASE_MS / 2);
  assert.ok(a.distance > b.distance && b.distance > idle.distance);
  assert.ok(a.distance < fuel * 10);
  a.connected = false;
  const result = step(RELEASE_MS / 2);
  assert.equal(a.distance, fuel * 10);
  assert.equal(a.y, a.lane);
  assert.equal(b.distance, 10);
  assert.deepEqual(result.winnerIds, [a.id]);
  assert.deepEqual(Object.values(result.pointsByPlayer), [12, 11, ...Array(10).fill(1)]);
  assert.equal(step(1000), result);
});

test('equal rocket distances share first place', () => {
  const { players: [a, b], press, step } = launchRange();
  press(a, 'left'); press(b, 'left');
  const result = step(WIND_MS + RELEASE_MS);
  assert.deepEqual(result.pointsByPlayer, { [a.id]: 1, [b.id]: 1 });
  assert.match(result.resultText, /10 m/);
});

test('each distinct finish earns the next point from last to first in parties of two through twelve', () => {
  for (let count = 2; count <= 12; count++) {
    const { players, press, step } = launchRange(count);
    for (let i = 1; i < count; i++) {
      for (const p of players.slice(i)) press(p, i % 2 ? 'left' : 'right');
      step(100);
    }
    const result = step(WIND_MS + RELEASE_MS);
    assert.deepEqual(result.winnerIds, [players.at(-1).id]);
    assert.deepEqual(players.map(p => result.pointsByPlayer[p.id]), players.map((_, i) => i + 1));
  }
});
