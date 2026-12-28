import test from 'node:test';
import assert from 'node:assert/strict';
import { PartyState, PlayerState } from '../server/state.js';
import { act, createRound, updateRound } from '../server/minigames/flock.js';
import { PENS, NAPPING, WINDUP, WHISTLE_RANGE, action } from '../shared/flock.js';
import { within } from '../shared/coop.js';
import { normalizeInput } from '../shared/movement.js';

function setup(count = 2) {
  const state = new PartyState({ gameId: 'flock', phase: 'playing' });
  const players = Array.from({ length: count }, (_, i) => new PlayerState({ id: String(i) }));
  for (const p of players) state.players.set(p.id, p);
  const round = createRound(state);
  const observer = new PlayerState({ id: 'observer' });
  state.players.set(observer.id, observer);
  const step = (dtMs, inputs) => updateRound(state, round, { dtMs, inputs });
  const whistle = p => act(state, p, action(state, p, 0), round);
  return { state, players, round, step, whistle, observer };
}

test('one shepherd cannot open the pen alone, even with a spectator and a reserved gatekeeper', () => {
  const { state, players: [a, b], observer, whistle, step } = setup();
  Object.assign(b, PENS.left.key);
  Object.assign(observer, PENS.left.key);
  b.connected = false;
  a.x = 50;
  a.y = 210;
  const [sheep] = state.entities;
  sheep.x = 96;
  sheep.y = 204;
  whistle(a);
  step(300);
  assert.equal(state.team.done, 0);
  assert.equal(state.team.ready, 0);
  b.connected = true;
  step(100);
  assert.equal(state.team.done, 1);
  assert.equal(state.team.ready, 1);
  state.players.delete(a.id);
  assert.equal(step(100).reason, 'too-few-players');
});

test('whistles wake sleepers, cap at two and release followers on a disconnect', () => {
  const { state, players: [a, b], round, step, observer } = setup(4);
  const [first] = state.entities;
  Object.assign(first, { kind: 'sleepy', power: NAPPING });
  a.x = b.x = first.x;
  a.y = b.y = first.y;
  const input = action(state, a, 0);
  for (const [player, attempt] of [[observer, input], [a, { ...input, round: -1 }], [a, { ...input, action: 'home' }]]) {
    act(state, player, attempt, round);
    assert.equal(first.owner, '');
  }
  act(state, a, input, round);
  assert.notEqual(first.power, NAPPING);
  assert.equal(state.entities.filter(s => s.owner === a.id).length, 2);
  const deadline = first.due;
  act(state, b, input, round);
  assert.equal(first.owner, a.id);
  step(900);
  act(state, a, input, round);
  assert.equal(first.due, deadline);
  a.connected = false;
  step(50);
  assert.equal(first.owner, '');
  assert.deepEqual(step(60_000).pointsByPlayer, { 0: 0, 1: 0, 2: 0, 3: 0 });
});

test('a charging ram knocks a shepherd aside unless calmed during its windup', () => {
  for (const calm of [false, true]) {
    const { state, players: [p], step, whistle } = setup();
    const [ram] = state.entities;
    ram.kind = 'ram';
    step(1000);
    p.x = ram.x - 68;
    p.y = ram.y;
    step(80);
    assert.equal(ram.power, WINDUP);
    if (calm) whistle(p);
    step(1000);
    assert.equal(p.stunnedUntilMs > state.roundElapsedMs, !calm);
  }
});

// A keeper heads for the key. The others pick a nearby stray and lead it
// through the doorway. They use public positions and ordinary bounded inputs.
function herd(game, drop = false) {
  const { state, players, step, whistle } = game;
  while (!game.round.outcome) {
    if (drop && state.roundElapsedMs > 2400) players[0].connected = false;
    const pen = PENS[state.gameStage], inputs = new Map();
    const [keeper, ...leaders] = players.filter(p => p.connected);
    const loose = state.entities.filter(s => !s.owner);
    function aim(p, target) {
      inputs.set(p.id, normalizeInput({ x: (target.x - p.x) / 100, y: (target.y - p.y) / 100 }));
    }
    aim(keeper, pen.key);
    for (const person of leaders) {
      const following = state.entities.filter(s => s.owner === person.id);
      if (following.length) {
        aim(person, { x: pen.x === 72 ? 24 : 552, y: pen.y });
        if (following.some(s => s.due - state.roundElapsedMs < 1500)) whistle(person);
        continue;
      }
      const distance = s => Math.hypot(s.x - person.x, s.y - person.y);
      const target = loose.sort((a, b) => distance(a) - distance(b)).shift();
      if (!target) continue;
      if (within(person, target, WHISTLE_RANGE - 16)) whistle(person);
      else aim(person, target);
    }
    step(150, inputs);
  }
  return game.round.outcome;
}

for (const count of [2, 3, 7, 12]) {
  test('a team of ' + count + ' can herd every flock with movement and whistles', () => {
    const game = setup(count);
    const outcome = herd(game);
    assert.equal(outcome.reason, 'cleared', outcome.resultText);
    assert.equal(game.state.team.done, 5 * count);
    assert.deepEqual(Object.values(outcome.pointsByPlayer), Array(count).fill(3));
    assert.equal(game.step(5000), outcome);
  });
}

test('a new keeper can take over and finish while a teammate holds a reservation', () => {
  const game = setup(3);
  const outcome = herd(game, true);
  assert.equal(outcome.reason, 'cleared', outcome.resultText);
  assert.deepEqual(outcome.pointsByPlayer, { 0: 3, 1: 3, 2: 3 });
});
