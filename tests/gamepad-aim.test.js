import assert from 'node:assert/strict';
import test from 'node:test';
import { GamepadInput } from '../client/gamepad.js';
import { rockControls } from '../client/rock-view.js';
import { fuseControls } from '../client/fuse-view.js';
import { brinkBounds, onBrink } from '../shared/brink.js';

function setup(t, gameId) {
  globalThis.window = new EventTarget();
  const canvas = new EventTarget();
  const me = { connected: true, alive: false, participating: true, actionAtMs: -10000, rockReadyMs: 0 };
  const state = { phase: 'playing', gameId, round: 2, roundElapsedMs: 10000, entities: [], players: { me },
    columns: 9, rows: 9, cellSize: 64 };
  const sent = [];
  const session = { state, playerId: 'me', connection: 'connected', send: (_, data) => sent.push(data) };
  const controls = (gameId === 'fuse' ? fuseControls : rockControls)(canvas, session, 0);
  t.after(() => { controls.destroy(); delete globalThis.window; });
  const pad = { connected: true, mapping: 'standard', axes: [0, 0], buttons: [{ pressed: false }] };
  const input = new GamepadInput(() => [pad]);
  function step(x = 0, y = 0, hold = false) {
    pad.axes = [x, y];
    pad.buttons[0].pressed = hold;
    controls.gamepad(input.poll(), 50);
  }
  step();
  return { canvas, step, sent, me, state, controls, pad };
}

test('rocks use the shrinking bounds, cooldown and one throw per press', t => {
  const { step, sent, me, state, controls } = setup(t, 'brink');
  for (let i = 0; i < 40; i++) step(-1, 0);
  step(0, 0, true);
  step(0, 0, true);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].action, 'rock');
  assert.ok(sent[0].x < sent[0].y && onBrink(sent[0], brinkBounds(state.roundElapsedMs).inset));
  me.rockReadyMs = state.roundElapsedMs + 100;
  step();
  step(1, 0, true);
  state.roundElapsedMs += 200;
  me.participating = false;
  step();
  step(0, 0, true);
  assert.equal(controls.target(), null);
  assert.equal(sent.length, 1);
});

test('gust uses the visible drag from press to release, ignoring short taps', t => {
  const { step, sent, state } = setup(t, 'fuse');
  step(0, 0, true);
  step();
  step(0, -1);
  step(1, 0, true);
  step(1, 0, true);
  assert.equal(sent.length, 0);
  step();
  step();
  assert.deepEqual(sent, [{ action: 'gust', round: state.round, previous: -10000,
    fromX: 288, fromY: 270, x: 324, y: 270 }]);
});

test('a canceled, interrupted or stale controller drag cannot cast a gust', t => {
  const { step, sent, state, me, pad, controls } = setup(t, 'fuse');
  const interrupt = [
    () => controls.gamepad(null, 50),
    () => { pad.connected = false; },
    () => window.dispatchEvent(new Event('blur')),
    () => { me.alive = true; },
    () => { state.round++; },
    () => { state.entities = [{ kind: 'gust' }]; },
  ];
  for (const cancel of interrupt) {
    step(1, 0, true);
    step(1, 0, true);
    cancel();
    step();
    me.alive = false;
    pad.connected = true;
    state.entities = [];
    step();
    assert.deepEqual(sent, []);
  }
});

test('pointer drags retain their own capture and endpoints with a controller present', t => {
  const { step, sent, canvas } = setup(t, 'fuse');
  canvas.width = canvas.height = 576;
  canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 576, height: 576 });
  canvas.setPointerCapture = id => { canvas.capture = id; };
  canvas.hasPointerCapture = id => id === canvas.capture;
  canvas.releasePointerCapture = () => { canvas.capture = null; };
  const pointer = (type, clientX) => canvas.dispatchEvent(Object.assign(new Event(type),
    { pointerId: 1, button: 0, isPrimary: true, clientX, clientY: 50 }));
  pointer('pointerdown', 80);
  step(1, 0, true);
  step(1, 0, true);
  step();
  assert.equal(canvas.capture, 1);
  pointer('pointerup', 200);
  assert.equal(canvas.capture, null);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].fromX, 80);
  assert.equal(sent[0].x, 200);
});
