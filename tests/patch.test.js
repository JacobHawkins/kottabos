import test from 'node:test';
import assert from 'node:assert/strict';
import { PartyState, PlayerState } from '../server/state.js';
import { createRound, act, updateRound } from '../server/minigames/patch.js';
import { PATCH_COUNT, PATCHES, TURN_MS, REVEAL_MS, patchAction, patchOptions, patchShape, patchStatus } from '../shared/patch.js';

function setup(count = 2) {
  const state = new PartyState({ phase: 'playing', gameId: 'patch', round: 11 });
  const players = Array.from({ length: count }, (_, i) => {
    const p = new PlayerState({ id: String(i), name: 'Tailor ' + i });
    state.players.set(p.id, p);
    return p;
  });
  const round = createRound(state);
  const send = (p, data) => act(state, p, data, round);
  const press = (p, index) => send(p, patchAction(state, p, index));
  function solve(p) {
    const turns = (p.patchTarget - p.patchAngle + 4) % 4;
    for (let i = 0; i < turns; i++) assert.ok(press(p, 1));
    assert.ok(press(p, 2));
  }
  const step = dtMs => updateRound(state, round, { dtMs });
  return { state, players, send, press, solve, step };
}

test('each fabric has four distinct quarter-turns and all preserve area', () => {
  for (let kind = 0; kind < PATCHES.length; kind++) {
    const poses = Array.from({ length: 4 }, (_, angle) => patchShape(kind, angle));
    assert.equal(new Set(poses.map(p => p.join(''))).size, 4);
    const original = poses[0].join('').replaceAll('.', '').length;
    for (const pose of poses) {
      assert.equal(pose.join('').replaceAll('.', '').length, original);
      assert.ok(pose.length === 5 && pose.every(row => row.length === 5));
    }
  }
});

test('rotate either way, then lock exactly once. A right turn solves the opening challenge', () => {
  const { state, players: [a, b], send, press, step } = setup();
  const turn = patchAction(state, a, 1);
  assert.deepEqual(patchOptions(state, a), ['Turn left', 'Turn right', 'Stitch']);
  for (const bad of [{ round: 10 }, { patch: 2 }, { index: 1.5 }, { index: 3 }, { action: 'stitch' }]) {
    assert.equal(send(a, { ...turn, ...bad }), false);
  }
  state.phase = 'countdown';
  assert.equal(send(a, turn), false);
  state.phase = 'playing';
  const late = new PlayerState({ id: 'late' });
  state.players.set(late.id, late);
  assert.equal(send(late, turn), false);
  press(b, 0);
  assert.equal(b.patchAngle, 3);
  assert.equal(a.patchAngle, 0);
  assert.ok(send(a, { ...turn, score: 100, angle: 2 }));
  assert.equal(a.patchAngle, 1);
  assert.ok(press(a, 2));
  assert.equal(send(a, turn), false);
  assert.equal(press(a, 2), false);
  press(b, 2);
  assert.equal(a.fieldScore, 0, 'wait for the joint reveal');
  step(1200);
  assert.equal(state.gameStage, 'reveal');
  assert.equal(a.fieldScore, 1);
  assert.equal(b.hearts, 2);
  assert.match(patchStatus(state, a), /fits/);
  assert.equal(press(b, 0), false);
  step(REVEAL_MS);
  assert.equal(state.patchIndex, 2);
  assert.equal(send(a, turn), false);
  assert.notEqual(a.patchAngle, b.patchAngle);
});

test('unstitched matches miss at timeout and reserved seats keep locked answers, lives and votes', () => {
  const { state, players: [a, b], press, solve, step } = setup();
  for (let i = 1; i <= 3; i++) {
    solve(a);
    if (i === 1) press(b, 1);
    a.connected = b.connected = false;
    assert.equal(press(b, 2), false);
    step(TURN_MS - 1);
    assert.equal(b.hearts, 4 - i);
    step(1);
    assert.equal(b.hearts, 3 - i);
    assert.equal(a.fieldScore, i);
    a.connected = b.connected = true;
    if (i < 3) step(REVEAL_MS);
  }
  assert.ok(!b.alive && a.alive);
  assert.equal(press(b, 3), false);
  assert.equal(press(b, 0), true);
  assert.equal(press(b, 1), true);
  assert.match(patchOptions(state, b)[1], /✓ Fish · 1/);
  b.connected = false;
  step(REVEAL_MS);
  assert.equal(state.patchKind, 1);
  b.connected = true;
  assert.equal(b.patchVote, -1);
  assert.equal(b.hearts, 0);
  assert.ok(!b.alive);
});

test('eight patches rank twelve players by total matches, retaining scores after elimination', () => {
  const { players, state, solve, press, step } = setup(12);
  for (let n = 1; n <= PATCH_COUNT; n++) {
    assert.equal(state.patchIndex, n);
    for (const [i, p] of players.entries()) {
      if (!p.alive) continue;
      if (i < 2 || n <= 11 - i) solve(p);
      else press(p, 2);
    }
    step(1200);
    const result = step(REVEAL_MS);
    if (n < PATCH_COUNT) assert.equal(result, null);
    else {
      assert.equal(players[7].fieldScore, 4);
      assert.ok(!players[7].alive);
      assert.equal(result.pointsByPlayer['7'], 5);
      assert.equal(result.pointsByPlayer['11'], 1);
      assert.deepEqual(result.winnerIds, ['0', '1', '2', '3']);
      assert.equal(result.pointsByPlayer['0'], 9);
      assert.equal(step(5000), result);
    }
  }
});

test('an idle party loses three hearts and exits early with a tie', () => {
  const { step, state } = setup();
  const result = step(50000);
  assert.equal(state.patchIndex, 3);
  assert.equal(state.roundElapsedMs, 3 * (TURN_MS + REVEAL_MS));
  assert.deepEqual(result.pointsByPlayer, { '0': 1, '1': 1 });
});
