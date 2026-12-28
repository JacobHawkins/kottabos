import test from 'node:test';
import assert from 'node:assert/strict';
import { games } from '../server/minigames/index.js';
import { PartyState, PlayerState } from '../server/state.js';
import { STEP_MS, TILE_SAFE, TILE_WARNING, TILE_GONE, TILE_WARNING_MS } from '../shared/constants.js';
import { tileIndexAt } from '../shared/movement.js';
import { PUNCH_RANGE, STUN_MS, punchAction } from '../shared/field.js';
import { BRINK, BRINK_SPEED, ROCK_COOLDOWN_MS, ROCK_FLIGHT_MS, ROCK_IMPACT_MS,
  brinkBounds } from '../shared/brink.js';

function setup(gameId = 'brink', count = 4) {
  const state = new PartyState({ gameId, phase: 'playing', round: 5 });
  const players = Array.from({ length: count }, (_, index) => {
    const p = new PlayerState({ id: String(index), name: 'Player ' + index });
    state.players.set(p.id, p);
    return p;
  });
  const game = games[gameId];
  let round = game.createRound(state);
  function nextRound() {
    state.round++;
    round = game.createRound(state);
  }
  const step = (dtMs = STEP_MS, inputs = new Map()) => game.updateRound(state, round, { dtMs, inputs });
  const throwAt = (p, overrides) => game.act(state, p, {
    round: state.round, action: 'rock', ready: p.rockReadyMs, x: 224, y: 224, ...overrides,
  }, round);
  return { state, players, get round() { return round; }, step, throwAt, nextRound };
}

test('Brink warns before each contraction and resolves simultaneous exits without dropping tiles', () => {
  let inset = 0;
  for (let cycle = 0; cycle < 6; cycle++) {
    const at = cycle * 8000;
    assert.equal(brinkBounds(at).remainingMs, 7000);
    assert.equal(brinkBounds(at + 4999).warning, false);
    const warning = brinkBounds(at + 5000);
    assert.equal(warning.warning, true);
    assert.equal(warning.inset, inset);
    const halfway = brinkBounds(at + 7500);
    assert.equal(halfway.closing, true);
    assert.equal(halfway.inset, (warning.nextInset + inset) / 2);
    inset = warning.nextInset;
    assert.equal(brinkBounds(at + 8000).inset, inset);
  }
  assert.equal(inset, BRINK.width / 2);
  for (let count = 2; count <= 12; count++) {
    const { step, players, state } = setup('brink', count);
    assert.equal(new Set(players.map(p => [p.x, p.y].join())).size, count);
    players[0].connected = false;
    assert.equal(step(23000), null);
    const outcome = step(500);
    assert.deepEqual(outcome.winnerIds, players.map(p => p.id));
    assert.ok(Object.values(outcome.pointsByPlayer).every(points => points === 1));
    assert.equal(step(), outcome);
    assert.equal(state.tiles.length, 81);
    assert.ok(state.tiles.every(tile => tile === TILE_SAFE));
  }
});

test('Brink builds momentum, brakes smoothly, and lets a running collision push a dropped player off', () => {
  const { step, players: [a, b] } = setup('brink', 2);
  const right = new Map([[a.id, { x: 1 }]]);
  step(STEP_MS, right);
  assert.ok(a.vx > 0 && a.vx < BRINK_SPEED);
  for (let i = 0; i < 12; i++) step(STEP_MS, right);
  assert.equal(a.vx, BRINK_SPEED);
  const x = a.x;
  step();
  assert.ok(a.x > x && a.vx < BRINK_SPEED);
  Object.assign(a, { x: 515, vx: BRINK_SPEED });
  Object.assign(b, { x: 553, connected: false });
  step(STEP_MS, right);
  assert.ok(a.hitAtMs > 0 && a.hitAtMs === b.hitAtMs && b.vx > a.vx);
  let outcome;
  for (let i = 0; i < 10 && !outcome; i++) outcome = step();
  assert.deepEqual(outcome.pointsByPlayer, { [a.id]: 2, [b.id]: 1 });
  assert.equal(b.alive, false);
});

test('Brink rejects targets outside the surviving square and a final tie excludes earlier falls', () => {
  const { step, players: [a, b, c], throwAt, state } = setup('brink', 3);
  a.x = 8;
  assert.equal(step(8000), null);
  throwAt(a, { x: 8 });
  assert.equal(state.rocks.length, 0);
  b.x = c.x = 48;
  assert.deepEqual(step().pointsByPlayer, { [a.id]: 1, [b.id]: 2, [c.id]: 2 });
});

for (const gameId of ['platform', 'brink']) {
  test(gameId + ' validates the throwing seat, coordinates, phase, round and cooldown', () => {
    const { state, players: [a, b], step, throwAt, round } = setup(gameId);
    throwAt(a);
    a.alive = false;
    const late = new PlayerState({ id: 'new' });
    state.players.set(late.id, late);
    throwAt(late);
    a.connected = false;
    throwAt(a);
    a.connected = true;
    for (const phase of ['results', 'gameVote', 'final', 'lobby', 'waiting', 'intro', 'countdown']) {
      state.phase = phase;
      throwAt(a);
    }
    state.phase = 'playing';
    for (const bad of [{ round: state.round - 1 }, { action: 'jump' }, { ready: -1 }, { x: -1 }, { x: '2' },
      { x: NaN }, { y: Infinity }, { x: round.arena.width }, { y: round.arena.height }]) throwAt(a, bad);
    assert.equal(state.rocks.length, 0);
    assert.equal(a.rockReadyMs, 0);
    step();
    for (let i = 0; i < 50; i++) throwAt(a, { x: b.x, y: b.y });
    assert.equal(state.rocks.length, 1);
    const rock = state.rocks[0];
    assert.ok(rock.originX < 0 || rock.originY < 0 || rock.originX >= round.arena.width || rock.originY >= round.arena.height);
    assert.equal(rock.owner, a.id);
    assert.equal(rock.due, state.roundElapsedMs + ROCK_FLIGHT_MS);
    assert.equal(a.rockReadyMs, Math.ceil(state.roundElapsedMs + ROCK_COOLDOWN_MS));
  });

  test(gameId + ' impacts once along the incoming direction and protects against a second hit', () => {
    const { state, players: [a, b, c], step, throwAt } = setup(gameId);
    a.alive = b.alive = false;
    const start = { x: c.x, y: c.y };
    throwAt(a, start);
    const rock = state.rocks[0];
    a.connected = c.connected = false;
    step(50);
    throwAt(b, start);
    step(ROCK_FLIGHT_MS - 51);
    assert.equal(c.vx, 0);
    assert.equal(c.vy, 0);
    step(1);
    const dx = rock.x - rock.originX, dy = rock.y - rock.originY;
    assert.ok(c.vx * dx + c.vy * dy > 0);
    assert.ok(Math.abs(c.vx * dy - c.vy * dx) < 1e-6);
    assert.equal(c.hitAtMs, ROCK_FLIGHT_MS);
    step(50);
    assert.ok((c.x - start.x) * dx + (c.y - start.y) * dy > 0);
    assert.equal(c.hitAtMs, ROCK_FLIGHT_MS);
    step(ROCK_IMPACT_MS);
    assert.equal(state.rocks.length, 0);
  });
}

test('a stale throw cannot be replayed after a cooldown or a round transition', () => {
  const { state, players: [a], step, throwAt, nextRound } = setup();
  a.x = -1;
  step();
  const original = { ready: a.rockReadyMs, round: state.round };
  throwAt(a, { ready: 0 });
  assert.equal(state.rocks.length, 0, 'reject a pre-elimination request');
  throwAt(a, original);
  assert.equal(state.rocks.length, 1);
  step(ROCK_COOLDOWN_MS + 10);
  assert.equal(state.rocks.length, 0);
  throwAt(a, original);
  assert.equal(state.rocks.length, 0, 'the prior deadline cannot authorize a later shot');
  throwAt(a);
  assert.equal(state.rocks.length, 1);
  nextRound();
  a.x = -1;
  step();
  assert.equal(a.rockReadyMs, original.ready);
  throwAt(a, original);
  assert.equal(state.rocks.length, 0, 'round number distinguishes identical fall times');
});

test('a platform throw cannot restart or postpone an occupied floor deadline', () => {
  const { state, players: [a, b], step, throwAt } = setup('platform');
  a.alive = false;
  step();
  const tile = tileIndexAt(b);
  assert.equal(state.tiles[tile], TILE_WARNING);
  throwAt(a, { x: b.x, y: b.y });
  for (let i = 0; i < 54; i++) step();
  assert.equal(state.tileGoneAtMs[tile], TILE_WARNING_MS);
  assert.equal(state.tiles[tile], TILE_GONE);
});

test('platform punches stun one rival, stop steering and still let a cracked tile fall', () => {
  const { state, players: [a, b, c], step, round, nextRound } = setup('platform');
  Object.assign(b, { x: a.x + PUNCH_RANGE, y: a.y });
  Object.assign(c, { x: a.x, y: a.y + PUNCH_RANGE });
  const reply = punchAction(state, b);
  round.pick = count => { assert.equal(count, 2); return 0; };
  step(TILE_WARNING_MS - 500);
  games.platform.act(state, a, punchAction(state, a), round);
  assert.equal(punchAction(state, a), null);
  assert.equal(b.stunnedUntilMs, state.roundElapsedMs + STUN_MS);
  assert.equal(c.stunnedUntilMs, 0);
  games.platform.act(state, b, reply, round);
  assert.equal(a.stunnedUntilMs, 0);
  const x = b.x;
  const move = new Map([a, b, c].map(p => [p.id, { x: -1 }]));
  step(500, move);
  assert.equal(b.x, x);
  assert.deepEqual([a.alive, b.alive, c.alive], [true, false, true]);
  assert.equal(punchAction(state, b), null);
  nextRound();
  for (const p of [a, b, c]) {
    assert.ok(punchAction(state, p));
    assert.equal(p.stunnedUntilMs, 0);
    assert.equal(p.immuneUntilMs, 0);
  }
});

test('a fallen platform puncher can immediately knock a stunned player into a hole', () => {
  const { state, players: [a, b, c], step, round, throwAt } = setup('platform');
  Object.assign(b, { x: a.x + PUNCH_RANGE, y: a.y });
  state.tiles[tileIndexAt(c)] = TILE_GONE;
  state.tiles[tileIndexAt(b) + 1] = TILE_GONE;
  games.platform.act(state, c, punchAction(state, c), round);
  step(20);
  assert.equal(c.alive, false);
  throwAt(c, { x: b.x, y: b.y });
  assert.equal(state.rocks.length, 1);
  // Fix the random approach to send the target right toward the missing tile.
  Object.assign(state.rocks[0], { originX: -40, originY: b.y });
  step(ROCK_FLIGHT_MS - 200);
  games.platform.act(state, a, punchAction(state, a), round);
  step(200);
  assert.ok(b.stunnedUntilMs > state.roundElapsedMs);
  assert.ok(b.rockImmuneUntilMs > state.roundElapsedMs);
  assert.ok(b.vx > 0);
  step(150, new Map([[b.id, { x: -1 }]]));
  assert.equal(state.tiles[tileIndexAt(b)], TILE_GONE);
  assert.equal(b.alive, false);
  throwAt(b);
  assert.equal(state.rocks.at(-1).owner, b.id);
});
