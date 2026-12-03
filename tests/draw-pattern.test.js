import test from 'node:test';
import assert from 'node:assert/strict';
import { createRound, updateRound, act } from '../server/minigames/draw-pattern.js';
import { PartyState, PlayerState } from '../server/state.js';
import { PATTERNS, TRACE_MS } from '../shared/pattern.js';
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
  for (let i = 0; i < 3; i++) submit(c);
  for (let i = 0; i < state.patterns.length; i++) {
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
    assert.ok(a.traceIndex > i || a.traceDone);
  }
  assert.ok(a.traceAccuracy >= 96);
  assert.equal(a.traceAccuracy, b.traceAccuracy);
  assert.equal(c.traceAccuracy, 0);
  assert.ok(state.roundElapsedMs < TRACE_MS);
  assert.deepEqual(step().pointsByPlayer, { A: 1, B: 1 });
});

test('time limit counts partial traces, rejects stale submissions and gives a sole leader three points', () => {
  const { state, players: [a, b], step, submit } = setup();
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
  assert.equal(b.traceIndex, 0);
  const result = step(new Map(), TRACE_MS);
  assert.deepEqual(result.pointsByPlayer, { A: 3 });
  assert.ok(a.traceAccuracy > 0 && a.traceAccuracy < 34);
  assert.equal(step(), result);
});

test('blank submissions end the round without awarding points', () => {
  const { players, step, submit } = setup();
  for (const p of players) {
    submit(p); submit(p, { stroke: 0 });
    assert.equal(p.traceIndex, 1);
    submit(p); submit(p);
  }
  assert.deepEqual(step().winnerIds, []);
});
