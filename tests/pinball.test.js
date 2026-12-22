import assert from 'node:assert/strict';
import test from 'node:test';
import { PartyState, PlayerState } from '../server/state.js';
import { act, createRound, updateRound } from '../server/minigames/pinball.js';
import { MAX_PLAYERS, STEP_MS } from '../shared/constants.js';
import {
  BUMPERS, PIN, bumperRadius, goalAngle, goalAt, incoming, pinballAction, pinballOptions, shouldFlip,
} from '../shared/pinball.js';

function setup(n = 2) {
  const state = new PartyState({ gameId: 'pinball', phase: 'playing', round: 5 });
  const players = Array.from({ length: n }, (_, i) => new PlayerState({ name: 'Seat ' + i, id: String(i) }));
  players.forEach(p => state.players.set(p.id, p));
  const round = createRound(state);
  const balls = [...state.entities].filter(e => e.kind === 'ball');
  return { state, round, players, balls, tick: dtMs => updateRound(state, round, { dtMs }),
    send: (p, action) => act(state, p, action, round) };
}

function nearGoal(ball, p, state) {
  const angle = goalAngle(p.lane, state.laneCount);
  Object.assign(ball, { owner: '', due: state.roundElapsedMs, power: angle,
    x: PIN.x + (PIN.edge - 2) * Math.cos(angle), y: PIN.y + (PIN.edge - 2) * Math.sin(angle) });
}

test('each goal has a clear lane, and serves telegraph to distinct players in parties of 2–12', () => {
  for (let n = 2; n <= MAX_PLAYERS; n++) {
    const { state, players, balls } = setup(n);
    assert.equal(balls.length, Math.ceil(n / 2));
    assert.equal(new Set(balls.map(ball => ball.owner)).size, balls.length);
    for (const p of players) {
      assert.equal(goalAt(Math.atan2(p.y - PIN.y, p.x - PIN.x), n), p.lane);
      assert.equal(p.hearts, 2);
    }
    for (const ball of balls) {
      const hit = incoming(state, ball, 0);
      assert.equal(players[hit.lane].id, ball.owner);
      assert.ok(hit.ms > 1500);
    }
  }
});

test('either flip saves a serve and directs its rebound to the selected side', () => {
  for (const side of [0, 1]) {
    const { state, tick, balls: [ball], send } = setup();
    const p = state.players.get(ball.owner);
    const initial = ball.power;
    assert.equal(shouldFlip(state, p), false);
    tick(1400);
    assert.ok(shouldFlip(state, p));
    assert.ok(send(p, pinballAction(state, p, side)));
    tick(500);
    assert.equal(p.hearts, 2);
    assert.ok(p.dingAtMs > 0);
    assert.ok(Math.cos(ball.power - initial) < 0);
    assert.equal(Math.sign(ball.power - Math.atan2(Math.sin(initial), Math.cos(initial)) - Math.PI), side ? 1 : -1);
  }
});

test('repeat flips accept a rounded wire snapshot, reject duplicate commands and enforce cooldowns', () => {
  const { state, tick, players: [a], send } = setup();
  tick(STEP_MS);
  const first = pinballAction(state, a, 0);
  assert.ok(send(a, first));
  tick(PIN.resetMs - 1);
  assert.equal(pinballAction(state, a, 1), null);
  tick(2);
  assert.equal(send(a, first), false);
  const wire = state.toJSON();
  const me = wire.players[a.id];
  me.actionAtMs = Math.fround(a.actionAtMs);
  assert.notEqual(me.actionAtMs, a.actionAtMs);
  const next = pinballAction(wire, me, 1);
  assert.ok(send(a, next));
  assert.equal(a.charge, 1);
  assert.equal(send(a, next), false);
});

test('reserved players are vulnerable, simultaneous hits cost only one heart and spectators cannot fire', () => {
  const { players: [a], balls, state, tick, send } = setup(4);
  const spectator = new PlayerState({ id: 'late' });
  state.players.set(spectator.id, spectator);
  const input = pinballAction(state, a, 0);
  for (const patch of [{ index: 2 }, { index: .5 }, { index: -1 }, { round: 4 }, { action: 'pulse' }]) {
    assert.equal(send(a, { ...input, ...patch }), false);
  }
  assert.deepEqual(pinballOptions(state, spectator), []);
  assert.equal(send(spectator, input), false);
  a.connected = false;
  assert.equal(send(a, input), false);
  for (const ball of balls) nearGoal(ball, a, state);
  tick(20);
  assert.equal(a.hearts, 1);
  a.connected = true;
  assert.ok(a.immuneUntilMs > state.roundElapsedMs);
  tick(1350);
  nearGoal(balls[0], a, state);
  tick(20);
  assert.equal(a.alive, false);
  assert.equal(send(a, input), false);
  assert.deepEqual(pinballOptions(state, a), ['Rose', 'Gold', 'Sky']);
});

test('a bumper pulse warns, then expands and reflects a ball that would miss the resting bumper', () => {
  const { players: [a, b], balls: [ball], state, tick, send } = setup(4);
  for (const p of [a, b]) Object.assign(p, { alive: false, hearts: 0 });
  const bumper = state.entities[0];
  assert.ok(send(a, pinballAction(state, a, 0)));
  assert.equal(pinballAction(state, a, 2), null);
  assert.equal(pinballAction(state, b, 0), null);
  tick(PIN.warningMs - 1);
  assert.equal(bumperRadius(bumper, state.roundElapsedMs), 23);
  Object.assign(ball, { owner: '', power: 0, due: 0, x: bumper.x - 45, y: bumper.y });
  a.connected = false;
  tick(2);
  assert.equal(bumperRadius(bumper, state.roundElapsedMs), 50);
  assert.ok(Math.cos(ball.power) < 0);
  assert.ok(ball.x <= bumper.x - 50 - PIN.radius);
  a.connected = true;
  assert.equal(bumper.owner, a.id);
  tick(PIN.pulseMs);
  assert.equal(bumper.owner, '');
  assert.equal(bumperRadius(bumper, state.roundElapsedMs), 23);
  assert.ok(pinballAction(state, b, 0));
  assert.equal(pinballAction(state, a, 1), null);
});

test('the last simultaneous misses tie, and timeouts award surviving players equal places', () => {
  const { players: [a, b, c, d], balls, state, tick } = setup(4);
  for (const p of [a, b, c, d]) p.hearts = 1;
  nearGoal(balls[0], c, state);
  nearGoal(balls[1], d, state);
  assert.equal(tick(20), null);
  nearGoal(balls[0], a, state);
  nearGoal(balls[1], b, state);
  const result = tick(20);
  assert.deepEqual(result.winnerIds, [a.id, b.id]);
  assert.deepEqual(result.pointsByPlayer, { 0: 3, 1: 3, 2: 1, 3: 1 });
  assert.equal(tick(100), result);
  const idle = setup();
  idle.state.entities.splice(BUMPERS.length, 1);
  const timed = idle.tick(PIN.duration);
  assert.equal(timed.reason, 'time-limit');
  assert.deepEqual(timed.pointsByPlayer, { 0: 1, 1: 1 });
});
