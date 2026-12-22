import test from 'node:test';
import assert from 'node:assert/strict';
import { PartyState, PlayerState } from '../server/state.js';
import { act, createRound, updateRound } from '../server/minigames/maze.js';
import { ROCK_COOLDOWN_MS, ROCK_FLIGHT_MS, throwingRocks } from '../shared/brink.js';
import { canMoveInParty } from '../shared/party.js';
import { MAZE_START, MAZE_FINISH, MAZE_MS, MAZE_SIZE, MAZE_COLUMNS, MAZE_ROWS,
  MAZE_COURSES, RETURN_MS, bridgeCenter, bridgeAt, mazeProgress, mazeCourse } from '../shared/maze.js';
import { STEP_MS } from '../shared/constants.js';

function setup(count = 2, courseIndex = 0) {
  const state = new PartyState({ phase: 'playing', gameId: 'maze' });
  const racers = Array.from({ length: count }, (_, i) => new PlayerState({ id: String(i), name: 'Runner ' + i }));
  for (const p of racers) state.players.set(p.id, p);
  const round = createRound(state, () => courseIndex);
  function step(dtMs = STEP_MS, inputs = new Map()) { return updateRound(state, round, { dtMs, inputs }); }
  function giveUp(p, overrides) { act(state, p, { action: 'giveUp', round: state.round, ...overrides }, round); }
  function throwAt(p, { x, y }, overrides) {
    act(state, p, { action: 'rock', round: state.round, ready: p.rockReadyMs, x, y, ...overrides }, round);
  }
  return { state, round, racers, step, giveUp, throwAt };
}

// Steer identical bounded commands to the centres of successive corners.
function runTo(game, racers, corners) {
  for (const [column, row] of corners) {
    const target = bridgeCenter(bridgeAt(column, row, game.round.course));
    let steps = 0;
    while (racers.some(p => p.finishedAtMs < 0 && Math.hypot(target.x - p.x, target.y - p.y) > .001)) {
      const commands = racers.map(p => [p.id, { x: (target.x - p.x) / 5, y: (target.y - p.y) / 5 }]);
      for (const [, d] of commands) {
        const scale = Math.max(1, Math.hypot(d.x, d.y));
        d.x /= scale;
        d.y /= scale;
      }
      game.step(STEP_MS, new Map(commands));
      assert.ok(racers.every(p => p.stunnedUntilMs === 0), 'the route stays on its bridge');
      assert.ok(++steps < 120, 'this corner is reachable');
    }
  }
}

const north = [[5, 8], [5, 4], [8, 4], [8, 2], [12, 2], [12, 6], [14, 6], [14, 8],
  [17, 8], [17, 4], [20, 4], [20, 8], [22, 8]];
const south = [[5, 8], [5, 12], [8, 12], [8, 14], [10, 14], [10, 11], [12, 11], [12, 10],
  [14, 10], [14, 8], [17, 8], [17, 11], [18, 11], [18, 13], [21, 13], [21, 10], [20, 10], [20, 8], [22, 8]];

test('different courses have connected bridges and comparable progress from start to flag', () => {
  assert.ok(MAZE_COURSES.length > 1);
  assert.equal(new Set(MAZE_COURSES.map(c => c.layout.join(''))).size, MAZE_COURSES.length);
  for (const course of MAZE_COURSES) {
    assert.equal(course.layout.length, MAZE_ROWS);
    assert.ok(course.layout.every(row => row.length === MAZE_COLUMNS));
    const cells = course.layout.join('');
    assert.equal(cells.match(/S/g).length, 1);
    assert.equal(cells.match(/F/g).length, 1);
    assert.equal(course.remaining.size, cells.replaceAll('.', '').length, 'no isolated bridges');
    const length = course.remaining.get(course.start);
    assert.ok(length >= 40 && length <= 44);
    for (const [tile, distance] of course.remaining) {
      const score = mazeProgress(tile, course);
      assert.ok(score >= 0 && score <= 100);
      if (distance === Math.floor(length / 2)) assert.equal(score, 50);
      assert.equal(score === 100, tile === course.finish);
    }
  }
});

// Force both sides of the first fork, then drive to the flag with real inputs.
// The independent search never uses the game's precomputed scoring distances.
function branchPath(course, side) {
  const fork = bridgeAt(5, 8, course);
  const first = fork + side * MAZE_COLUMNS;
  const previous = new Map([[fork, null], [first, fork]]);
  const queue = [first];
  for (const tile of queue) {
    const x = tile % MAZE_COLUMNS, y = Math.floor(tile / MAZE_COLUMNS);
    for (const [col, row] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
      const next = bridgeAt(col, row, course);
      if (next < 0 || previous.has(next)) continue;
      previous.set(next, tile);
      queue.push(next);
    }
  }
  assert.ok(previous.has(course.finish));
  const route = [];
  for (let tile = course.finish; tile !== null; tile = previous.get(tile)) {
    route.unshift([tile % MAZE_COLUMNS, Math.floor(tile / MAZE_COLUMNS)]);
  }
  return route;
}

for (const [index, course] of MAZE_COURSES.entries()) {
  test(course.name + ' starts twelve evenly, returns safely and finishes on both branches', () => {
    const game = setup(12, index);
    assert.equal(mazeCourse(game.state), course);
    assert.equal(new Set(game.racers.map(p => p.x)).size, 1);
    assert.equal(new Set(game.racers.map(p => p.y)).size, 12);
    runTo(game, game.racers, [[4, 8]]);
    const [a, b, c] = game.racers;
    const safe = { x: c.x, y: c.y };
    game.step(150, new Map([[c.id, { y: -1 }]]));
    assert.ok(c.stunnedUntilMs > game.state.roundElapsedMs);
    game.step(RETURN_MS);
    assert.deepEqual({ x: c.x, y: c.y }, safe);
    runTo(game, [a], branchPath(course, -1));
    runTo(game, [b], branchPath(course, 1));
    assert.equal(a.distance, 100);
    assert.equal(b.distance, 100);
    assert.ok(a.finishedAtMs > 0 && a.finishedAtMs < b.finishedAtMs);
    const { pointsByPlayer } = game.step(MAZE_MS);
    assert.deepEqual(game.racers.map(p => pointsByPlayer[p.id]), [12, 11, ...Array(10).fill(1)]);
  });
}

test('Lantern Run takes both bridge routes and ranks finishers by time', () => {
  const game = setup(), [a, b] = game.racers;
  runTo(game, [a], north);
  assert.equal(a.distance, 100);
  assert.equal(game.round.outcome, null, 'everyone else can keep racing');
  const atFlag = { x: a.x, y: a.y };
  game.step(STEP_MS, new Map([[a.id, { x: -1, y: 0 }]]));
  assert.deepEqual({ x: a.x, y: a.y }, atFlag);
  runTo(game, [b], south);
  assert.ok(a.finishedAtMs < b.finishedAtMs && b.finishedAtMs < MAZE_MS);
  assert.deepEqual(game.round.outcome.pointsByPlayer, { [a.id]: 2, [b.id]: 1 });
  assert.ok(game.round.outcome.metricsByPlayer[a.id].value > game.round.outcome.metricsByPlayer[b.id].value);
  assert.equal(game.step(60_000), game.round.outcome);
});

test('a fall pauses the racer and returns even a disconnected seat to the most recent safe tile', () => {
  const game = setup();
  const [p] = game.racers;
  runTo(game, [p], [[4, 8]]);
  const safe = { x: p.x, y: p.y };
  const down = new Map([[p.id, { x: 0, y: 1 }]]);
  for (let i = 0; i < 4; i++) game.step(STEP_MS, down);
  assert.ok(p.stunnedUntilMs > game.state.roundElapsedMs && p.alive);
  const fallen = { x: p.x, y: p.y };
  game.step(100, down);
  assert.deepEqual({ x: p.x, y: p.y }, fallen);
  p.connected = false;
  game.step(RETURN_MS);
  assert.deepEqual({ x: p.x, y: p.y }, safe);
  p.connected = true;
  game.step(100, down);
  assert.deepEqual({ x: p.x, y: p.y }, safe, 'movement remains paused during reorientation');
  game.step(p.stunnedUntilMs - game.state.roundElapsedMs);
  game.step(STEP_MS, down);
  assert.ok(p.y > safe.y);
});

test('timeout ranks best progress along the path, ignores spectators and prevents movement beyond the deadline', () => {
  const game = setup(12);
  assert.equal(new Set(game.racers.map(p => p.x + ',' + p.y)).size, 12);
  assert.equal(mazeProgress(MAZE_START), 0);
  assert.equal(mazeProgress(MAZE_FINISH), 100);
  const [a, b] = game.racers;
  runTo(game, [a, b], [[5, 8], [5, 4], [8, 4]]);
  runTo(game, [a], [[8, 2]]);
  const best = a.distance;
  runTo(game, [a], [[8, 4], [5, 4]]);
  assert.equal(a.distance, best);
  a.connected = false;
  game.state.players.set('late', new PlayerState({ id: 'late', distance: 999 }));
  game.step(MAZE_MS - game.state.roundElapsedMs - 1);
  const before = b.x;
  const result = game.step(5000, new Map([[b.id, { x: 1, y: 0 }]]));
  assert.ok(b.x - before < 1);
  assert.equal(game.state.roundElapsedMs, MAZE_MS);
  assert.deepEqual(result.winnerIds, [a.id]);
  assert.equal(result.metricsByPlayer[a.id].label, best + '% reached');
  assert.equal(result.metricsByPlayer.late, undefined);
  assert.equal(game.racers.every(p => p.score === 0), true);
});

test('same-tick finishers and an idle field each share the last-place minimum', () => {
  const game = setup();
  runTo(game, game.racers, north);
  assert.equal(game.racers[0].finishedAtMs, game.racers[1].finishedAtMs);
  assert.deepEqual(game.round.outcome.pointsByPlayer, { '0': 1, '1': 1 });
  const idle = setup();
  assert.deepEqual(idle.step(MAZE_MS).pointsByPlayer, { '0': 1, '1': 1 });
});

test('only racers can give up and switching to throws is irreversible until the next round', () => {
  const game = setup(), { state, racers: [a, b], step, giveUp, throwAt } = game;
  const spectator = new PlayerState({ id: 'late' });
  state.players.set(spectator.id, spectator);
  state.phase = 'countdown';
  giveUp(a);
  state.phase = 'playing';
  giveUp(a, { round: state.round - 1 });
  a.connected = false;
  giveUp(a);
  a.connected = true;
  giveUp(spectator);
  throwAt(spectator, b);
  throwAt(a, b);
  assert.equal(state.rocks.length, 0);
  assert.ok(a.alive);

  runTo(game, [a], [[4, 8]]);
  step(150, new Map([[a.id, { y: -1 }]]));
  assert.ok(a.stunnedUntilMs > state.roundElapsedMs);
  giveUp(a);
  assert.ok(throwingRocks(state, a));
  assert.ok(!canMoveInParty('playing', a, 'maze', state.roundElapsedMs));
  const position = [a.x, a.y, a.distance];
  throwAt(a, b, { x: -1 });
  throwAt(a, b, { round: state.round - 1 });
  assert.equal(state.rocks.length, 0);
  const ready = a.rockReadyMs;
  throwAt(a, b);
  const next = Math.ceil(state.roundElapsedMs + ROCK_COOLDOWN_MS);
  giveUp(a);
  throwAt(a, b);
  assert.equal(state.rocks.length, 1);
  assert.equal(a.rockReadyMs, next);
  a.connected = false;
  step(ROCK_COOLDOWN_MS + 10);
  throwAt(a, b);
  a.connected = true;
  throwAt(a, b, { ready });
  assert.equal(state.rocks.length, 0);
  throwAt(a, b);
  assert.equal(state.rocks.length, 1);
  step(STEP_MS, new Map([[a.id, { x: 1 }]]));
  assert.deepEqual([a.x, a.y, a.distance], position);
  assert.equal(a.finishedAtMs, -1);
  createRound(state);
  assert.ok(a.alive && !throwingRocks(state, a));
  assert.equal(a.rockReadyMs, 0);
  assert.equal(state.rocks.length, 0);
});

test('a finisher and a withdrawn racer can throw, with one directional push even on a dropped seat', () => {
  const game = setup(3), { state, racers: [a, b, c], step, giveUp, throwAt } = game;
  runTo(game, [a], north);
  const finish = a.finishedAtMs;
  giveUp(a);
  giveUp(b);
  assert.ok(throwingRocks(state, a) && throwingRocks(state, b));
  assert.ok(finish > 0 && a.finishedAtMs === finish);
  const { x, y } = c;
  throwAt(a, c);
  const rock = state.rocks[0];
  assert.ok(rock.originX < 0 || rock.originY < 0 || rock.originX >= game.round.arena.width || rock.originY >= game.round.arena.height);
  c.connected = false;
  step(50);
  throwAt(b, c);
  assert.equal(state.rocks.length, 2);
  step(ROCK_FLIGHT_MS - 51);
  assert.equal(Math.hypot(c.vx, c.vy), 0);
  step(1);
  const dx = x - rock.originX, dy = y - rock.originY;
  assert.ok(c.vx * dx + c.vy * dy > 0 && Math.abs(c.vx * dy - c.vy * dx) < 1e-6);
  const hit = c.hitAtMs;
  step(50);
  assert.ok((c.x - x) * dx + (c.y - y) * dy > 0);
  assert.equal(c.hitAtMs, hit, 'the second impact cannot stack');
  assert.equal(Math.hypot(b.vx, b.vy), 0, 'the nearby thrower is no longer racing');
});

test('a push off a narrow bridge costs one fall and clears momentum on return', () => {
  const game = setup(), { state, racers: [a, b], step, giveUp, throwAt } = game;
  runTo(game, [b], [[4, 8]]);
  const safe = [b.x, b.y];
  giveUp(a);
  throwAt(a, b);
  // Pin this flight to a straight southbound shot across the one-tile bridge.
  Object.assign(state.rocks[0], { originX: b.x, originY: -40 });
  step(ROCK_FLIGHT_MS);
  step(100);
  assert.ok(b.stunnedUntilMs > state.roundElapsedMs);
  assert.equal(Math.hypot(b.vx, b.vy), 0);
  step(1200);
  assert.deepEqual([b.x, b.y], safe);
  assert.ok(canMoveInParty('playing', b, 'maze', state.roundElapsedMs));
});

test('finish times beat active progress, then withdrawals, and the last withdrawal ends a round', () => {
  const game = setup(4), { racers: [a, b, c, d], step, giveUp } = game;
  runTo(game, [a], north);
  runTo(game, [c], [[5, 8], [5, 4]]);
  giveUp(c);
  giveUp(d);
  assert.equal(step(), null);
  const result = step(MAZE_MS);
  assert.deepEqual(result.pointsByPlayer, { [a.id]: 4, [b.id]: 3, [c.id]: 2, [d.id]: 1 });
  assert.match(result.metricsByPlayer[c.id].label, /Gave up/);
  const early = setup();
  runTo(early, [early.racers[0]], north);
  early.giveUp(early.racers[1]);
  assert.deepEqual(early.step().winnerIds, ['0']);
  assert.ok(early.state.roundElapsedMs < MAZE_MS);
});
