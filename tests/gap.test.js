import test from 'node:test';
import assert from 'node:assert/strict';
import { PartyState, PlayerState } from '../server/state.js';
import { createRound, updateRound, act } from '../server/minigames/gap.js';
import { action, bridged, lanes, cue, CROSSINGS } from '../shared/gap.js';

function setup(count = 2) {
  const state = new PartyState({ gameId: 'gap', phase: 'playing', round: 1 });
  const players = Array.from({ length: count }, (_, i) => new PlayerState({ id: String(i) }));
  for (const p of players) state.players.set(p.id, p);
  const round = createRound(state);
  const observer = new PlayerState({ id: 'watch' });
  state.players.set(observer.id, observer);
  const step = (dtMs = 100) => updateRound(state, round, { dtMs });
  const send = (p, message) => act(state, p, message, round);
  return { state, players, observer, step, send };
}

function run({ state, players, step, send }, idle = null) {
  let result;
  while (!result) {
    const snapshot = state.toJSON();
    for (const p of players) {
      const me = snapshot.players[p.id];
      if (idle === p || !me?.connected) continue;
      const { upper, lower, next } = lanes(snapshot, me);
      if (upper.due - state.roundElapsedMs < 1050 && cue(upper, me, true, state.roundElapsedMs) === 'now') {
        send(p, action(snapshot, me, 0));
      }
      if (lower && lower.due - state.roundElapsedMs < 620 && cue(lower, next, false, state.roundElapsedMs) === 'now') {
        send(p, action(snapshot, me, 1));
      }
    }
    result = step();
  }
  return result;
}

test('normal jump and bridge inputs clear all terrain as a pair, an odd party and twelve runners', () => {
  for (const count of [2, 3, 7, 12]) {
    const fixture = setup(count);
    const result = run(fixture);
    assert.equal(result.reason, 'cleared');
    assert.deepEqual(Object.values(result.pointsByPlayer), Array(count).fill(3));
    assert.ok(fixture.players.every(p => p.fieldScore === CROSSINGS));
    assert.ok(fixture.state.roundElapsedMs > 30_000 && fixture.state.roundElapsedMs < 45_000);
    assert.equal(fixture.step(), result);
  }
});

test('a runner cannot bridge their own gap or act after its deadline', () => {
  const { state, players: [a, b, c], observer, step, send } = setup(3);
  step(3000);
  const { upper, lower } = lanes(state, a);
  const bridge = action(state, c, 1);
  send(a, bridge);
  send(observer, bridge);
  send(c, { ...bridge, round: 2 });
  assert.equal(upper.power, -1);
  send(a, action(state, a, 0));
  send(c, bridge);
  assert.equal(upper.power, 3000);
  assert.equal(lower.power, -1);
  step(940);
  assert.equal(a.fieldScore, 1);
  assert.equal(b.fieldScore, 0);
  send(c, bridge);
  assert.equal(upper.power, -1);
});

test('an early bridge fades, a fall costs one heart and the team retries the same gap', () => {
  const fixture = setup();
  const { state, players: [a, b], step, send } = fixture;
  const { upper } = lanes(state, a);
  const lives = state.team.lives;
  step(2000);
  send(b, action(state, b, 1));
  assert.equal(upper.power, 2000);
  assert.ok(!bridged(upper));
  step(1100);
  send(a, action(state, a, 0));
  send(b, action(state, b, 0));
  send(a, action(state, a, 1));
  step(1000);
  assert.equal(a.fieldScore, 0);
  assert.equal(b.fieldScore, 1);
  assert.equal(state.team.lives, lives - 1);
  assert.equal(run(fixture).reason, 'cleared');
});

test('a clean first landing permits a second jump from a rounded network snapshot', () => {
  const { state, players, step, send } = setup();
  step(3100);
  for (const p of players) {
    send(p, action(state, p, 0));
    send(p, action(state, p, 1));
  }
  step(3700 + 1000 / 30);
  const snapshot = state.toJSON();
  for (const gap of snapshot.entities) gap.due = Math.fround(gap.due);
  for (const p of players) {
    send(p, action(snapshot, snapshot.players[p.id], 0));
    send(p, action(snapshot, snapshot.players[p.id], 1));
  }
  step(1500);
  for (const p of players) assert.equal(p.fieldScore, 2);
});

test('the next connected runner takes over a bridge and recovery rejoins in lane order', () => {
  const fixture = setup(3);
  const { state, players: [a, b, c], step } = fixture;
  assert.equal(lanes(state, a).next, b);
  b.connected = false;
  assert.equal(lanes(state, a).next, c);
  assert.equal(action(state, b, 0), null);
  step(4100);
  assert.equal(state.entities[1].kind, 'rescue');
  b.connected = true;
  step();
  assert.equal(lanes(state, a).next, b);
  state.players.delete(c.id);
  assert.equal(lanes(state, b).next, a);
  const result = run(fixture);
  assert.equal(result.reason, 'cleared');
  assert.deepEqual(result.pointsByPlayer, { 0: 3, 1: 3 });
});

test('a pair cannot win with one idle runner, but a trio can cover a dropped runner', () => {
  const fixture = setup();
  const result = run(fixture, fixture.players[1]);
  assert.equal(result.reason, 'out-of-lives');
  assert.deepEqual(result.pointsByPlayer, { 0: 0, 1: 0 });
  const trio = setup(3);
  trio.players[2].connected = false;
  assert.equal(run(trio).reason, 'cleared');
  assert.equal(trio.state.team.lives, 7);
  const pair = setup();
  pair.state.players.delete(pair.players[1].id);
  assert.equal(pair.step().reason, 'too-few-players');
});
