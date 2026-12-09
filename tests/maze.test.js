import test from 'node:test';
import assert from 'node:assert/strict';
import { PartyState, PlayerState } from '../server/state.js';
import { createRound, updateRound } from '../server/minigames/maze.js';
import { MAZE_START, MAZE_FINISH, MAZE_MS, MAZE_SIZE, RETURN_MS, bridgeCenter, bridgeAt, mazeProgress } from '../shared/maze.js';
import { STEP_MS } from '../shared/constants.js';

function setup(count = 2) {
  const state = new PartyState({ phase: 'playing', gameId: 'maze' });
  const racers = Array.from({ length: count }, (_, i) => new PlayerState({ id: String(i), name: 'Runner ' + i }));
  for (const p of racers) state.players.set(p.id, p);
  const round = createRound(state);
  function step(dtMs = STEP_MS, inputs = new Map()) { return updateRound(state, round, { dtMs, inputs }); }
  return { state, round, racers, step };
}

// Steer identical bounded commands to the centres of successive corners.
function runTo(game, racers, corners) {
  for (const [column, row] of corners) {
    const target = bridgeCenter(bridgeAt(column, row));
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
  assert.deepEqual(game.round.outcome.pointsByPlayer, { [a.id]: 3 });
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

test('same-tick finishers tie and an idle field earns no points', () => {
  const game = setup();
  runTo(game, game.racers, north);
  assert.equal(game.racers[0].finishedAtMs, game.racers[1].finishedAtMs);
  assert.deepEqual(game.round.outcome.pointsByPlayer, { '0': 1, '1': 1 });
  const idle = setup();
  assert.deepEqual(idle.step(MAZE_MS).pointsByPlayer, {});
});
