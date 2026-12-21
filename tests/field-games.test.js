import test from 'node:test';
import assert from 'node:assert/strict';
import { EntityState, PartyState, PlayerState } from '../server/state.js';
import { PLAYER_COLORS, PLAYER_SPEED } from '../shared/constants.js';
import { PAINT_SPEED } from '../shared/arena.js';
import { tileIndexInArena } from '../shared/movement.js';
import * as territory from '../server/minigames/tile-takeover.js';
import * as bites from '../server/minigames/bite-hunt.js';

function setup(game, count = 2) {
  const state = new PartyState();
  const players = PLAYER_COLORS.slice(0, count).map((color, i) => new PlayerState({ id: String(i), name: 'Seat ' + i, color }));
  for (const p of players) state.players.set(p.id, p);
  const round = game.createRound(state);
  return { state, players, round, step: (dtMs, inputs) => game.updateRound(state, round, { dtMs, inputs }) };
}

test('only Tile Takeover uses the faster movement, with a single 16 by 10 court', () => {
  assert.ok(PAINT_SPEED > PLAYER_SPEED);
  for (const game of [territory, bites]) {
    const { players: [p], step, state } = setup(game);
    if (game === territory) assert.deepEqual([state.columns, state.rows], [16, 10]);
    const x = p.x;
    step(100, new Map([[p.id, { x: 1, y: 0 }]]));
    assert.equal(p.x - x, (game === territory ? PAINT_SPEED : PLAYER_SPEED) / 10);
  }
});

test('paint dries, transfers one tile and one point, and stays put when two players contest it', () => {
  const { state, players: [a, b], round, step } = setup(territory);
  const tile = tileIndexInArena(a, round.arena);
  const start = { x: a.x, y: a.y };
  step(33);
  assert.equal(state.tiles.length, 160);
  assert.equal(state.tiles[tile], 1);
  assert.equal(state.tileGoneAtMs[tile], state.roundElapsedMs + territory.TILE_LOCK_MS);
  assert.deepEqual([a.fieldScore, b.fieldScore], [1, 1]);
  Object.assign(b, start);
  a.x += state.cellSize;
  step(100);
  assert.equal(state.tiles[tile], 1);
  step(territory.TILE_LOCK_MS);
  assert.equal(state.tiles[tile], 2);
  assert.deepEqual([a.fieldScore, b.fieldScore], [1, 2]);
  Object.assign(a, start);
  step(territory.TILE_LOCK_MS);
  assert.equal(state.tiles[tile], 2);
  b.connected = false;
  step(1);
  assert.equal(state.tiles[tile], 1);
  assert.deepEqual([a.fieldScore, b.fieldScore], [2, 1]);
  state.players.delete(b.id);
  step(1);
  assert.ok(!state.tiles.includes(2));
  const outcome = step(state.gameEndsMs);
  assert.deepEqual(outcome.winnerIds, [a.id]);
  assert.equal(outcome.metricsByPlayer[a.id].label, '2 tiles');
});

test('neutral contested tiles stay neutral, late seats cannot paint and tied owners share first', () => {
  const { state, players, step } = setup(territory, 12);
  const late = new PlayerState({ id: 'late', x: 120, y: 120 });
  state.players.set(late.id, late);
  step(33);
  assert.equal(new Set(players.map(p => p.x + ',' + p.y)).size, 12);
  assert.ok(players.every(p => p.fieldScore === 1));
  Object.assign(players[0], { x: 300, y: 300 });
  Object.assign(players[1], { x: 300, y: 300 });
  step(33);
  assert.equal(state.tiles[4 + 4 * state.columns], 0);
  const result = step(state.gameEndsMs);
  assert.deepEqual(result.winnerIds, players.map(p => p.id));
  assert.ok(Object.values(result.pointsByPlayer).every(n => n === 1));
  assert.equal(late.fieldScore, 0);
});

test('bites move, count once, respawn, and use the rare bite value in standings', () => {
  const { state, round, players: [a, b], step } = setup(bites);
  const count = state.entities.length;
  const fly = state.entities.find(bite => bite.kind === 'firefly');
  const berry = state.entities.find(bite => bite.kind === 'berry');
  // Keep each pickup isolated from the other randomly spawned items.
  state.entities.forEach(e => { if (e !== fly && e !== berry) Object.assign(e, { x: 300, y: 200 }); });
  Object.assign(fly, { x: 120, y: 120 });
  Object.assign(berry, { x: 220, y: 120 });
  step(33);
  assert.ok(fly.x !== 120 || fly.y !== 120);
  Object.assign(a, { x: fly.x, y: fly.y });
  Object.assign(b, { x: berry.x, y: berry.y });
  step(0);
  assert.deepEqual([a.fieldScore, b.fieldScore], [7, 3]);
  assert.equal(state.entities.length, count - 2);
  step(20);
  assert.equal(a.fieldScore, 7);
  assert.ok(!round.flights.has(fly.id));
  // Reserved seats keep their score while the field continues to replenish.
  a.connected = b.connected = false;
  step(900);
  assert.equal(state.entities.length, count);
  const outcome = step(state.gameEndsMs);
  assert.equal(outcome.metricsByPlayer[a.id].label, '7 bite points');
  assert.deepEqual(outcome.winnerIds, [a.id]);
  assert.equal(outcome, step(1000));
});

test('equidistant collectors share a pickup, a spectator and a reserved seat cannot collect', () => {
  const { state, players: [a, b, c], step } = setup(bites, 3);
  state.entities.clear();
  const late = new PlayerState({ id: 'late', x: 100, y: 100 });
  state.players.set(late.id, late);
  Object.assign(a, { x: 101, y: 100 });
  Object.assign(b, { x: 99, y: 100 });
  Object.assign(c, { x: 100, y: 100, connected: false });
  state.entities.push(new EntityState({ id: 'test', kind: 'crumb', x: 100, y: 100 }));
  step(0);
  assert.deepEqual([a, b, c, late].map(p => p.fieldScore), [1, 1, 0, 0]);
});
