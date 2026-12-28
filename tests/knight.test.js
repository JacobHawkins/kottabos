import test from 'node:test';
import assert from 'node:assert/strict';
import { PartyState, PlayerState } from '../server/state.js';
import { createRound, updateRound, act } from '../server/minigames/knight.js';
import { action, LIMBS, GATE, PIT, options } from '../shared/knight.js';

function setup(count = 2) {
  const state = new PartyState({ gameId: 'knight', phase: 'playing', round: 1 });
  const players = Array.from({ length: count }, (_, i) => new PlayerState({ id: String(i) }));
  for (const p of players) state.players.set(p.id, p);
  const round = createRound(state);
  const observer = new PlayerState({ id: 'watch' });
  state.players.set(observer.id, observer);
  const step = (dtMs = 100) => updateRound(state, round, { dtMs });
  const send = (p, message) => act(state, p, message, round);
  return { state, players, observer, step, send };
}

function march({ state, players, send, step }, ignored = null) {
  let result;
  while (!result) {
    const snapshot = state.toJSON();
    for (const p of players) {
      if (!p.connected || p === ignored || !state.players.has(p.id)) continue;
      const unit = snapshot.knight.units[p.lane];
      // A reaction of 0.4–0.9 seconds to visible limb calls, no state edits.
      if (state.roundElapsedMs - unit.start < 400 + (Number(p.id) * 100 + unit.stride * 100) % 600) continue;
      const needed = snapshot.knight.route[unit.stride] & p.charge;
      const index = LIMBS.filter(bit => bit & p.charge).indexOf(needed);
      const message = action(snapshot, snapshot.players[p.id], index);
      if (message) send(p, message);
    }
    result = step();
  }
  return result;
}

test('two to twelve pilots can march, jump and raise gates through normal controls', () => {
  for (let count = 2; count <= 12; count++) {
    const fixture = setup(count);
    const { state, players, step } = fixture;
    assert.equal(state.knight.units.length, Math.ceil(count / 4));
    assert.ok(state.knight.route.includes(PIT));
    assert.ok(state.knight.route.includes(GATE));
    for (const p of players) assert.ok(options(state, p).length);
    const outcome = march(fixture);
    assert.equal(outcome.reason, 'cleared');
    assert.ok(state.roundElapsedMs > 29_000 && state.roundElapsedMs < 60_000);
    assert.deepEqual(outcome.winnerIds, players.map(p => p.id));
    assert.deepEqual(Object.values(outcome.pointsByPlayer), Array(count).fill(3));
    assert.equal(step(), outcome);
  }
});

test('a foot cannot act for a teammate and two simultaneous feet faceplant on a normal step', () => {
  const { state, players: [a, b], send, step, observer } = setup();
  const unit = state.knight.units[0];
  const message = action(state, a, 0);
  send(observer, message);
  send(b, message);
  send(a, { ...message, round: 2 });
  assert.equal(unit.pressed, 0);
  send(a, message);
  send(a, message);
  assert.equal(unit.pressed, a.charge & 1);
  send(b, action(state, b, 0));
  assert.equal(unit.phase, 'fall');
  step(1200);
  assert.equal(unit.stride, 0);
  assert.equal(unit.phase, 'call');
  send(a, message);
  assert.equal(unit.pressed, 0, 'stale press from the failed attempt');
});

test('missing one assigned limb prevents a solo win even with extra pilots', () => {
  for (const count of [2, 4, 5]) {
    const fixture = setup(count);
    const result = march(fixture, fixture.players.at(-1));
    assert.equal(result.reason, 'time-limit');
    assert.deepEqual(Object.values(result.pointsByPlayer), Array(count).fill(0));
  }
});

test('a returning pilot regains a job and a smaller crew can take over an unmanned knight', () => {
  const fixture = setup(5);
  const { players, state, step } = fixture;
  players[1].connected = players[3].connected = false;
  step();
  assert.equal(state.knight.units.length, 1);
  players[3].connected = players[1].connected = true;
  step();
  assert.equal(state.knight.units.length, 2);
  assert.ok(players[3].charge);
  players[3].connected = false;
  state.players.delete(players[1].id);
  step();
  const result = march(fixture);
  assert.equal(result.reason, 'cleared');
  assert.equal(result.pointsByPlayer['3'], 3);
  assert.equal(result.pointsByPlayer['1'], undefined);
});

test('a missing sword arm only changes its own crew and an accepted step survives the handoff', () => {
  const { players, state, step, send } = setup(8);
  step(1000 / 30);
  const snapshot = state.toJSON();
  const unit = state.knight.units[1];
  snapshot.knight.units[1].due = Math.fround(unit.due);
  send(players[1], action(snapshot, snapshot.players[1], 0));
  const before = unit.toJSON();
  players[6].connected = false;
  step();
  assert.deepEqual(unit.toJSON(), before);
  assert.equal(unit.pressed, 1);
  assert.deepEqual(options(state, players[2]), ['Right foot', 'Sword']);
  assert.deepEqual(options(state, players[5]), ['Shield']);
  assert.equal(march({ players, state, step, send }).reason, 'cleared');
});

test('losing a reservation permanently cancels a two-player march', () => {
  const { state, players, step } = setup();
  state.players.delete(players[1].id);
  assert.equal(step().reason, 'too-few-players');
});
