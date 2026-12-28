import test from 'node:test';
import assert from 'node:assert/strict';
import { PartyState, PlayerState } from '../server/state.js';
import { act, createRound, updateRound } from '../server/minigames/pantry.js';
import { action, atExit, BELLS, CAGE, DISTRACT, HOARDS, move, trapped, WINDUP } from '../shared/pantry.js';
import { STEP_MS } from '../shared/constants.js';
import { normalizeInput } from '../shared/movement.js';

function setup(count = 2) {
  const state = new PartyState({ gameId: 'pantry', phase: 'playing' });
  const players = Array.from({ length: count }, (_, i) => new PlayerState({ id: String(i) }));
  for (const p of players) state.players.set(p.id, p);
  const round = createRound(state);
  const observer = new PlayerState({ id: 'guest' });
  state.players.set(observer.id, observer);
  const press = p => act(state, p, action(state, p, 0), round);
  const step = (dtMs = STEP_MS, inputs) => updateRound(state, round, { dtMs, inputs });
  return { state, players, observer, round, step, press };
}

test('only a different thief can loot, a different ringer must take over, and an old bell cannot replay', () => {
  const { state, players: [a, b], round, observer, press, step } = setup();
  assert.equal(action(state, b, 0), null);
  const bell = action(state, a, 0);
  act(state, observer, bell, round);
  act(state, a, { ...bell, round: 3 }, round);
  act(state, a, { ...bell, bell: 1 }, round);
  assert.equal(state.pantry.side, -1);
  press(a);
  Object.assign(a, HOARDS[1]);
  step(400);
  press(a);
  assert.equal(a.haul, 0);
  press(b);
  assert.equal(b.haul, 1);
  const walk = { x: 0, y: 1 };
  assert.ok(move(state, a, walk, .1).y > move(state, b, walk, .1).y);
  Object.assign(b, { x: 288, y: 340 });
  step(500);
  assert.equal(state.team.done, 1);
  Object.assign(b, HOARDS[1]);
  press(b);
  assert.equal(b.haul, 0);
  step(DISTRACT);
  Object.assign(a, BELLS[0]);
  Object.assign(b, BELLS[1]);
  assert.equal(action(state, a, 0), null);
  press(b);
  assert.equal(state.pantry.side, 1);
  Object.assign(b, HOARDS[0]);
  Object.assign(a, HOARDS[1]);
  step(DISTRACT);
  act(state, a, bell, round);
  assert.equal(state.pantry.side, 1);
  assert.deepEqual(step(58000).pointsByPlayer, { 0: 0, 1: 0 });
});

test('flames catch a disconnected ringer and a teammate can rescue after recovery', () => {
  const { state, players: [a, b], press, step } = setup();
  press(a);
  a.connected = false;
  step(WINDUP + 100);
  assert.equal(trapped(state, a), true);
  a.connected = true;
  assert.equal(action(state, a, 0), null);
  Object.assign(b, CAGE);
  press(b);
  assert.equal(trapped(state, a), false);
  state.players.delete('1');
  assert.equal(step().reason, 'too-few-players');
});

test('being caught together ends the raid, even with a late spectator', () => {
  const { players: [a, b], press, step } = setup();
  press(a);
  Object.assign(b, BELLS[0]);
  assert.equal(step(WINDUP + 100).reason, 'captured');
});

test('brief interruptions preserve the quota and a missing thief frees up five shares', () => {
  const { players, state, step } = setup(4);
  players[2].connected = false;
  step(3500);
  players[2].connected = true;
  step(3000);
  assert.equal(state.team.goal, 16);
  players[3].connected = false;
  step(6000);
  assert.equal(state.team.goal, 11);
  players[3].connected = true;
  step();
  assert.equal(state.team.goal, 11);
});

test('a broken crown pair keeps separate shares and nobody can abandon a connected thief', () => {
  const { state, players: [a, b, c], press, step } = setup(3);
  press(a);
  press(b);
  press(c);
  assert.equal(b.haul, 2);
  c.connected = false;
  Object.assign(a, HOARDS[0]);
  step();
  assert.equal(b.haul, 1);
  assert.equal(c.haul, 1);
  state.team.done = state.team.goal - 1;
  Object.assign(b, { x: 288, y: 340 });
  assert.equal(step(), null);
  Object.assign(a, { x: b.x, y: b.y });
  const result = step();
  assert.equal(result.reason, 'cleared');
  assert.deepEqual(result.pointsByPlayer, { 0: 3, 1: 3, 2: 3 });
});

for (const count of [2, 3, 5, 12]) {
  test(count + ' players can swap jobs, dodge and escape using only movement and contextual actions', () => {
    const { state, players, press, step } = setup(count);
    let result;
    const walk = targets => {
      for (let tick = 0; tick < 200 && !result; tick++) {
        const inputs = new Map();
        targets.forEach((target, i) => {
          if (!target) return;
          const p = players[i], x = target.x - p.x, y = target.y - p.y;
          if (Math.hypot(x, y) > 7) inputs.set(p.id, normalizeInput({ x, y }));
        });
        if (!inputs.size) return;
        result = step(STEP_MS, inputs);
      }
    };
    for (let run = 0; run < 8 && !result; run++) {
      const side = run % 2;
      const thief = i => i !== side;
      const exit = { x: side ? 192 : 384, y: 352 };
      walk(players.map((_, i) => thief(i) ? HOARDS[1 - side] : BELLS[side]));
      if (result) break;
      const wait = state.pantry.ringAt + DISTRACT - state.roundElapsedMs;
      if (wait > 0) step(wait + 10);
      press(players[side]);
      step(300);
      players.forEach((p, i) => { if (thief(i)) press(p); });
      walk(players.map((_, i) => thief(i) ? exit : HOARDS[side]));
      if (state.team.done === state.team.goal) {
        walk(players.map(p => atExit(p) ? null : { x: side ? 384 : 192, y: 352 }));
      } else {
        // Thieves cross above the dragon for the next raid.
        walk(players.map((_, i) => thief(i) && i > 1 ? HOARDS[1 - side] : null));
      }
    }
    assert.equal(result?.reason, 'cleared', JSON.stringify(state.team.toJSON()));
    assert.ok(state.roundElapsedMs < 47000, String(state.roundElapsedMs));
    assert.deepEqual(Object.values(result.pointsByPlayer), Array(count).fill(3));
    assert.equal(step(), result);
  });
}
