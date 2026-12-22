import test from 'node:test';
import assert from 'node:assert/strict';
import { createRound, updateRound, act } from '../server/minigames/draw-pattern.js';
import { PartyState, PlayerState } from '../server/state.js';
import { PATTERNS, GALLERY_MS, SHAPE_MS, unpackPoint } from '../shared/pattern.js';
import { PLAYER_SPEED, STEP_MS } from '../shared/constants.js';

function setup() {
  const state = new PartyState({ phase: 'playing', round: 7, gameId: 'pattern' });
  const players = ['A', 'B', 'C'].map(id => new PlayerState({ id, name: id }));
  for (const p of players) state.players.set(p.id, p);
  const round = createRound(state);
  const step = (inputs, dtMs = STEP_MS) => updateRound(state, round, { inputs, dtMs });
  const submit = (p, overrides = {}) => act(state, p, { round: 7, action: 'finish', stroke: p.traceIndex, ...overrides }, round);
  return { state, round, players, step, submit };
}

test('the star is a closed five-point outline that fits the board and time limit', () => {
  const star = PATTERNS.star;
  assert.equal(star.length, 11);
  assert.deepEqual(star.at(-1), star[0]);
  assert.ok(star.every(p => p.x > 0 && p.x < 448 && p.y > 0 && p.y < 448));
  const distance = star.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - star[i].x, p.y - star[i].y), 0);
  assert.ok(distance < PLAYER_SPEED * SHAPE_MS / 1000);
});

test('each alternate loop earns one drawing point while retraced lines and tiny loops earn none', () => {
  const { state, players: [a, b, c], step, submit } = setup();
  function draw(player, path) {
    for (const [x, y, ticks] of path) {
      const input = new Map([[player.id, { x, y, stroke: player.traceIndex }]]);
      for (let i = 0; i < ticks; i++) step(input);
    }
    submit(player);
    submit(player);
  }
  for (let stroke = 0; stroke < 3; stroke++) {
    draw(a, [[1, 1, 17], [0, 1, 20], [-1, 0, 24], [0, -1, 20], [1, -1, 17]]); // house
    draw(b, [[0, 1, 40], [0, -1, 40]]);
    draw(c, [[1, 0, 4], [0, 1, 4], [-1, 0, 4], [0, -1, 4]]);
    step();
    assert.deepEqual(state.patternGallery.toJSON().map(attempt => attempt.creative), [true, false, false]);
    step(undefined, GALLERY_MS);
  }
  const result = step();
  assert.equal(result.metricsByPlayer.A.value, a.traceAccuracy + 3);
  assert.equal(result.metricsByPlayer.B.value, b.traceAccuracy);
  assert.equal(result.metricsByPlayer.C.value, c.traceAccuracy);
  assert.match(result.metricsByPlayer.A.label, /\+ 3 creativity/);
  assert.equal(step(), result);
});

test('closed traces in either direction score accurately and tied leaders share the win', () => {
  const { state, players: [a, b, c], step, submit } = setup();
  assert.equal(new Set(state.patterns).size, 3);
  for (let i = 0; i < state.patterns.length; i++) {
    submit(c);
    assert.equal(c.traceIndex, i);
    const outline = [...PATTERNS[state.patterns[i]]];
    if (i === 1) outline.reverse();
    assert.deepEqual([a.x, a.y], [outline[0].x, outline[0].y]);
    assert.equal(a.y, Math.min(...outline.map(point => point.y)));
    for (const target of outline.slice(1)) {
      // The game receives joystick directions, never the target coordinates.
      for (let n = 0; n < 150 && a.traceIndex === i && !a.traceDone; n++) {
        const dx = target.x - a.x, dy = target.y - a.y;
        const remaining = Math.hypot(dx, dy);
        if (remaining < .01) break;
        const scale = Math.max(remaining, PLAYER_SPEED * STEP_MS / 1000);
        const direction = { x: dx / scale, y: dy / scale, stroke: i };
        step(new Map([[a.id, direction], [b.id, direction]]));
      }
    }
    assert.equal(a.traceDone, true);
    assert.equal(state.gameStage, 'gallery');
    assert.equal(state.patternGallery.length, 3);
    const [first, second, blank] = state.patternGallery;
    assert.equal(first.shape, state.patterns[i]);
    assert.ok(first.accuracy >= 96);
    assert.equal(first.creative, false);
    assert.equal(first.accuracy, second.accuracy);
    assert.ok(first.trail.length > 2);
    assert.equal(blank.accuracy, 0);
    assert.equal(blank.trail.length, 0);
    step(new Map(), GALLERY_MS);
  }
  assert.ok(a.traceAccuracy >= 96);
  assert.equal(a.traceAccuracy, b.traceAccuracy);
  assert.equal(c.traceAccuracy, 0);
  assert.deepEqual(step().pointsByPlayer, { A: 2, B: 2, C: 1 });
  assert.deepEqual(Array.from(state.patternGallery, p => [p.id, p.shape]), [['A', state.patterns[2]], ['B', state.patterns[2]]]);
});

test('partial traces and blank entries survive the deadline; latest ink follows the winner through later blank shapes', () => {
  const { state, players: [a, b, c], step, submit } = setup();
  const target = PATTERNS[state.patterns[0]][1];
  const dx = target.x - a.x, dy = target.y - a.y, length = Math.hypot(dx, dy);
  const move = { x: dx / length, y: dy / length, stroke: 0 };
  const origin = { x: a.x, y: a.y };
  step(new Map([[a.id, { ...move, stroke: 1 }]]));
  submit(a, { round: 6 }); submit(a, { stroke: 2 });
  assert.deepEqual({ x: a.x, y: a.y }, origin);
  assert.equal(a.traceIndex, 0);
  for (let i = 0; i < 12; i++) step(new Map([[a.id, move]]));
  assert.ok(a.trail.length >= 2);
  b.connected = false;
  submit(b);
  assert.equal(b.traceDone, false);
  state.players.delete(c.id);
  step(new Map(), SHAPE_MS);
  const tip = { x: Math.round(a.x), y: Math.round(a.y) };
  const gallery = state.patternGallery.toJSON();
  assert.deepEqual(gallery.map(entry => entry.id), ['A', 'B', 'C']);
  assert.deepEqual(unpackPoint(gallery[0].trail.at(-1)), tip);
  assert.equal(gallery[1].accuracy, 0);
  assert.deepEqual(gallery[2].trail, []);
  submit(a);
  step(new Map([[a.id, move]]), GALLERY_MS - 100);
  assert.deepEqual(state.patternGallery.toJSON(), gallery);
  step(new Map(), 100);
  assert.equal(a.traceIndex, 1);
  assert.equal(state.gameStage, 'drawing');
  assert.equal(state.patternGallery.length, 0);
  const newOrigin = { x: a.x, y: a.y };
  step(new Map([[a.id, move]]));
  submit(a, { stroke: 0 });
  assert.equal(a.traceDone, false);
  assert.deepEqual({ x: a.x, y: a.y }, newOrigin);
  b.connected = true;
  for (let i = 1; i < 3; i++) {
    submit(a); submit(b);
    step();
    assert.equal(state.gameStage, 'gallery');
    step(new Map(), GALLERY_MS);
  }
  const result = step();
  assert.deepEqual(result.pointsByPlayer, { A: 2, B: 1 });
  assert.equal(a.traceAccuracy, Math.round(gallery[0].accuracy / 3));
  assert.deepEqual(state.patternGallery.toJSON(), [gallery[0]]);
  assert.equal(step(), result);
});

test('early submissions wait for the party, duplicate finishes are harmless, and all blank entries share last place', () => {
  const { state, players: [a, b, c], step, submit } = setup();
  for (let i = 0; i < 3; i++) {
    submit(a); submit(a);
    step(new Map([[a.id, { x: 1, y: 0, stroke: i }]]));
    assert.equal(a.trail.length, 1);
    assert.equal(state.gameStage, 'drawing');
    assert.equal(a.traceIndex, i);
    submit(b); submit(c);
    step();
    assert.deepEqual(state.patternGallery.toJSON().map(entry => entry.accuracy), [0, 0, 0]);
    step(new Map(), GALLERY_MS);
  }
  assert.deepEqual(step().winnerIds, []);
  assert.deepEqual(step().pointsByPlayer, { A: 1, B: 1, C: 1 });
  assert.equal(state.patternGallery.length, 0);
});
