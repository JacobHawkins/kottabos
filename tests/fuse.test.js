import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PartyState, PlayerState } from '../server/state.js';
import { act, createRound, updateRound } from '../server/minigames/fuse.js';
import { FUSE_MS, GUST_COOLDOWN_MS, GUST_WARNING_MS, moveFuse } from '../shared/fuse.js';
import { STEP_MS } from '../shared/constants.js';
import { fuseControls } from '../client/fuse-view.js';
import { fuseStatus } from '../client/field-status.js';

function setup(count = 7) {
  const state = new PartyState({ gameId: 'fuse', round: 5, phase: 'playing' });
  const players = Array.from({ length: count }, (_, i) => {
    const p = new PlayerState({ id: String(i), name: 'Runner ' + i });
    state.players.set(p.id, p);
    return p;
  });
  const round = createRound(state, () => 0);
  const step = (dtMs = STEP_MS, inputs) => updateRound(state, round, { dtMs, inputs });
  const cast = (p, fields) => act(state, p, { action: 'gust', round: state.round, previous: p.actionAtMs,
    fromX: 100, fromY: 100, x: 500, y: 100, ...fields }, round);
  return { state, round, players, step, cast };
}

test('every party size starts separated, burns one heart per fuse, and ranks by survival within 66s', () => {
  for (let count = 2; count <= 12; count++) {
    const { state, players, step } = setup(count);
    assert.equal(state.stageEndsMs, 6000);
    assert.equal(state.carrierId, players[0].id);
    assert.equal(new Set(players.map(p => p.x + ',' + p.y)).size, count);
    assert.ok(players.every(p => p.hearts === (count <= 3 ? 3 : count <= 6 ? 2 : 1)));
    assert.ok(state.gameEndsMs <= 66000);
    const total = () => players.reduce((sum, p) => sum + p.hearts, 0);
    const ranking = [];
    let result;
    while (!result) {
      const before = total();
      const carrier = state.players.get(state.carrierId);
      step(FUSE_MS - 1);
      assert.equal(total(), before);
      result = step(1);
      assert.equal(total(), before - 1);
      if (!carrier.alive) ranking.push(carrier);
      assert.notEqual(state.carrierId, carrier.id);
    }
    const [winner] = players.filter(p => p.alive);
    assert.deepEqual(result.winnerIds, [winner.id]);
    ranking.push(winner);
    assert.deepEqual(ranking.map(p => result.pointsByPlayer[p.id]), players.map((_, i) => i + 1));
    assert.equal(step(), result);
  }
});

test('a faster carrier tags on contact without relighting the fuse or trading repeatedly in place', () => {
  const { state, round, players: [a, b], step } = setup(2);
  const right = { x: 1, y: 0 };
  const predicted = moveFuse(a, right, STEP_MS, round.arena, state, a);
  const start = [a.x, b.x];
  step(STEP_MS, new Map([[a.id, right], [b.id, right]]));
  assert.equal(a.x, predicted.x);
  assert.ok(a.x - start[0] > b.x - start[1]);
  a.x = b.x - 39;
  step(STEP_MS, new Map([[a.id, right]]));
  assert.equal(state.carrierId, b.id);
  assert.ok(a.immuneUntilMs > state.roundElapsedMs);
  step(1800);
  assert.equal(state.carrierId, b.id, 'overlap alone cannot return the fuse');
  step(200, new Map([[b.id, right]]));
  step(200, new Map([[b.id, { x: -1 }]]));
  assert.equal(state.carrierId, a.id);
  step(100, new Map([[a.id, { x: -1 }]]));
  step(500, new Map([[a.id, right]]));
  assert.equal(state.carrierId, a.id, 'separating does not end the shield early');
  assert.equal(state.stageEndsMs, FUSE_MS);
});

test('a dropped seat can burn, a departed carrier is replaced, and late spectators cannot receive a fuse', () => {
  const { state, players: [a, b, c], step } = setup(3);
  a.connected = false;
  const late = new PlayerState({ id: 'late', x: a.x, y: a.y });
  state.players.set(late.id, late);
  const x = a.x;
  step(FUSE_MS, new Map([[a.id, { x: 1 }]]));
  assert.equal(a.x, x);
  assert.equal(a.hearts, 2);
  assert.equal(state.carrierId, b.id);
  a.connected = true;
  state.players.delete(b.id);
  step(200);
  assert.ok([a.id, c.id].includes(state.carrierId));
  assert.equal(state.stageEndsMs, 2 * FUSE_MS);
  state.players.delete(c.id);
  assert.deepEqual(step().pointsByPlayer, { [a.id]: 1 });
});

test('only eliminated players can send a bounded drag, one at a time, with a replay-safe cooldown', () => {
  const { state, step, players: [a, b, c], cast } = setup();
  step(2 * FUSE_MS);
  const gust = () => state.entities.find(e => e.kind === 'gust');
  const spectator = new PlayerState({ id: 'late' });
  state.players.set(spectator.id, spectator);
  cast(spectator);
  cast(c);
  state.phase = 'results';
  cast(a);
  state.phase = 'playing';
  a.connected = false;
  cast(a);
  a.connected = true;
  for (const bad of [{ action: 'rock' }, { round: 4 }, { previous: 0 }, { fromX: -1 }, { fromY: '42' },
    { x: Infinity }, { y: NaN }, { x: 578 }, { y: 385 }, { x: 108 }]) cast(a, bad);
  assert.equal(gust(), undefined);
  const previous = a.actionAtMs;
  cast(a);
  cast(b);
  assert.equal(gust().owner, a.id);
  assert.equal(state.entities.filter(e => e.kind === 'gust').length, 1);
  assert.equal(gust().due, state.roundElapsedMs + GUST_WARNING_MS);
  step(GUST_COOLDOWN_MS - 1);
  cast(a);
  assert.equal(gust(), undefined);
  step(1);
  cast(a, { previous });
  assert.equal(gust(), undefined);
  cast(a);
  assert.equal(gust().owner, a.id);
});

test('the wind pushes the carrier and every runner still in its path after the warning, even offline', () => {
  const { step, players: [a, b, c, d], cast } = setup();
  step(FUSE_MS);
  Object.assign(b, { x: 80, y: 100, connected: false });
  Object.assign(c, { x: 210, y: 140 });
  Object.assign(d, { x: 400, y: 140 });
  cast(a);
  a.connected = false;
  step(GUST_WARNING_MS - 1, new Map([[d.id, { y: 1 }]]));
  assert.equal(b.vx, 0);
  assert.equal(c.vx, 0);
  step(1);
  assert.ok(b.vx > 0 && b.vx === c.vx);
  assert.equal(d.vx, 0, 'a runner can dodge before impact');
  step(200);
  assert.ok(b.x > 150 && c.x > 280);
  assert.equal(b.y, 100);
  assert.equal(d.x, 400);
});

test('a gust can hand the fuse to a runner just beyond its path', () => {
  const { step, state, players: [a, b, c], cast } = setup();
  step(FUSE_MS);
  Object.assign(b, { x: 130, y: 145 });
  Object.assign(c, { x: 195, y: 149 });
  cast(a);
  step(GUST_WARNING_MS + 120);
  assert.equal(state.carrierId, c.id);
  assert.equal(c.x, 195);
  assert.equal(state.stageEndsMs, 2 * FUSE_MS);
});

test('mouse and touch gusts scale to the same court, discard cancelled drags and clean up on shutdown', t => {
  const { state, step, players: [me] } = setup();
  const sent = [];
  const session = { connection: 'connected', playerId: me.id, state: state.toJSON(),
    send: (type, payload) => sent.push({ type, payload }) };
  const canvas = Object.assign(new EventTarget(), {
    width: 672, height: 480, getBoundingClientRect: () => ({ left: 10, top: 20, width: 336, height: 240 }),
    setPointerCapture(id) { this.pointer = id; }, hasPointerCapture(id) { return this.pointer === id; },
    releasePointerCapture() { this.pointer = null; },
  });
  globalThis.window = new EventTarget();
  t.after(() => { delete globalThis.window; });
  const controls = fuseControls(canvas, session, 48);
  const emit = (type, pointerType, x = 84) => canvas.dispatchEvent(Object.assign(new Event(type),
    { pointerType, isPrimary: true, button: 0, pointerId: 7, clientX: x, clientY: 94 }));
  const drag = type => { emit('pointerdown', type); emit('pointermove', type, 184); emit('pointerup', type, 284); };
  drag('mouse');
  step(FUSE_MS);
  session.state = state.toJSON();
  assert.match(fuseStatus(session.state, me), /Drag/);
  emit('pointerdown', 'touch');
  emit('pointercancel', 'touch');
  emit('pointerup', 'touch', 284);
  assert.equal(sent.length, 0);
  drag('mouse');
  drag('touch');
  controls.destroy();
  drag('mouse');
  assert.equal(sent.length, 2);
  assert.deepEqual(sent[0], sent[1]);
  assert.deepEqual(sent[0].payload, { action: 'gust', round: 5, previous: me.actionAtMs, fromX: 100, fromY: 100, x: 500, y: 100 });
});
