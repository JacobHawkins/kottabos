import test from 'node:test';
import assert from 'node:assert/strict';
import { PartyState, PlayerState } from '../server/state.js';
import { act, createRound, updateRound } from '../server/minigames/moving.js';
import { action, grips, holders, ROOMS } from '../shared/moving.js';
import { STEP_MS } from '../shared/constants.js';
import { normalizeInput } from '../shared/movement.js';

function setup(count = 2) {
  const state = new PartyState({ gameId: 'moving', phase: 'playing' });
  const players = Array.from({ length: count }, (_, i) => new PlayerState({ id: String(i) }));
  for (const p of players) state.players.set(p.id, p);
  const round = createRound(state);
  const observer = new PlayerState({ id: 'guest' });
  state.players.set(observer.id, observer);
  const press = (p, index = 0) => act(state, p, action(state, p, index), round);
  const step = (inputs, dtMs = STEP_MS) => updateRound(state, round, { dtMs, inputs });
  return { state, players, observer, round, step, press };
}

const right = { x: 1, y: 0 };

test('a handle cannot be forged, shared, replayed or moved alone', () => {
  const { state, players: [a, b], round, step, press, observer } = setup();
  const command = action(state, a, 0);
  act(state, observer, command, round);
  act(state, a, { ...command, lane: 1 }, round);
  act(state, a, { ...command, round: 5 }, round);
  assert.equal(observer.haul + a.haul, 0);
  act(state, a, command, round);
  const { x } = a;
  step(new Map([[a.id, right]]), 500);
  assert.equal(a.x, x);
  press(a);
  step(undefined, 300);
  act(state, a, command, round);
  assert.equal(a.haul, 0);
  press(a);
  press(b);
  assert.equal(holders(state, 0).length, 2);
  step(new Map([[a.id, { x: 0, y: 1 }]]), 300);
  assert.ok(Math.abs(state.moving.pieces[0].angle) > .3);
  assert.ok(Math.abs(b.x - 170) < .01);
  assert.ok(Math.abs(b.y - 192) < .01);
});

test('a disconnect drops a handle and returning players can grab again', () => {
  const { state, players: [a, b, c], step, press } = setup(3);
  [a, b, c].forEach(p => press(p));
  c.connected = false;
  step(new Map([[a.id, right], [b.id, right]]), 1000);
  assert.ok(state.moving.pieces[0].x > 180);
  assert.equal(c.haul, 0);
  b.connected = false;
  step(new Map([[a.id, right]]), 250);
  const { x } = a;
  b.connected = true;
  press(b);
  step(new Map([[a.id, right], [b.id, right]]), 250);
  assert.ok(a.x > x);
  state.players.delete('1');
  state.players.delete('2');
  assert.equal(step().reason, 'too-few-players');
});

test('a sideways cabinet breaks after three doorframe bumps and can be replaced', () => {
  const { state, players, press, step, round } = setup();
  const piece = state.moving.pieces[0];
  piece.kind = 'cabinet';
  piece.angle = Math.PI / 2;
  round.runs[0] = 3;
  grips(piece).forEach((grip, i) => {
    Object.assign(players[i], grip);
    press(players[i]);
  });
  step(new Map(players.map(p => [p.id, right])), 4250);
  assert.equal(piece.bumps, 3);
  assert.ok(piece.x < 330);
  assert.ok(players.every(p => !p.haul));
  step(undefined, 1500);
  assert.equal(state.moving.pieces[0].kind, 'cabinet');
  assert.equal(state.moving.pieces[0].bumps, 0);
  assert.deepEqual(step(undefined, 60000).pointsByPlayer, { 0: 0, 1: 0 });
});

for (const count of [2, 3, 5, 7, 12]) {
  test(count + ' movers can unload the truck using grip, turn and walking inputs', () => {
    const { state, players, press, step } = setup(count);
    const groups = state.moving.pieces.length;
    let result;
    while (!result) {
      const inputs = new Map();
      players.forEach((p, i) => {
        const bay = i % groups, lane = Math.floor(i / groups);
        const piece = state.moving.pieces[bay];
        if (piece.delivered) return;
        if (!p.haul) {
          const grip = grips(piece)[lane];
          const target = p.x > 270 ? { x: 245, y: ROOMS.reduce((a, b) =>
            Math.abs(a - p.y) < Math.abs(b - p.y) ? a : b) } : grip;
          if (Math.hypot(grip.x - p.x, grip.y - p.y) < 9) press(p);
          else inputs.set(p.id, normalizeInput({ x: target.x - p.x, y: target.y - p.y }));
        } else if (holders(state, bay).length === piece.hands && !piece.turnUntil) {
          if (Math.abs(Math.sin(piece.angle)) > .5) press(p, 1);
          else {
            const dy = ROOMS[piece.room] - piece.y;
            inputs.set(p.id, Math.abs(dy) > 3 ? { x: 0, y: Math.sign(dy) } : right);
          }
        }
      });
      result = step(inputs);
    }
    assert.equal(result.reason, 'cleared', JSON.stringify(state.moving.toJSON()));
    assert.ok(state.roundElapsedMs < 45000, String(state.roundElapsedMs));
    assert.deepEqual(Object.values(result.pointsByPlayer), Array(count).fill(3));
    assert.equal(step(), result);
  });
}
