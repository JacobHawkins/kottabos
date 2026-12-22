import test from 'node:test';
import assert from 'node:assert/strict';
import { PartyState, PlayerState } from '../server/state.js';
import { act, createRound, updateRound } from '../server/minigames/heist.js';
import { MAX_PLAYERS, PLAYER_RADIUS } from '../shared/constants.js';
import {
  COVER, DOCK, HEIST, MIRRORS, RUBY, SWEEP_MS, heistAction, inBeam, inReflection, mirrorTime,
  moveHeist, onDock, reflection, sheltered, sweepAt,
} from '../shared/heist.js';

function setup(n = 2) {
  const state = new PartyState({ phase: 'playing', gameId: 'heist', round: 7 });
  const players = Array.from({ length: n }, (_, i) => new PlayerState({ id: String(i), name: 'Thief ' + i }));
  for (const p of players) state.players.set(p.id, p);
  const round = createRound(state);
  const step = (dtMs, input) => updateRound(state, round, { dtMs, inputs: new Map([['0', input]]) });
  return { state, players, round, step };
}

test('two to twelve runners have clear starts, reachable gems, and solid cover on both sides', () => {
  for (let n = 2; n <= MAX_PLAYERS; n++) {
    const { state, players } = setup(n);
    assert.equal(new Set(players.map(p => p.x + ',' + p.y)).size, n);
    for (const p of players) {
      assert.equal(p.hearts, 3);
      assert.ok(!onDock(p) && !COVER.some(c => Math.hypot(p.x - c.x, p.y - c.y) <= c.r + PLAYER_RADIUS));
      assert.ok(state.entities.some(e => e.kind === 'gem' && Math.hypot(p.x - e.x, p.y - e.y) < 120));
    }
    for (const e of state.entities) {
      assert.ok(!onDock(e) || e.kind === 'mirror');
      assert.ok(!COVER.some(c => Math.hypot(e.x - c.x, e.y - c.y) <= c.r + PLAYER_RADIUS));
    }
  }
  const { state, round } = setup();
  for (const c of COVER) {
    const start = { x: c.x, y: c.y - c.r - 32 };
    const p = moveHeist(start, { x: 0, y: 1 }, 800, round.arena, state);
    assert.equal(p.y, c.y - c.r - PLAYER_RADIUS, 'cannot tunnel through cover');
  }
});

test('carrying slows movement, a dock deposit banks once, and a single gem cannot be duplicated', () => {
  const { state, round, step, players: [a, b] } = setup();
  const move = p => moveHeist(p, { y: 1 }, 100, round.arena, state).y - p.y;
  const fast = move(a);
  step(400, { y: -1 });
  assert.equal(a.haul, 1);
  assert.equal(a.fieldScore, 0);
  assert.ok(move(a) < fast);
  const gem = state.entities.find(e => e.owner === a.id);
  Object.assign(b, { x: gem.x, y: gem.y });
  step(0);
  assert.equal(b.haul, 0);
  step(900, { y: 1 });
  assert.ok(onDock(a));
  assert.equal(a.haul, 0);
  assert.equal(a.fieldScore, 1);
  step(gem.due - state.roundElapsedMs - 1);
  assert.equal(a.fieldScore, 1);
  assert.equal(b.haul, 0, 'the gem is still replenishing');
  step(1);
  assert.equal(b.haul, 1);
  state.players.delete(b.id);
  step(10);
  assert.equal(gem.owner, '', 'permanent departure releases held gems');
});

test('a sweep spills loot even during disconnect, respects real shadows and charges only one heart', () => {
  const { state, players: [a, b], step } = setup();
  const late = new PlayerState({ id: 'late', x: 348, y: 272 });
  state.players.set(late.id, late);
  Object.assign(b, { x: 250, y: 338 });
  assert.equal(sheltered(b), true);
  step(400, { y: -1 });
  const gem = state.entities.find(e => e.owner === a.id);
  assert.equal(late.haul, 0);
  const y = a.y;
  a.connected = false;
  step(4500, { y: 1 });
  assert.equal(a.y, y);
  assert.deepEqual([a.hearts, a.haul, b.hearts], [2, 0, 3]);
  assert.equal(gem.owner, '');
  assert.ok(Math.hypot(gem.x - a.x, gem.y - a.y) > 23);
  Object.assign(b, { x: gem.x, y: gem.y });
  step(0);
  assert.equal(b.haul, 1, 'another runner can take the spill');
  a.connected = true;
  step(2000);
  assert.equal(a.hearts, 2);
  Object.assign(b, { x: 384, y: 430 });
  step(2 * SWEEP_MS);
  assert.deepEqual([a.hearts, a.alive, b.hearts], [0, false, 3]);
  assert.equal(late.participating, false);
  assert.ok(heistAction(state, a, 0));
});

test('only eliminated participants can lock a mirror, with a visible lead and a single turn per sweep', () => {
  const { state, round, players: [a, b, c], step } = setup(3);
  const m = state.entities[0];
  const command = { action: 'mirror', index: 0, sweep: 0, round: state.round };
  act(state, a, command, round);
  assert.equal(m.owner, '');
  Object.assign(a, { alive: false, hearts: 0 });
  Object.assign(c, { alive: false, hearts: 0 });
  for (const patch of [{ index: -1 }, { index: .5 }, { index: 3 }, { index: '0' }, { sweep: 1 }, { round: 6 }]) {
    act(state, a, { ...command, ...patch }, round);
  }
  state.phase = 'countdown';
  act(state, a, command, round);
  state.phase = 'playing';
  a.connected = false;
  act(state, a, command, round);
  a.connected = true;
  assert.equal(m.owner, '');
  assert.deepEqual(heistAction(state, a, 0), command);
  act(state, a, command, round);
  act(state, c, command, round);
  assert.equal(m.owner, a.id);
  assert.equal(m.due, mirrorTime(0, 0));
  assert.equal(heistAction(state, a, 1), null);
  assert.equal(heistAction(state, c, 0), null);
  assert.ok(heistAction(state, c, 2));
  const end = reflection(m);
  Object.assign(b, { x: (end.x + m.x) / 2, y: (end.y + m.y) / 2 });
  assert.ok(inReflection(b, m));
  assert.ok(!inBeam(b, sweepAt(m.due)));
  a.connected = false;
  step(m.due - 1);
  assert.equal(b.hearts, 3, 'the dotted preview is harmless');
  a.connected = true;
  assert.equal(m.owner, a.id);
  step(1);
  assert.equal(b.hearts, 2);
  step(SWEEP_MS - state.roundElapsedMs);
  assert.equal(b.hearts, 2);
  assert.equal(m.owner, '');
  act(state, a, command, round);
  assert.equal(m.owner, '', 'replaying an expired tap cannot lock the next sweep');
  assert.equal(heistAction(state, a, 0).sweep, 1);
});

test('mirror angles always meet the beam, clip to cover and guarantee a warning before reflection', () => {
  const { state, players: [a] } = setup();
  Object.assign(a, { alive: false, hearts: 0 });
  for (let sweep = 0; sweep < 6; sweep++) {
    MIRRORS.forEach((m, i) => {
      const time = mirrorTime(sweep, i);
      assert.ok(inBeam(m, sweepAt(time)));
      state.roundElapsedMs = time - 1199;
      const turn = heistAction(state, a, i);
      if (sweep === 5) assert.equal(turn, null);
      else assert.equal(turn.sweep, sweep + 1);
    });
  }
  const m = { ...MIRRORS[1], power: 1 };
  const end = reflection(m);
  assert.ok(end.y > 0, 'the central reflection hits a boulder');
  assert.ok(!inReflection({ x: m.x + 460 * .55, y: 20 }, m), 'the far side is safe');
});

test('reserving the next sweep still allows a turn before the current light reaches the opposite shore', () => {
  const { state, round, players: [a] } = setup();
  Object.assign(a, { alive: false, hearts: 0 });
  state.roundElapsedMs = 19000;
  const left = heistAction(state, a, 0);
  assert.equal(left.sweep, 3);
  act(state, a, left, round);
  assert.equal(heistAction(state, a, 1), null);
  const right = heistAction(state, a, 2);
  assert.equal(right.sweep, 2);
  act(state, a, right, round);
  assert.equal(state.entities[2].owner, a.id);
});

test('the final ruby is worth five, and banked gems win even after three catches', () => {
  const { state, players: [a, b, c], step } = setup(3);
  Object.assign(a, { fieldScore: 7 });
  Object.assign(b, { x: 384, y: 430 });
  Object.assign(c, { x: 384, y: 420 });
  step(HEIST.duration - 10001);
  assert.equal(a.alive, false);
  assert.ok(!state.entities.some(e => e.kind === 'ruby'));
  step(1);
  assert.equal(state.entities.filter(e => e.kind === 'ruby').length, 1);
  Object.assign(b, { x: RUBY.x, y: RUBY.y });
  step(0);
  assert.equal(b.haul, 5);
  Object.assign(b, { x: 384, y: DOCK.y });
  step(1);
  assert.equal(b.fieldScore, 5);
  c.haul = 8;
  Object.assign(c, { x: 250, y: 338 });
  const result = step(10000);
  assert.equal(state.roundElapsedMs, HEIST.duration);
  assert.deepEqual(result.winnerIds, [a.id]);
  assert.deepEqual(result.pointsByPlayer, { 0: 3, 1: 2, 2: 1 });
  assert.equal(result.metricsByPlayer[a.id].label, '7 banked');
  assert.equal(step(1000), result);
});

test('a complete wipeout ends early and simultaneous bank leaders share first', () => {
  const { state, step, players } = setup();
  const result = step(HEIST.duration);
  assert.ok(state.roundElapsedMs < HEIST.duration);
  assert.ok(players.every(p => p.hearts === 0 && !p.alive));
  assert.deepEqual(result.pointsByPlayer, { 0: 1, 1: 1 });
  assert.deepEqual(result.winnerIds, players.map(p => p.id));
});
