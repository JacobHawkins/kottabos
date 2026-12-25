import test from 'node:test';
import assert from 'node:assert/strict';
import { EntityState, PartyState, PlayerState } from '../server/state.js';
import { PLAYER_COLORS, PLAYER_SPEED } from '../shared/constants.js';
import { PAINT_SPEED } from '../shared/arena.js';
import { PUNCH_COOLDOWN_MS, PUNCH_IMMUNITY_MS, PUNCH_RANGE, STUN_MS, punchAction } from '../shared/field.js';
import { tileIndexInArena } from '../shared/movement.js';
import * as territory from '../server/minigames/tile-takeover.js';
import * as bites from '../server/minigames/bite-hunt.js';

function setup(game, count = 2) {
  const state = new PartyState({ phase: 'playing', gameId: game === territory ? 'territory' : 'bites', round: 3 });
  const players = PLAYER_COLORS.slice(0, count).map((color, i) => new PlayerState({ id: String(i), name: 'Seat ' + i, color }));
  for (const p of players) state.players.set(p.id, p);
  const round = game.createRound(state);
  return { state, players, round, step: (dtMs, inputs) => game.updateRound(state, round, { dtMs, inputs }) };
}

test('a punch hits only the closest unprotected rival in reach, including a reserved seat', () => {
  const { state, players: [a, b, c, d], round, step } = setup(territory, 4);
  Object.assign(b, { x: a.x + PUNCH_RANGE, y: a.y });
  Object.assign(c, { x: a.x + 12, y: a.y, connected: false });
  Object.assign(d, { x: a.x, y: a.y + PUNCH_RANGE + 1 });
  const late = new PlayerState({ id: 'late', x: a.x, y: a.y });
  state.players.set(late.id, late);
  territory.act(state, a, { ...punchAction(state, a), target: d.id, duration: 99999 }, round);
  assert.deepEqual([a, b, c, d, late].map(p => p.stunnedUntilMs), [0, 0, STUN_MS, 0, 0]);
  c.connected = true;
  assert.equal(punchAction(state, c), null);
  step(STUN_MS);
  assert.ok(punchAction(state, c));
  assert.equal(c.immuneUntilMs, STUN_MS + PUNCH_IMMUNITY_MS);
  // A second attacker can't chain a stun during recovery.
  Object.assign(d, { x: c.x, y: c.y });
  a.y += PUNCH_RANGE;
  territory.act(state, d, punchAction(state, d), round);
  assert.equal(c.stunnedUntilMs, STUN_MS);
  assert.equal(b.hitAtMs, STUN_MS);
  d.x -= 10;
  step(PUNCH_IMMUNITY_MS);
  territory.act(state, b, punchAction(state, b), round);
  assert.equal(c.hitAtMs, STUN_MS + PUNCH_IMMUNITY_MS);
});

test('a stunned player cannot move, punch, paint or collect until recovery in either game', () => {
  for (const game of [territory, bites]) {
    const { state, players: [a, b], round, step } = setup(game);
    const x = a.x + PUNCH_RANGE;
    Object.assign(b, { x, y: a.y });
    if (game === bites) {
      state.entities.clear();
      state.entities.push(new EntityState({ id: 'test', kind: 'crumb', x, y: b.y }));
    }
    const move = new Map([[b.id, { x: 1 }]]);
    const reply = punchAction(state, b);
    game.act(state, a, punchAction(state, a), round);
    step(STUN_MS - 1, move);
    game.act(state, b, reply, round);
    assert.deepEqual([b.x, b.fieldScore, a.stunnedUntilMs], [x, 0, 0]);
    step(1, move);
    assert.equal(b.x, x);
    assert.equal(b.fieldScore, 1);
    game.act(state, b, punchAction(state, b), round);
    assert.equal(a.hitAtMs, STUN_MS);
    step(100, move);
    assert.ok(b.x > x);
    game.createRound(state);
    for (const p of [a, b]) {
      assert.ok(punchAction(state, p));
      assert.deepEqual([p.stunnedUntilMs, p.immuneUntilMs, p.hitAtMs], [0, 0, -10000]);
    }
  }
});

test('punches enforce role, phase, round and cooldown even after a miss or reconnect', () => {
  const { state, players: [a, b], round, step } = setup(bites);
  const first = punchAction(state, a);
  const send = (p, input = first) => bites.act(state, p, input, round);
  const late = new PlayerState({ id: 'late', x: b.x, y: b.y });
  state.players.set(late.id, late);
  send(late);
  send({ ...a, x: b.x, y: b.y });
  send(a, { ...first, round: 2 });
  send(a, { ...first, action: 'rock' });
  state.phase = 'countdown';
  send(a);
  state.phase = 'playing';
  a.connected = false;
  send(a);
  a.connected = true;
  assert.deepEqual(punchAction(state, a), first);
  assert.equal(b.stunnedUntilMs, 0);
  Object.assign(b, { x: a.x + PUNCH_RANGE + 1, y: a.y });
  send(a);
  assert.equal(b.stunnedUntilMs, 0);
  b.x--;
  a.connected = false;
  step(PUNCH_COOLDOWN_MS - 1);
  a.connected = true;
  assert.equal(punchAction(state, a), null);
  send(a, { ...first, previous: 0 });
  step(1);
  send(a);
  assert.equal(b.stunnedUntilMs, 0);
  send(a, punchAction(state, a));
  assert.equal(b.hitAtMs, PUNCH_COOLDOWN_MS);
  step(state.gameEndsMs);
  assert.equal(punchAction(state, a), null);
  send(a, { ...first, previous: PUNCH_COOLDOWN_MS });
  assert.equal(b.hitAtMs, PUNCH_COOLDOWN_MS);
});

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
