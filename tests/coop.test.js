import test from 'node:test';
import assert from 'node:assert/strict';
import { PartyState, PlayerState } from '../server/state.js';
import { games } from '../server/minigames/index.js';
import { BAKE_MS, DOUGH, BUN, STATIONS, HOLD_MS, CIRCUITS, CRYSTAL, WAVES, WAVE_MS } from '../shared/coop.js';
import { STEP_MS } from '../shared/constants.js';

function setup(gameId, count = 2) {
  const state = new PartyState({ gameId, phase: 'playing' });
  const players = Array.from({ length: count }, (_, i) => new PlayerState({ id: String(i) }));
  for (const player of players) state.players.set(player.id, player);
  const game = games[gameId], round = game.createRound(state);
  const observer = new PlayerState({ id: 'observer' });
  state.players.set(observer.id, observer);
  const step = (dtMs = STEP_MS, inputs) => game.updateRound(state, round, { dtMs, inputs });
  return { state, players, observer, step };
}

function place(player, { x, y }) {
  Object.assign(player, { x, y });
}

for (const game of ['switches', 'bakery', 'meteors']) {
  test(game + ' cancels when one participant leaves, even with a spectator', () => {
    const { state, players, step } = setup(game);
    state.players.delete(players[0].id);
    const outcome = step();
    assert.equal(outcome.reason, 'too-few-players');
    assert.deepEqual(outcome.pointsByPlayer, { 1: 0 });
    assert.equal(step(), outcome);
  });

  test(game + ' times out or runs out of lives with idle players and excludes spectators', () => {
    const { state, players, step } = setup(game);
    for (const player of players) place(player, CRYSTAL);
    players[0].connected = false;
    const outcome = step(state.gameEndsMs);
    assert.deepEqual(outcome.pointsByPlayer, { 0: 0, 1: 0 });
    assert.equal(outcome.reason, game === 'meteors' ? 'shattered' : 'time-limit');
    assert.deepEqual(outcome.winnerIds, []);
  });
}

test('a circuit requires distinct simultaneous coverage for the full hold', () => {
  const { state, players: [a, b], observer, step } = setup('switches');
  const [first, second] = state.entities;
  place(a, first);
  place(b, first);
  place(observer, second);
  step(HOLD_MS);
  assert.equal(state.team.heldMs, 0);
  place(b, second);
  step(HOLD_MS - 1);
  assert.equal(state.team.done, 0);
  b.connected = false;
  step(1);
  assert.equal(state.team.heldMs, 0);
  b.connected = true;
  step(HOLD_MS);
  assert.equal(state.team.done, 1);
  for (const pad of state.entities) {
    assert.ok([first, second].every(old => old.x !== pad.x || old.y !== pad.y));
  }
});

test('a hot bun is available once, to either server, after the entire bake time', () => {
  const { state, players: [baker, runner], observer, step } = setup('bakery');
  const [pantry, oven, rack, counter] = STATIONS;
  place(baker, pantry);
  place(observer, pantry);
  step();
  assert.equal(baker.haul, DOUGH);
  assert.equal(observer.haul, 0);
  place(baker, counter);
  step();
  assert.equal(state.team.done, 0);
  place(baker, oven);
  place(runner, rack);
  step();
  assert.equal(baker.haul, 0);
  step(BAKE_MS - 1);
  assert.equal(runner.haul, 0);
  step(1);
  assert.equal(runner.haul, BUN);
  place(baker, rack);
  place(runner, counter);
  runner.connected = false;
  step();
  assert.equal(baker.haul, 0);
  assert.equal(state.team.done, 0);
  runner.connected = true;
  step(1000);
  assert.equal(state.team.done, 1);
  assert.equal(runner.haul, 0);
});

test('a spectator and an inactive shield cannot save the crystal', () => {
  const { state, players: [a, b], observer, step } = setup('meteors');
  place(a, CRYSTAL);
  place(b, state.entities[0]);
  place(observer, state.entities[0]);
  b.connected = false;
  step(3101);
  assert.equal(state.team.lives, 2);
  assert.equal(state.team.done, 1);
  step(200);
  place(a, state.entities[0]);
  step();
  assert.equal(state.team.lives, 2);
  assert.equal(state.team.done, 2);
});

test('twelve players can win each game, with exactly three points per seat', () => {
  for (const game of ['switches', 'bakery', 'meteors']) {
    const { state, players, step } = setup(game, 12);
    let result;
    if (game === 'switches') {
      for (let i = 0; i < CIRCUITS; i++) {
        assert.equal(state.entities.length, 8);
        state.entities.forEach((pad, j) => place(players[j], pad));
        result = step(HOLD_MS);
      }
    } else if (game === 'bakery') {
      assert.equal(state.team.goal, 60);
      for (let i = 0; i < 5; i++) {
        for (const station of STATIONS) {
          players.forEach(p => place(p, station));
          result = step(station.kind === 'rack' ? BAKE_MS + 1 : STEP_MS);
        }
      }
    } else {
      let lastTravel = Infinity;
      for (let i = 0; i < WAVES; i++) {
        const travel = state.entities[0].due - i * WAVE_MS;
        assert.ok(travel < lastTravel);
        lastTravel = travel;
        assert.equal(state.entities.length, 6 + Number(i % 3 === 2));
        state.entities.forEach((meteor, j) => place(players[j], meteor));
        result = step();
        if (!result) {
          // Clear the perimeter so no shield intercepts the next launch before we count it.
          players.forEach(p => place(p, CRYSTAL));
          step((i + 1) * WAVE_MS + 1 - state.roundElapsedMs);
        }
      }
      assert.equal(state.team.lives, 8);
    }
    assert.equal(result.reason, 'cleared');
    assert.deepEqual(result.winnerIds, players.map(p => p.id));
    assert.deepEqual(Object.values(result.pointsByPlayer), Array(12).fill(3));
    assert.equal(step(), result);
  }
});
