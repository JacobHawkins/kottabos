import test from 'node:test';
import assert from 'node:assert/strict';
import { PartyState, PlayerState } from '../server/state.js';
import { act, createRound, updateRound } from '../server/minigames/dive.js';
import { diveAction, diveDepth, swimTime, TIDES, TIDE_MS, WARNING_MS } from '../shared/dive.js';

function setup(count = 3, strike = 5450) {
  const state = new PartyState({ gameId: 'dive', round: 3, phase: 'playing' });
  const players = Array.from({ length: count }, (_, i) => new PlayerState({ id: String(i), name: 'Diver ' + i }));
  for (const p of players) state.players.set(p.id, p);
  const round = createRound(state, () => strike - 3150);
  const step = dtMs => updateRound(state, round, { dtMs });
  const send = (p, index = 0, extra) => act(state, p, { ...diveAction(state, p, index), ...extra }, round);
  return { state, players, step, send };
}

test('the fin warns before a bite without exposing the attack time early', () => {
  const { state, players: [a, b, c], step, send } = setup();
  step(2000);
  assert.equal(a.haul, 3);
  send(a);
  assert.equal(diveDepth(state, a, 2000 + swimTime(2000) / 2), 1);
  step(swimTime(2000));
  assert.deepEqual([a.fieldScore, a.haul, a.diveStatus], [3, 0, 'banked']);
  step(5450 - WARNING_MS - 1 - state.roundElapsedMs);
  assert.equal(state.toJSON().dive.biteAt, -1);
  send(b);
  step(1);
  assert.equal(state.gameStage, 'danger');
  assert.equal(state.dive.biteAt, 5450);
  assert.equal(c.haul, 10);
  send(c);
  step(WARNING_MS);
  assert.equal(state.gameStage, 'splash');
  assert.equal(a.fieldScore, 3);
  // At this depth the fin is too late to guarantee a safe ascent.
  assert.deepEqual([b.hearts, c.hearts, c.fieldScore, c.haul], [1, 1, 0, 0]);
  step(500);
  assert.equal(c.hearts, 1);
});

test('surfacing exactly at impact banks a catch, while one millisecond late costs a heart', () => {
  const strike = 4000 + swimTime(4000);
  const { players: [a,b], step, send } = setup(2, strike);
  step(4000);
  send(a);
  step(1);
  send(b);
  a.connected = false;
  step(2500);
  assert.deepEqual([a.fieldScore, b.fieldScore, a.hearts, b.hearts], [10, 0, 2, 1]);
});

test('early, repeated, wrong-role and stale actions never bank extra treasure', () => {
  const { state, players: [a,b], step, send } = setup();
  send(a);
  assert.equal(a.diveStatus, 'diving');
  step(1250);
  b.connected = false;
  send(b);
  assert.equal(b.diveStatus, 'diving');
  const late = new PlayerState({ id: 'late' });
  state.players.set(late.id, late);
  for (const p of [late, a]) send(p, 0, { action: 'pearl', wave: 1, depth: 5, round: 3 });
  assert.equal(late.diveVote + a.diveVote, 0);
  for (const extra of [{ round: 1 }, { wave: 0 }, { action: 'invalid' }]) send(a, 0, extra);
  assert.equal(a.diveStatus, 'diving');
  const packet = diveAction(state, a, 0);
  send(a);
  step(400);
  send(a, 0, packet);
  assert.equal(a.fieldScore, 1);
  step(TIDE_MS);
  send(a, 0, packet);
  assert.equal(a.diveStatus, 'diving');
  assert.equal(b.hearts, 1);
});

test('out players can move one gold pearl before the lock and keep prior earnings', () => {
  const { state, players: [a, b, c], step, send } = setup(3, 6200);
  step(1000);
  send(a);
  step(TIDE_MS);
  send(b); send(c);
  step(TIDE_MS);
  send(b); send(c);
  step(TIDE_MS);
  assert.equal(a.alive, false);
  assert.equal(a.fieldScore, 1);
  send(a, 0); send(a, 2);
  step(1600);
  assert.deepEqual([...state.dive.bonuses], [0,0,2]);
  send(a, 1);
  assert.equal(a.diveVote, 5);
  step(2400);
  assert.equal(b.haul, 17);
  send(b);
  step(1200);
  assert.equal(b.fieldScore, 19);
  assert.equal(c.hearts, 0);
  const result = step(3 * TIDE_MS);
  assert.deepEqual([...state.players.keys()].map(id => result.pointsByPlayer[id]), [1, 3, 2]);
  assert.equal(step(5000), result);
});

test('2–12 divers can finish all six dives, with equal scores sharing a place', () => {
  for (let count = 2; count <= 12; count++) {
    const { state, players, step, send } = setup(count, 3150);
    let result;
    for (let turn = 1; turn <= TIDES; turn++) {
      step(2000);
      for (const p of players) send(p);
      result = step(TIDE_MS - 2000);
    }
    assert.equal(state.roundElapsedMs, TIDE_MS * TIDES);
    assert.equal(result.winnerIds.length, count);
    assert.ok(players.every(p => p.fieldScore === 18 && result.pointsByPlayer[p.id] === 1));
  }
});
