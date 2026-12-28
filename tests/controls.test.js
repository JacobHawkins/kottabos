import assert from 'node:assert/strict';
import test from 'node:test';
import { Controls, joystickDirection } from '../client/controls.js';
import { animateWalker } from '../client/crew.js';
import { PLAYER_SPEED, STEP_MS } from '../shared/constants.js';
import { GROVE, OBSERVATORY, moveVillage } from '../shared/lobby.js';
import { PAINT_SPEED } from '../shared/arena.js';
import { moveBrink } from '../shared/brink.js';

class Element extends EventTarget {
  constructor() {
    super();
    this.attributes = new Map();
    this.style = { setProperty() {} };
    this.captures = new Set();
  }
  setAttribute(name, value) { this.attributes.set(name, value); }
  setPointerCapture(id) { this.captures.add(id); }
  hasPointerCapture(id) { return this.captures.has(id); }
  releasePointerCapture(id) { this.captures.delete(id); }
  getBoundingClientRect() { return { left: 0, top: 0, width: 140, height: 140 }; }
  focus() {}
}

function emit(target, type, fields = {}) {
  const event = new Event(type, { cancelable: true });
  Object.assign(event, fields);
  target.dispatchEvent(event);
}

function harness(t) {
  const originals = new Map(['window', 'document', 'localStorage', 'navigator'].map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  const window = new Element();
  const document = new Element();
  const coarse = Object.assign(new Element(), { matches: true });
  window.matchMedia = () => coarse;
  for (const [key, value] of Object.entries({ window, document, localStorage: { getItem: () => null, setItem() {} }, navigator: { maxTouchPoints: 1 } })) {
    Object.defineProperty(globalThis, key, { configurable: true, value });
  }
  t.after(() => { for (const [key, descriptor] of originals) descriptor ? Object.defineProperty(globalThis, key, descriptor) : delete globalThis[key]; });
  const sent = [];
  const session = { connection: 'connected', playerId: 'me', state: { phase: 'playing', round: 1, players: { me: { x: 150, y: 150, connected: true, alive: true, participating: true, lastInputSeq: 0 } } }, send: (type, value) => { sent.push({ type, value }); return true; } };
  const joystick = new Element(), toggle = new Element(), panel = new Element(), hint = new Element();
  const arena = new Element(), actionButton = new Element();
  const controls = new Controls(session, { joystick, toggle, panel, hint, arena, actionButton });
  controls.reconcile();
  const pointer = (type, id = 1, x = 119, y = 70) => emit(joystick, type, { pointerId: id, clientX: x, clientY: y, button: 0, buttons: type === 'pointerup' ? 0 : 1 });
  return { controls, session, sent, joystick, toggle, window, document, pointer, coarse, arena, actionButton };
}

test('joystick has a quiet center and bounded analog or diagonal movement', () => {
  assert.deepEqual(joystickDirection(3, -3, 50), { x: 0, y: 0 });
  const half = joystickDirection(28, 0, 50);
  assert.equal(half.x, .5);
  const far = joystickDirection(300, 400, 50);
  assert.equal(Math.hypot(far.x, far.y), 1);
  assert.ok(far.x > 0 && far.y > 0);
});

function walker(seat = 0) {
  return { seat, sprite: { setFrame(frame) { this.frame = frame; this.row = Math.floor(frame / 16); } } };
}

test('diagonal lobby prediction keeps one facing and an even stride across server patches', t => {
  const { controls, session, window } = harness(t);
  const state = Object.assign(session.state, { phase: 'lobby', gameId: 'platform', tick: 0 });
  const me = Object.assign(controls.me, { x: 240, y: 144, jumpedAtMs: -1 });
  const character = walker();
  controls.reconcile();
  animateWalker(character, me, state, controls.position(), 0, true, false, controls.direction());
  emit(window, 'keydown', { code: 'KeyD' });
  emit(window, 'keydown', { code: 'KeyS' });
  let server = { ...me };
  // 60 Hz rendering, 30 Hz movement and a rounded position patch every 50 ms.
  const dt = STEP_MS / 2;
  for (let frame = 1; frame <= 120; frame++) {
    controls.update(dt);
    if (frame % 3 === 0) {
      for (const input of controls.pending) {
        server = moveVillage(server, input, STEP_MS, ++state.tick * STEP_MS, false);
        me.lastInputSeq = input.seq;
      }
      Object.assign(me, { x: Math.fround(server.x), y: Math.fround(server.y) });
      controls.reconcile();
    }
    const point = controls.position();
    const distance = Math.hypot(point.x - 240, point.y - 144);
    assert.ok(Math.abs(distance - PLAYER_SPEED * frame * dt / 1000) < .001);
    assert.equal(animateWalker(character, me, state, point, frame * dt, true, false, controls.direction()), 'walk');
    const step = Math.floor((frame - 1) * dt / 110) % 4;
    assert.equal(character.sprite.row, [2, 0, 3, 0][step]);
  }
});

test('slow analog movement animates, holds a diagonal facing and turns immediately along a wall', () => {
  const c = walker(3);
  const state = { phase: 'lobby', round: 0 };
  const point = { x: 200, y: 200 };
  let time = 1000;
  function move(dx, dy) {
    point.x += dx;
    point.y += dy;
    return animateWalker(c, {}, state, point, time += 8, true, false);
  }
  assert.equal(move(0, 0), 'idle');
  for (let frame = 0; frame < 12; frame++) move(-.1, 0);
  assert.equal(c.sprite.row, 14, 'left footstep even at a tenth of a pixel per frame');
  for (let frame = 0; frame < 30; frame++) {
    assert.equal(move(-1, frame % 2 ? .9 : 1.1), 'walk');
    assert.ok(c.sprite.row >= 12 && c.sprite.row <= 15);
  }
  move(0, 1);
  assert.ok(c.sprite.row < 4, 'faces down while sliding along a wall');
  time += 100;
  assert.equal(move(0, 0), 'idle');
  move(0, -1);
  assert.equal(c.sprite.row, 6, 'starts a new upward stride after resting');
});

test('releasing keys and touch faces the viewer through lobby prediction corrections', t => {
  const { controls, session, window, pointer } = harness(t);
  const state = Object.assign(session.state, { phase: 'lobby', gameId: 'platform', tick: 0 });
  const me = Object.assign(controls.me, { x: 240, y: 144, jumpedAtMs: -1 });
  const c = walker(11);
  controls.reconcile();
  const draw = (time) => animateWalker(c, me, state, controls.position(), time, true, false, controls.direction());
  draw(500);
  emit(window, 'keydown', { code: 'KeyD' });
  controls.update(STEP_MS / 2);
  const predicted = controls.position().x;
  assert.equal(draw(517), 'walk');
  assert.equal(c.facing, 'right');
  emit(window, 'keyup', { code: 'KeyD' });
  assert.ok(controls.position().x < predicted, 'a fractional step rolled back on release');
  assert.equal(draw(533), 'idle');
  assert.equal(c.facing, 'down');
  pointer('pointerdown', 1, 70, 21);
  controls.update(STEP_MS);
  assert.equal(draw(567), 'walk');
  assert.equal(c.facing, 'up');
  pointer('pointerup');
  for (const [index, x] of [240, 243, 242, 241].entries()) {
    me.x = x;
    controls.reconcile();
    assert.equal(draw(583 + index * 50), 'idle');
    assert.equal(c.facing, 'down');
    assert.equal(c.sprite.frame % 16, 11);
  }
});

test('village rest keeps a front-facing blink during both halves of a breath', () => {
  const c = walker(), state = { phase: 'lobby', round: 0 };
  for (const [time, row] of [[0, 1], [130, 0], [1300, 48], [2200, 0], [3570, 49], [3700, 48]]) {
    assert.equal(animateWalker(c, {}, state, { x: 100, y: 100 }, time, true, false), 'idle');
    assert.equal(c.sprite.row, row);
  }
  animateWalker(c, { alive: true }, { phase: 'playing', round: 1 }, { x: 100, y: 100 }, 3700, false, false);
  assert.equal(c.sprite.row, 0, 'breathing is specific to the village');
});

test('prediction replays unacknowledged paint and Brink motion including velocity', t => {
  const { controls, session, window } = harness(t);
  const me = session.state.players.me;
  session.state.gameId = 'territory';
  controls.reconcile();
  emit(window, 'keydown', { code: 'KeyD' });
  controls.update(STEP_MS);
  assert.equal(controls.position().x, me.x + PAINT_SPEED * STEP_MS / 1000);
  controls.reconcile();
  assert.equal(controls.position().x, me.x + PAINT_SPEED * STEP_MS / 1000);

  session.state.gameId = 'brink';
  session.state.round++;
  Object.assign(me, { vx: -110, vy: 20 });
  controls.reconcile();
  emit(window, 'keydown', { code: 'KeyD' });
  controls.update(STEP_MS);
  const expected = moveBrink(me, { x: 1 }, STEP_MS);
  assert.deepEqual(controls.position(), expected);
  controls.reconcile();
  assert.deepEqual(controls.position(), expected);
  Object.assign(me, expected, { lastInputSeq: controls.sequence });
  controls.reconcile();
  assert.deepEqual(controls.position(), expected);
});

test('one captured finger controls movement; release outside resets touch and queued input', (t) => {
  const { controls, sent, joystick, pointer } = harness(t);
  pointer('pointerdown');
  assert.ok(joystick.hasPointerCapture(1));
  pointer('pointerdown', 2, 0, 0);
  pointer('pointermove', 2, 0, 0);
  pointer('pointerup', 2);
  assert.deepEqual(controls.direction(), { x: 1, y: 0 });
  pointer('pointermove', 1, 500, 70);
  controls.update(STEP_MS);
  assert.equal(sent.at(-1).type, 'input');
  assert.deepEqual(sent.at(-1).value, { x: 1, y: 0, seq: 1 });
  pointer('pointerup', 1, 500, 70);
  assert.deepEqual(controls.direction(), { x: 0, y: 0 });
  assert.equal(controls.pending.length, 0);
  assert.equal(sent.at(-1).type, 'clearInputs');
  assert.equal(joystick.captures.size, 0);
});

test('hybrid keyboard and touch share the speed limit and release independently', (t) => {
  const { controls, window, pointer } = harness(t);
  emit(window, 'keydown', { code: 'ArrowDown' });
  pointer('pointerdown');
  assert.ok(Math.abs(Math.hypot(...Object.values(controls.direction())) - 1) < 1e-12);
  pointer('pointerup');
  assert.deepEqual(controls.direction(), { x: 0, y: 1 });
  emit(window, 'keyup', { code: 'ArrowDown' });
  assert.deepEqual(controls.direction(), { x: 0, y: 0 });
});

test('pointer cancellation and lost capture never leave a held direction', (t) => {
  const { controls, pointer } = harness(t);
  for (const event of ['pointercancel', 'lostpointercapture']) {
    pointer('pointerdown');
    pointer(event);
    assert.equal(controls.pointerId, null);
    assert.deepEqual(controls.direction(), { x: 0, y: 0 });
  }
});

test('a hybrid device keeps detected touch controls when its pointer capability changes', (t) => {
  const { controls, coarse, toggle } = harness(t);
  coarse.matches = false;
  navigator.maxTouchPoints = 0;
  emit(coarse, 'change');
  assert.equal(controls.touchEnabled, true);
  emit(toggle, 'click');
  coarse.matches = true;
  emit(coarse, 'change');
  assert.equal(controls.touchEnabled, false, 'explicit player preference wins');
});

test('blur, hidden page, page close, rotation, and disabling touch clear every input source', (t) => {
  const { controls, joystick, window, document, toggle, pointer } = harness(t);
  const boundaries = [() => emit(window, 'blur'), () => { document.hidden = true; emit(document, 'visibilitychange'); }, () => emit(window, 'pagehide'), () => emit(window, 'resize'), () => emit(toggle, 'click')];
  for (const boundary of boundaries) {
    emit(window, 'keydown', { code: 'KeyW' });
    pointer('pointerdown');
    controls.update(STEP_MS);
    boundary();
    assert.deepEqual(controls.direction(), { x: 0, y: 0 });
    assert.equal(controls.pending.length, 0);
    assert.equal(joystick.captures.size, 0);
  }
});

test('travelling between playgrounds stops held keys and drags until a fresh press', t => {
  const { controls, session, window, pointer } = harness(t);
  const state = Object.assign(session.state, { phase: 'lobby', mapName: OBSERVATORY, tick: 0 });
  controls.reconcile();
  emit(window, 'keydown', { code: 'ArrowUp' });
  pointer('pointerdown', 1);
  controls.update(STEP_MS);
  assert.ok(controls.direction().x > 0 && controls.direction().y < 0);
  state.mapName = GROVE;
  Object.assign(controls.me, { x: 336, y: 144, windUntilMs: 0 });
  controls.reconcile();
  emit(window, 'keydown', { code: 'ArrowUp', repeat: true });
  pointer('pointermove', 1);
  for (let tick = 0; tick < 20; tick++) controls.update(STEP_MS);
  assert.equal(controls.position().x, 336);
  assert.equal(controls.position().y, 144);
  emit(window, 'keyup', { code: 'ArrowUp' });
  emit(window, 'keydown', { code: 'ArrowUp' });
  pointer('pointerdown', 2);
  assert.ok(controls.direction().x > 0 && controls.direction().y < 0);
});

test('disconnect, elimination, new round, and phase transitions clear all held movement', (t) => {
  const { controls, session, window, pointer } = harness(t);
  const boundaries = [() => { session.connection = 'reconnecting'; }, () => { session.state.players.me.alive = false; }, () => { session.state.round++; }, () => { session.state.phase = 'results'; }];
  for (const boundary of boundaries) {
    session.connection = 'connected';
    session.state.phase = 'playing';
    session.state.players.me.alive = true;
    controls.reconcile();
    emit(window, 'keydown', { code: 'KeyW' });
    pointer('pointerdown');
    controls.update(STEP_MS);
    boundary();
    controls.reconcile();
    assert.deepEqual(controls.direction(), { x: 0, y: 0 });
    assert.equal(controls.pending.length, 0);
    assert.equal(controls.pointerId, null);
  }
});

test('a punch pauses prediction and actions, then resumes held steering on recovery', t => {
  const { controls, session, window, pointer, sent, actionButton } = harness(t);
  for (const gameId of ['territory', 'bites', 'platform']) {
    const state = Object.assign(session.state, { gameId, roundElapsedMs: 1000,
      gameEndsMs: gameId === 'platform' ? 0 : 35000, round: session.state.round + 1 });
    Object.assign(controls.me, { actionAtMs: -10000, stunnedUntilMs: 0 });
    controls.reconcile();
    pointer('pointerdown');
    controls.update(STEP_MS);
    assert.ok(controls.position().x > controls.me.x);
    controls.me.stunnedUntilMs = 1800;
    controls.reconcile();
    const before = sent.length;
    pointer('pointermove', 1, 70, 119);
    emit(window, 'keydown', { code: 'Space' });
    emit(actionButton, 'pointerdown', { button: 0 });
    controls.update(STEP_MS);
    assert.equal(controls.pending.length, 0);
    assert.equal(sent.length, before);
    assert.deepEqual(controls.position(), { x: controls.me.x, y: controls.me.y });
    state.roundElapsedMs = 1800;
    controls.reconcile();
    controls.update(STEP_MS);
    assert.ok(controls.position().y > controls.me.y);
    emit(window, 'keydown', { code: 'Space' });
    emit(window, 'keydown', { code: 'Space', repeat: true });
    assert.deepEqual(sent.slice(before).map(m => m.value.action || m.type), ['input', 'punch']);
  }
});

test('controller combines bounded movement and blocks held buttons after blur, travel and disconnect', t => {
  const { controls, session, window, sent } = harness(t);
  const pad = { connected: true, mapping: 'standard', axes: [0,0], buttons: [{ pressed: false }] };
  navigator.getGamepads = () => [pad];
  Object.assign(session.state, { gameId: 'bites', roundElapsedMs: 1000, gameEndsMs: 35000 });
  Object.assign(controls.me, { actionAtMs: -10000, stunnedUntilMs: 0 });
  controls.update(0);
  emit(window, 'keydown', { code: 'KeyW' });
  pad.axes[0] = 1;
  controls.update(STEP_MS);
  const { x, y } = sent.at(-1).value;
  assert.ok(x > 0 && y < 0 && Math.hypot(x, y) <= 1);
  emit(window, 'blur');
  pad.buttons[0].pressed = true;
  controls.update(STEP_MS);
  emit(window, 'focus');
  controls.update(STEP_MS);
  session.connection = 'reconnecting';
  controls.reconcile();
  session.connection = 'connected';
  controls.reconcile();
  controls.update(STEP_MS);
  session.state.round++;
  controls.reconcile();
  controls.update(STEP_MS);
  assert.deepEqual(controls.direction(), { x: 0, y: 0 });
  assert.equal(sent.some(m => m.type === 'action'), false);
  pad.buttons[0].pressed = false;
  pad.axes[0] = 0;
  controls.update(0);
  pad.buttons[0].pressed = true;
  controls.update(0);
  assert.equal(sent.at(-1).value.action, 'punch');
});

test('controller actions work without movement and respect game-specific bindings', t => {
  const { controls, session, sent } = harness(t);
  const pad = { connected: true, mapping: 'standard', axes: [0,0],
    buttons: Array.from({ length: 17 }, () => ({ pressed: false })) };
  navigator.getGamepads = () => [pad];
  const actions = () => sent.filter(m => m.type === 'action').map(m => m.value.action);
  for (const [gameId, gameStage, key, action] of [
    ['platform', '', 0, 'punch'],
    ['windup', 'winding', 0, 'wind'], ['rocket', 'fueling', 0, 'left'], ['rocket', 'fueling', 1, 'right'],
    ['rocket', 'fueling', 4, null], ['rocket', 'fueling', 5, null],
    ['rope', 'play', 0, 'jump'], ['runner', 'play', 1, 'duck'], ['runner', 'play', 0, 'jump'],
    ['pattern', 'draw', 0, 'finish'],
  ]) {
    Object.assign(session.state, { gameId, gameStage, sessionRound: 1, roundElapsedMs: 1000, ropeHitMs: 1500 });
    Object.assign(controls.me, { id: 'me', jumpedAtMs: -1, duckUntilMs: 0, actionAtMs: -10000 });
    session.state.round++;
    controls.reconcile();
    controls.update(0);
    sent.length = 0;
    pad.buttons[key].pressed = true;
    controls.update(0);
    controls.update(0);
    pad.buttons[key].pressed = false;
    controls.update(0);
    assert.deepEqual(actions(), action ? [action] : [], gameId);
  }
});

test('Wind-up Rally counts only primary pointer presses on Wind! when using mouse, touch or keyboard', t => {
  const { controls, session, sent, window, arena, actionButton } = harness(t);
  Object.assign(session.state, { gameId: 'windup', sessionRound: 1, roundElapsedMs: 1000, gameStage: 'winding' });
  controls.reconcile();
  emit(window, 'keydown', { code: 'Space' });
  emit(window, 'keyup', { code: 'Space' });
  emit(arena, 'pointerdown', { button: 0 });
  emit(actionButton, 'click', { detail: 0 });
  emit(actionButton, 'pointerdown', { button: 2 });
  const actions = () => sent.filter(m => m.type === 'action').map(m => m.value.action);
  assert.deepEqual(actions(), []);
  for (const pointerType of ['touch', 'mouse']) {
    emit(actionButton, 'pointerdown', { pointerType, button: 0 });
    emit(actionButton, 'click', { detail: 1 });
  }
  assert.deepEqual(actions(), ['wind', 'wind']);
});

test('runner uses Up/W and Down/S, ignores Space and repeats, and retains reticle movement', t => {
  const { controls, session, sent, window } = harness(t);
  Object.assign(session.state, { gameId: 'runner', sessionRound: 1, roundElapsedMs: 1000 });
  Object.assign(session.state.players.me, { id: 'me', jumpedAtMs: -1, duckUntilMs: 0, actionAtMs: -10000 });
  controls.reconcile();
  const actions = () => sent.filter(m => m.type === 'action').map(m => m.value.action);
  for (const code of ['ArrowUp', 'KeyW', 'ArrowDown', 'KeyS']) {
    controls.localRunner = null;
    emit(window, 'keydown', { code });
    emit(window, 'keydown', { code, repeat: true });
    emit(window, 'keyup', { code });
  }
  assert.deepEqual(actions(), ['jump', 'jump', 'duck', 'duck']);
  emit(window, 'keydown', { code: 'Space' });
  emit(window, 'keyup', { code: 'Space' });
  assert.equal(actions().length, 4);
  session.state.players.me.alive = false;
  controls.reconcile();
  emit(window, 'keydown', { code: 'ArrowDown' });
  assert.deepEqual(controls.direction(), { x: 0, y: 1 });
  emit(window, 'keydown', { code: 'Space' });
  assert.equal(actions().length, 4);
  emit(window, 'keydown', { code: 'Enter' });
  emit(window, 'keydown', { code: 'Enter' });
  assert.deepEqual(actions().slice(4), ['speed']);
});
