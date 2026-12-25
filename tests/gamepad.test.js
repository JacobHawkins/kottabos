import assert from 'node:assert/strict';
import test from 'node:test';
import { GamepadInput } from '../client/gamepad.js';

function controller(id = 'pad') {
  return {
    id, connected: true, mapping: 'standard', axes: [0, 0],
    buttons: Array.from({ length: 17 }, () => ({ pressed: false })),
  };
}

function neutral(connected = true) {
  return { connected, x: 0, y: 0, pressed: new Set(), held: new Set() };
}

test('missing, blocked and unmapped controllers leave other controls available', () => {
  const pads = [null, { ...controller(), mapping: '' }, { ...controller(), connected: false }];
  for (const read of [() => undefined, () => { throw new Error('denied'); }, () => pads]) {
    assert.deepEqual(new GamepadInput(read).poll(), neutral(false));
  }
});

test('left stick scales from the dead zone and the D-pad takes priority at bounded speed', () => {
  const pad = controller(), input = new GamepadInput(() => [null, pad]);
  pad.axes = [.12, .12];
  assert.deepEqual(input.poll(), neutral());
  pad.axes = [-.6, 0];
  assert.ok(Math.abs(input.poll().x + .5) < 1e-10);
  pad.axes = [1, 1];
  const diagonal = input.poll();
  assert.ok(diagonal.x > 0 && diagonal.y > 0);
  assert.ok(Math.abs(Math.hypot(diagonal.x, diagonal.y) - 1) < 1e-10);
  pad.buttons[12].pressed = pad.buttons[14].pressed = true;
  const upLeft = input.poll();
  assert.deepEqual(upLeft.pressed, new Set([12, 14]));
  assert.ok(upLeft.x < 0 && upLeft.y < 0 && Math.hypot(upLeft.x, upLeft.y) <= 1);
  pad.buttons[12].pressed = pad.buttons[14].pressed = false;
  assert.deepEqual(input.poll(), diagonal);
  pad.axes = [NaN, Infinity];
  assert.deepEqual(input.poll(), neutral());
});

test('activation and reset suppress held input until release, then fire once per press', () => {
  const pad = controller(), input = new GamepadInput(() => [pad]);
  for (let i = 0; i < 2; i++) {
    if (i) input.reset();
    pad.axes = [1, 0];
    pad.buttons[0].pressed = pad.buttons[13].pressed = true;
    assert.deepEqual(input.poll(), neutral());
    pad.buttons[1].pressed = true;
    const fresh = input.poll();
    assert.deepEqual(fresh.pressed, new Set([1]));
    assert.deepEqual(fresh.held, fresh.pressed);
    pad.buttons[0].pressed = pad.buttons[1].pressed = pad.buttons[13].pressed = false;
    assert.deepEqual(input.poll(), neutral());
    pad.axes = [0, .04];
    assert.deepEqual(input.poll(), neutral());
    pad.axes = [1, 0];
    pad.buttons[0].pressed = true;
    assert.deepEqual(input.poll().pressed, new Set([0]));
    assert.deepEqual(input.poll(), { ...neutral(), x: 1, held: new Set([0]) });
  }
});

test('one pad stays active until unplugged and replacement input starts neutral', () => {
  const pad = controller(), other = controller('other');
  const pads = [null, pad], input = new GamepadInput(() => pads);
  assert.deepEqual(input.poll(), neutral());
  pads[0] = other;
  other.axes = [1, 0];
  other.buttons[2].pressed = true;
  pad.axes = [-1, 0];
  assert.equal(input.poll().x, -1);
  pad.connected = false;
  assert.deepEqual(input.poll(), neutral(false));
  assert.deepEqual(input.poll(), neutral());
  other.axes = [0, 0];
  other.buttons[2].pressed = false;
  input.poll();
  other.buttons[2].pressed = true;
  assert.deepEqual(input.poll().pressed, new Set([2]));
  pads[0] = null;
  assert.deepEqual(input.poll(), neutral(false));
  pads[0] = other;
  assert.deepEqual(input.poll(), neutral());
});
