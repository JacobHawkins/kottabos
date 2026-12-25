import test from 'node:test';
import assert from 'node:assert/strict';
import { PartyState, PlayerState } from '../server/state.js';
import { act, createRound, updateRound } from '../server/minigames/dive.js';
import { diveAction, diveDepth, swimTime, LUNGE_MS, TIDES, TIDE_MS, WARNING_MS } from '../shared/dive.js';

function setup(count = 3, strike = 5450) {
  const state = new PartyState({ gameId: 'dive', round: 3, phase: 'playing' });
  const players = Array.from({ length: count }, (_, i) => new PlayerState({ id: String(i), name: 'Diver ' + i }));
  for (const p of players) state.players.set(p.id, p);
  const round = createRound(state, () => strike - 3150);
  const step = dtMs => updateRound(state, round, { dtMs });
  const send = (p, index = 0, extra) => act(state, p, { ...diveAction(state, p, index), ...extra }, round);
  return { state, players, step, send };
}

test('the warning leaves time to react at maximum depth and the lunge only hits at the snap', () => {
  const { state, players: [a, b, c], step, send } = setup(3, 6200);
  step(2000);
  assert.equal(a.haul, 3);
  send(a);
  assert.equal(diveDepth(state, a, 2000 + swimTime(2000) / 2), 1);
  step(swimTime(2000));
  assert.deepEqual([a.fieldScore, a.haul, a.diveStatus], [3, 0, 'banked']);
  step(6200 - WARNING_MS - 1 - state.roundElapsedMs);
  assert.equal(state.toJSON().dive.biteAt, -1);
  step(1);
  assert.equal(state.gameStage, 'danger');
  assert.equal(state.dive.biteAt, 6200);
  step(500);
  assert.equal(b.haul, 15);
  send(b);
  step(6200 - LUNGE_MS - state.roundElapsedMs);
  send(c);
  step(LUNGE_MS - 1);
  assert.deepEqual([b.diveStatus, b.fieldScore], ['banked', 15]);
  assert.deepEqual([c.diveStatus, c.haul], ['rising', 15]);
  step(1);
  assert.equal(state.gameStage, 'splash');
  assert.equal(a.fieldScore, 3);
  assert.deepEqual([c.diveStatus, c.alive, c.fieldScore, c.haul], ['bitten', true, 0, 0]);
  const caughtAt = diveDepth(state, c, state.roundElapsedMs);
  assert.ok(caughtAt > 0 && caughtAt < 5);
  step(500);
  assert.equal(diveDepth(state, c, state.roundElapsedMs), caughtAt);
});

test('surfacing exactly at impact banks a catch, while one millisecond late loses only the haul', () => {
  const strike = 4000 + swimTime(4000);
  const { players: [a,b], step, send } = setup(2, strike);
  step(4000);
  send(a);
  step(1);
  send(b);
  a.connected = false;
  step(2500);
  assert.deepEqual([a.fieldScore, b.fieldScore, a.diveStatus, b.diveStatus], [10, 0, 'banked', 'bitten']);
  assert.ok(a.alive && b.alive);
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
  send(late, 0, { action: 'surface', wave: 1, round: 3 });
  assert.equal(late.diveStatus, '');
  for (const extra of [{ round: 1 }, { wave: 0 }, { action: 'pearl', depth: 5 }]) send(a, 0, extra);
  assert.equal(a.diveStatus, 'diving');
  const packet = diveAction(state, a, 0);
  send(a);
  step(400);
  send(a, 0, packet);
  assert.equal(a.fieldScore, 1);
  step(TIDE_MS);
  send(a, 0, packet);
  assert.equal(a.diveStatus, 'diving');
  assert.equal(b.alive, true);
});

test('repeated bites cannot end a round, erase banked pearls or prevent a last-dive comeback', () => {
  const { state, players: [a, b, c], step, send } = setup(3, 6200);
  step(2000);
  send(a);
  assert.equal(step(TIDE_MS - 2000), null);
  for (let wave = 2; wave < TIDES; wave++) {
    assert.equal(step(6200), null);
    assert.equal(a.fieldScore, 3);
    assert.ok([a, b, c].every(p => p.alive && p.diveStatus === 'bitten' && !p.haul));
    assert.equal(step(TIDE_MS - 6200), null);
    assert.ok([a, b, c].every(p => p.diveStatus === 'diving'));
  }
  assert.equal(state.dive.wave, TIDES);
  step(5000);
  send(b);
  const result = step(TIDE_MS - 5000);
  assert.deepEqual([a.fieldScore, b.fieldScore, c.fieldScore], [3, 15, 0]);
  assert.deepEqual([...state.players.keys()].map(id => result.pointsByPlayer[id]), [2, 3, 1]);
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
