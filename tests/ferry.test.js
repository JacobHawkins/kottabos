import test from 'node:test';
import assert from 'node:assert/strict';
import { PartyState, PlayerState } from '../server/state.js';
import { act, createRound, updateRound } from '../server/minigames/ferry.js';
import { BOARDING_MS, REVEAL_MS, ferryAction } from '../shared/ferry.js';
import { ferryStatus } from '../client/field-status.js';
import { STEP_MS } from '../shared/constants.js';

function start(count = 4) {
  const state = new PartyState({ gameId: 'ferry', phase: 'playing', round: 9 });
  const players = Array.from({ length: count }, (_, i) => new PlayerState({ id: String(i), name: 'P' + i }));
  for (const p of players) state.players.set(p.id, p);
  const round = createRound(state);
  const choose = (p, boat, fields) => act(state, p, { round: 9, bell: state.ferryBell,
    action: p.alive ? 'board' : 'ghost', boat, ...fields }, round);
  const step = (dtMs = STEP_MS) => updateRound(state, round, { dtMs });
  return { state, round, players, choose, step };
}

test('living choices are private, replaceable, retained across disconnects and locked at the bell', () => {
  const { state, round, players: [a,b,c,d], choose, step } = start();
  const before = state.toJSON();
  assert.ok(choose(a, 0));
  assert.ok(choose(b, 2));
  assert.ok(choose(c, 0));
  assert.deepEqual(state.toJSON(), before);
  b.connected = false;
  assert.equal(choose(b, 0), false);
  b.connected = true;
  assert.equal(round.choices.get(b.id), 2);
  step(BOARDING_MS - 1);
  assert.ok(choose(a, 2));
  round.pick = () => 1;
  d.connected = false;
  assert.equal(step(1), null);
  assert.equal(state.gameStage, 'reveal');
  assert.equal(choose(a, 1), false);
  assert.deepEqual([a, b, c, d].map(p => p.ferryBoat), [2, 2, 0, 1]);
  assert.equal(state.sunkBoat, 2);
  assert.deepEqual([a, b, c, d].map(p => p.hearts), [2, 2, 3, 3]);
  step(REVEAL_MS);
  assert.equal(round.choices.size, 0);
  assert.equal(state.ferryBell, 2);
  assert.equal(state.sunkBoat, -1);
  assert.ok([a,b,c,d].every(p => p.ferryBoat === -1));
  assert.equal(choose(b, 0, { bell: 1 }), false);
});

test('spectators, invalid boats, stale actions and forged roles cannot influence a crossing', () => {
  const { state, round, players: [a], choose } = start();
  const late = new PlayerState({ id: 'late' });
  state.players.set(late.id, late);
  assert.equal(choose(late, 0), false);
  for (const boat of [-1, .5, 3, '0', Infinity, null]) assert.equal(choose(a, boat), false);
  for (const fields of [{ action: 'ghost' }, { round: 8 }, { bell: 2 }]) assert.equal(choose(a, 0, fields), false);
  state.phase = 'countdown';
  assert.equal(choose(a, 0), false);
  assert.equal(round.choices.size, 0);
});

test('the first tied boat in the visible wave path sinks and the direction alternates', () => {
  const { state, players: [a, b], choose, step } = start(2);
  const initial = state.waveFromRight;
  for (let i = 0; i < 2; i++) {
    choose(a, 0); choose(b, 2);
    const fromRight = state.waveFromRight;
    assert.equal(fromRight, i ? !initial : initial);
    step(BOARDING_MS);
    assert.equal(state.sunkBoat, fromRight ? 2 : 0);
    step(REVEAL_MS);
  }
  assert.equal(a.hearts, 2);
  assert.equal(b.hearts, 2);
});

test('ghosts share visible slots, lock two seconds early, and only count with a living passenger', () => {
  const { state, players: [a,b,c,d], choose, step } = start();
  for (let i = 0; i < 3; i++) {
    choose(a, 0); choose(b, 0); choose(c, 1); choose(d, 2);
    step(BOARDING_MS + REVEAL_MS);
  }
  assert.ok(!a.alive && !b.alive && c.alive && d.alive);
  assert.equal(choose(a, 1, { action: 'board' }), false);
  assert.ok(choose(a, 0));
  assert.equal(a.ferryBoat, 0);
  assert.equal(choose(b, 0), false);
  const client = state.toJSON();
  assert.equal(ferryAction(client, client.players[b.id], 0), null);
  assert.ok(choose(a, 1));
  assert.ok(choose(b, 0));
  step(BOARDING_MS - 2000);
  assert.equal(choose(a, 2), false);
  assert.match(ferryStatus(state, a, 1), /locked/);
  assert.ok(choose(c, 1));
  assert.ok(choose(d, 2));
  step(2000);
  assert.equal(state.sunkBoat, 1);
  step(REVEAL_MS);
  assert.equal(a.ferryBoat, -1);
  const first = state.waveFromRight ? 2 : 0;
  choose(a, first);
  choose(c, 1); choose(d, 2 - first);
  step(BOARDING_MS);
  assert.equal(state.sunkBoat, 1, 'an unoccupied boat with a ghost never sinks');
  step(REVEAL_MS);
  choose(a, 1); choose(c, 1); choose(d, 0);
  assert.equal(step(BOARDING_MS), null, 'show the final sinking before publishing results');
  const result = step(REVEAL_MS);
  assert.deepEqual(result.pointsByPlayer, { [a.id]: 1, [b.id]: 1, [c.id]: 3, [d.id]: 4 });
  assert.equal(step(), result);
});

test('idle players are assigned boats, lose hearts and share a simultaneous final place', () => {
  for (let n = 2; n <= 12; n++) {
    const { state, round, players, step } = start(n);
    round.pick = () => 0;
    assert.ok(players.every(p => p.hearts === 3));
    players[0].connected = false;
    let outcome;
    for (let tick = 0; tick < 2550 && !outcome; tick++) outcome = step();
    assert.equal(outcome.reason, 'simultaneous-elimination');
    assert.equal(outcome.winnerIds.length, n);
    assert.ok(Object.values(outcome.pointsByPlayer).every(points => points === 1));
    assert.ok(state.roundElapsedMs < 85_000);
  }
});

test('twelve players can spread losses across fifteen bells and still decide a sole winner', () => {
  const { state, players, choose, step } = start(12);
  let outcome;
  for (const p of players) choose(p, 0);
  step(BOARDING_MS + REVEAL_MS);
  // Minimize the crowd on each sinking boat. Once ghosts appear a single
  // passenger can lose a heart even when both other boats are twice as full.
  for (const [ones, twos] of [[0,4],[4,0],[0,2],[1,1],[2,0],[0,1],[0,1],[0,1],[0,1],[0,1],[1,0],[1,0],[1,0],[1,0]]) {
    const first = state.waveFromRight ? 2 : 0;
    const ghost = players.find(p => !p.alive);
    if (ghost) choose(ghost, first);
    const target = [...players.filter(p => p.hearts === 1).slice(0, ones), ...players.filter(p => p.hearts === 2).slice(0, twos)];
    for (const p of target) choose(p, first);
    players.filter(p => p.alive && !target.includes(p)).forEach((p, i) => choose(p, i % 2 ? 1 : 2 - first));
    step(BOARDING_MS);
    assert.equal(state.sunkBoat, first);
    outcome = step(REVEAL_MS);
  }
  assert.equal(outcome.reason, 'last-survivor');
  assert.equal(state.ferryBell, 15);
  assert.equal(outcome.winnerIds.length, 1);
  assert.equal(outcome.pointsByPlayer[outcome.winnerIds[0]], 12);
  assert.equal(state.roundElapsedMs, 15 * (BOARDING_MS + REVEAL_MS));
});
