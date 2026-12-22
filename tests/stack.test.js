import test from 'node:test';
import assert from 'node:assert/strict';
import { PartyState, PlayerState } from '../server/state.js';
import { act, createRound, updateRound } from '../server/minigames/stack.js';
import { STACK_FLOORS, SWING_MS, SETTLE_MS, craneX, massOffset, stackAction, stackOptions, stackStatus } from '../shared/stack.js';

function setup(count = 2) {
  const state = new PartyState({ gameId: 'stack', phase: 'playing', round: 6 });
  const builders = Array.from({ length: count }, (_, i) => {
    const p = new PlayerState({ id: String(i), name: 'Builder ' + i });
    state.players.set(p.id, p);
    return p;
  });
  const round = createRound(state);
  const step = dtMs => updateRound(state, round, { dtMs });
  const send = (p, data) => act(state, p, data, round);
  const press = (p, index = 0) => send(p, stackAction(state, p, index));
  // Approach the desired mark on the first sweep through the center.
  function aim(x) {
    const start = state.roundElapsedMs;
    let time = start;
    while (Math.abs(craneX(state, time) - x) > 1 && time - start < SWING_MS) time++;
    assert.ok(time - start < SWING_MS);
    step(time - start);
    return time - start;
  }
  return { state, builders, round, step, send, press, aim };
}

test('one bounded drop uses the authoritative swing and a clean landing stores the centered floor', () => {
  const { state, builders: [p], step, press, send } = setup();
  const drop = stackAction(state, p, 0);
  assert.deepEqual(stackOptions(state, p), ['Drop']);
  assert.equal(stackAction(state, p, 1), null);
  state.phase = 'countdown';
  assert.equal(send(p, drop), false);
  state.phase = 'playing';
  for (const fields of [{ floor: 0 }, { round: 7 }, { action: 'room', room: 1 }]) {
    assert.equal(send(p, { ...drop, ...fields }), false);
  }
  const late = new PlayerState({ id: 'late' });
  state.players.set(late.id, late);
  assert.equal(send(late, drop), false);
  step(1400);
  assert.equal(send(p, { ...drop, x: 124, now: 0 }), true);
  assert.equal(send(p, drop), false);
  assert.equal(press(p), false);
  assert.deepEqual(p.tower[0].toJSON(), { kind: 0, x: 0, centered: true });
  assert.equal(p.centered, 1);
  assert.equal(p.hearts, 3);
  assert.match(stackStatus(state, p), /Centered!/);
  step(SWING_MS - 1400 + SETTLE_MS);
  assert.equal(state.stackFloor, 2);
  assert.equal(send(p, drop), false);
  assert.equal(p.tower.length, 1);
});

test('an overhang moves the support, planter weight shifts balance, and an awning offers no support', () => {
  const { state, builders: [a, b], step, press, aim } = setup();
  aim(48);
  press(a);
  press(b);
  const edge = a.tower[0].x;
  assert.ok(edge > 45 && !a.centered);
  step(SETTLE_MS);
  assert.equal(state.stackRoom, 1);
  // The greenhouse's planter takes its weight past the right edge.
  aim(95);
  press(a);
  assert.equal(a.stackResult, 'miss');
  assert.equal(a.hearts, 2);
  step(state.stageEndsMs - state.roundElapsedMs + SETTLE_MS);
  assert.equal(state.stackRoom, 2);
  aim(edge);
  press(a);
  press(b);
  assert.equal(a.centered, 1);
  step(SETTLE_MS);
  aim(edge - 50);
  press(a);
  assert.equal(a.stackResult, 'miss', 'the bakery only supports 42 units on either side');
});

test('eliminated builders can vote and change their minds while the final builder still plays', () => {
  const { state, builders: [a, b, c], step, press, send } = setup(3);
  for (let i = 0; i < 3; i++) {
    press(a);
    press(b);
    step(1400);
    press(c);
    if (i < 2) step(SETTLE_MS);
  }
  assert.ok(!a.alive && !b.alive && c.alive);
  assert.equal(stackOptions(state, a).length, 3);
  const vote = stackAction(state, a, 1);
  assert.equal(send(a, vote), true);
  assert.equal(send(a, vote), false);
  assert.equal(press(a, 0), true);
  assert.equal(press(b, 0), true);
  assert.match(stackOptions(state, a)[0], /✓ Loft · 2/);
  assert.match(stackStatus(state, a), /Voted for Loft/);
  for (const room of [-1, 3, NaN, '2', 1.3]) assert.equal(send(a, { ...vote, room }), false);
  a.connected = false;
  assert.equal(send(a, vote), false);
  assert.equal(step(SETTLE_MS), null);
  assert.equal(state.stackRoom, 0);
  assert.equal(a.stackVote, -1);
  a.connected = true;
  assert.equal(send(a, vote), false);
  assert.equal(a.hearts, 0);
});

test('idle or disconnected seats lose one heart at each deadline and retain earned floors', () => {
  const { state, step, builders: [a, b], press } = setup();
  step(1400);
  press(a);
  a.connected = false;
  step(SWING_MS - 1401);
  assert.equal(b.hearts, 3);
  step(1);
  assert.equal(b.hearts, 2);
  const outcome = step(70000);
  assert.deepEqual(outcome.pointsByPlayer, { '0': 2, '1': 1 });
  assert.ok(state.roundElapsedMs < 30000);
  assert.equal(a.tower.length, 1);
  assert.equal(step(1000), outcome);
});

test('ten swings for twelve seats, faster every two floors, rank by height then centered drops', () => {
  const { state, builders, step, press, aim } = setup(12);
  for (let i = 1; i <= STACK_FLOORS; i++) {
    assert.equal(state.stackFloor, i);
    const start = state.roundElapsedMs;
    const firstCrossing = 1400 - Math.floor((i - 1) / 2) * 85;
    assert.equal(Math.abs(craneX(state, start + firstCrossing)), 0);
    const roof = builders[0].tower[i - 2]?.x ?? 0;
    const center = roof - massOffset(state.stackRoom, roof);
    if (i === 10) {
      press(builders[11]);
      aim(center - 29);
      press(builders[10]);
    }
    aim(center);
    for (const p of builders) if (!p.stackResult) press(p);
    const outcome = step(SETTLE_MS);
    if (i < 10) assert.equal(outcome, null);
    else {
      assert.equal(outcome.winnerIds.length, 10);
      assert.equal(outcome.pointsByPlayer['0'], 3);
      assert.equal(outcome.pointsByPlayer['10'], 2);
      assert.equal(outcome.pointsByPlayer['11'], 1);
      assert.equal(outcome.metricsByPlayer['0'].label, '10 floors · 10 centered');
    }
  }
  assert.ok(state.roundElapsedMs <= 65000);
});
