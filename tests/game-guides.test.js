import test from 'node:test';
import assert from 'node:assert/strict';
import { GAME_CHOICES } from '../shared/party.js';
import { gameGuide, guideDescription } from '../client/game-guides.js';

test('every game has the same goal and describes each action on keyboard, touch and controller', () => {
  for (const id of GAME_CHOICES) {
    const desktop = gameGuide(id, false);
    const phone = gameGuide(id, true);
    assert.ok(desktop.goal && desktop.steps.length, id);
    assert.equal(phone.goal, desktop.goal, id);
    assert.equal(phone.steps.length, desktop.steps.length, id);
    for (const device of ['keyboard', 'touch', 'gamepad']) {
      const description = guideDescription(id, device);
      const guide = gameGuide(id, device);
      assert.equal(guide.goal, desktop.goal);
      assert.equal(guide.steps.length, desktop.steps.length);
      for (const [input, action] of guide.steps) {
        if (device === 'gamepad') assert.equal(input.type, 'gamepad', id);
        assert.ok(input.label && description.includes(input.label), id);
        assert.ok(action && description.includes(action), id);
      }
      if (device !== 'keyboard') assert.doesNotMatch(description, /\b(WASD|Space|Enter|arrow keys?|click)\b/i, id);
      if (device !== 'touch') assert.doesNotMatch(description, /joystick|\btap\b/i, id);
    }
  }
});

test('guides cover pointer-only play, timed moves, alternate roles and co-op', () => {
  assert.match(guideDescription('windup', false), /Click Wind!/);
  assert.match(guideDescription('windup', true), /Tap Wind!/);
  const runner = guideDescription('runner', false);
  assert.match(runner, /W or Up arrow/);
  assert.match(runner, /S or Down arrow/);
  assert.match(runner, /Once out.*Enter/);
  assert.doesNotMatch(runner, /Space/);
  assert.match(guideDescription('runner', true), /Tap Jump.*Tap Duck.*Tap Speed up/);
  assert.match(guideDescription('ghosts', true), /joystick.*teammate/);
});

test('Rocket uses the bottom and right face buttons, and Echo matches the tree labels', () => {
  const inputs = (id, device) => gameGuide(id, device).steps.map(([input]) => input.names);
  assert.deepEqual(inputs('rocket', 'gamepad'), [['A'], ['B']]);
  assert.deepEqual(inputs('rocket', 'keyboard'), [['A', '←'], ['D', '→']]);
  assert.deepEqual(inputs('rocket', 'touch'), [['Left'], ['Right']]);
  const fruit = ['A', 'B', 'X', 'Y'];
  assert.deepEqual(inputs('echo', 'gamepad'), [fruit, fruit]);
  assert.match(guideDescription('echo', 'gamepad'), /above the lit trees/);
  assert.deepEqual(inputs('patch', 'gamepad')[0], ['LB', 'RB']);
});
