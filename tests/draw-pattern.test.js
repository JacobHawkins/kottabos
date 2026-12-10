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
    assert.equal(first.accuracy, second.accuracy);
    assert.ok(first.trail.length > 2);
    assert.equal(blank.accuracy, 0);
    assert.equal(blank.trail.length, 0);
    step(new Map(), GALLERY_MS);
  }
  assert.ok(a.traceAccuracy >= 96);
  assert.equal(a.traceAccuracy, b.traceAccuracy);
  assert.equal(c.traceAccuracy, 0);
  assert.deepEqual(step().pointsByPlayer, { A: 1, B: 1 });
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
  assert.deepEqual(result.pointsByPlayer, { A: 3 });
  assert.equal(a.traceAccuracy, Math.round(gallery[0].accuracy / 3));
  assert.deepEqual(state.patternGallery.toJSON(), [gallery[0]]);
  assert.equal(step(), result);
});

test('early submissions wait for the party, duplicate finishes are harmless, and three blank galleries award no points', () => {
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
  assert.equal(state.patternGallery.length, 0);
});
