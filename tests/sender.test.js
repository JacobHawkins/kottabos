import test from 'node:test';
import assert from 'node:assert/strict';
import { PartyState, PlayerState } from '../server/state.js';
import { createRound, updateRound, act } from '../server/minigames/sender.js';
import { action, REVIVE_MS, SHIELD_MS } from '../shared/sender.js';

function setup(count = 2) {
  const state = new PartyState({ gameId: 'sender', phase: 'playing' });
  const players = Array.from({ length: count }, (_, i) => new PlayerState({ id: String(i) }));
  for (const p of players) state.players.set(p.id, p);
  const round = createRound(state);
  const observer = new PlayerState({ id: 'observer' });
  state.players.set(observer.id, observer);
  const step = (dtMs, inputs) => updateRound(state, round, { dtMs, inputs });
  const shield = p => act(state, p, action(state, p, 0), round);
  return { state, players, round, step, shield, observer };
}

test('the guardian only takes damage on a return from two different shields', () => {
  const { state, players: [a, b], step, round, observer, shield } = setup();
  const [orb] = state.entities;
  step(orb.due - SHIELD_MS - 1);
  assert.equal(action(state, a, 0), null);
  step(5);
  const input = action(state, a, 0);
  for (const p of [b, observer]) {
    act(state, p, input, round);
    assert.equal(p.actionAtMs, -10000);
  }
  act(state, a, { ...input, round: -1 }, round);
  assert.equal(a.actionAtMs, -10000);
  shield(a);
  assert.equal(action(state, a, 0), null);
  step(orb.due - state.roundElapsedMs);
  assert.equal(state.team.ready, 1);
  assert.equal(state.team.done, 0);
  assert.equal(orb.owner, b.id);
  step(orb.due - state.roundElapsedMs - 500);
  assert.equal(action(state, a, 0), null);
  act(state, b, input, round);
  assert.equal(b.actionAtMs, -10000);
  shield(b);
  step(540);
  assert.equal(state.gameStage, 'return');
  assert.equal(state.team.done, 0);
  step(900);
  assert.equal(state.team.done, 1);
});

test('a missing recipient gets a fresh flight on recovery and a lone shield cannot win', () => {
  const { state, players: [a, b], step, shield } = setup();
  step(2200);
  shield(a);
  step(1200);
  b.connected = false;
  step(4000);
  assert.equal(state.gameStage, 'hold');
  assert.equal(state.team.ready, 1);
  assert.equal(action(state, a, 0), null);
  b.connected = true;
  step(50);
  assert.equal(state.entities[0].owner, b.id);
  assert.ok(state.entities[0].due - state.roundElapsedMs > SHIELD_MS);
  step(1600);
  shield(b);
  step(1800);
  assert.equal(state.team.done, 1);
  state.players.delete(a.id);
  assert.equal(step(100).reason, 'too-few-players');
});

test('two misses down a defender and a nearby ally can revive them before another pass', () => {
  const { state, players: [a, b], step, shield } = setup();
  step(11_400);
  assert.equal(a.alive, false);
  assert.equal(a.hearts, 0);
  assert.equal(b.hearts, 1);
  const x = a.x;
  step(1300, new Map([[a.id, { x: 1, y: 0 }], [b.id, { x: -1, y: 0 }]]));
  assert.equal(a.x, x);
  assert.ok(a.distance > 0 && a.distance < REVIVE_MS);
  step(REVIVE_MS);
  assert.ok(a.alive);
  assert.equal(a.hearts, 2);
  shield(b);
  assert.equal(state.team.ready, 0);
});

test('idle shields lose as a team and a disconnected teammate keeps their seat through timeout', () => {
  const idle = setup();
  const loss = idle.step(90_000);
  assert.equal(loss.reason, 'fallen');
  assert.deepEqual(loss.pointsByPlayer, { 0: 0, 1: 0 });
  const missing = setup();
  missing.players[1].connected = false;
  missing.step(2000);
  missing.shield(missing.players[0]);
  const timeout = missing.step(90_000);
  assert.equal(timeout.reason, 'time-limit');
  assert.deepEqual(timeout.winnerIds, []);
});

// Steer away from the warning strip on sight, wait half a second after
// the shield lights up, then press once with the designated player.
function duel(game) {
  const { state, players, shield, step } = game;
  const charged = [];
  while (!game.round.outcome) {
    const [orb, slam] = state.entities;
    const inputs = new Map();
    for (const player of players) {
      if (orb.due - state.roundElapsedMs < SHIELD_MS - 500) shield(player);
      if (slam && Math.abs(player.x - slam.x) < slam.power + 15) {
        inputs.set(player.id, { x: slam.x < 288 ? 1 : -1, y: 0 });
      }
    }
    if (state.gameStage === 'return') charged[state.team.done] = players.filter(p => p.charge).length;
    step(150, inputs);
  }
  return charged;
}

for (const n of [2, 3, 7, 12]) {
  test('a party of ' + n + ' can dodge and clear all three phases using normal inputs', () => {
    const game = setup(n);
    const charged = duel(game);
    assert.equal(game.round.outcome.reason, 'cleared');
    assert.equal(charged.length, 8);
    assert.equal(charged[0], 2);
    assert.equal(charged.at(-1), Math.min(6, n));
    for (const p of game.players) {
      assert.equal(p.hearts, 2);
      assert.ok(p.actionAtMs >= 0);
    }
    assert.deepEqual(Object.values(game.round.outcome.pointsByPlayer), Array(n).fill(3));
    assert.equal(game.step(5000), game.round.outcome);
  });
}

test('shockwaves damage stationed defenders, including a reserved seat', () => {
  const { step, players, state, shield } = setup(3);
  while (state.entities.length < 2 && state.roundElapsedMs < 20_000) {
    players.forEach(shield);
    step(100);
  }
  const [, slam] = state.entities;
  const target = players.find(p => p.x === slam.x);
  target.connected = false;
  step(2600);
  assert.equal(target.hearts, 1);
});

test('a teammate can catch for a missing recipient and still earn points for everyone', () => {
  const game = setup(3);
  game.players[0].connected = false;
  duel(game);
  assert.deepEqual(game.round.outcome.pointsByPlayer, { 0: 3, 1: 3, 2: 3 });
});

test('the final impact counts at the buzzer, even without time for the crumble animation', () => {
  const { state, step } = setup();
  state.gameStage = 'return';
  state.team.done = state.team.goal - 1;
  state.roundElapsedMs = state.gameEndsMs - 30;
  state.entities[0].due = state.gameEndsMs;
  assert.equal(step(30).reason, 'cleared');
});
