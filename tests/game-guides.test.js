import test from 'node:test';
import assert from 'node:assert/strict';
import { GAME_CHOICES } from '../shared/party.js';
import { gameGuide, guideDescription } from '../client/game-guides.js';

test('every game has the same goal on both devices and describes each illustrated action', () => {
  for (const id of GAME_CHOICES) {
    const desktop = gameGuide(id, false);
    const phone = gameGuide(id, true);
    assert.ok(desktop.goal && desktop.steps.length, id);
    assert.equal(phone.goal, desktop.goal, id);
    assert.equal(phone.steps.length, desktop.steps.length, id);
    for (const touch of [true, false]) {
      const description = guideDescription(id, touch);
      for (const [input, action] of gameGuide(id, touch).steps) {
        assert.ok(input.label && description.includes(input.label), id);
        assert.ok(action && description.includes(action), id);
      }
      if (touch) assert.doesNotMatch(description, /\b(WASD|Space|Enter|arrow keys?|click)\b/i, id);
      else assert.doesNotMatch(description, /joystick|\btap\b/i, id);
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
