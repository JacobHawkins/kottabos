import test from 'node:test';
import assert from 'node:assert/strict';
import { GAME_CHOICES, GAME_CATEGORIES, isCoop } from '../shared/party.js';
import { winningChoice } from '../server/voting.js';

test('ballots resolve empty, plurality and tied choices, including the last tied option', () => {
  assert.deepEqual(GAME_CHOICES, ['platform', 'rope', 'windup', 'runner', 'pattern', 'rocket', 'maze',
    'territory', 'bites', 'brink', 'fuse', 'ferry', 'heist', 'stack', 'echo', 'dive', 'patch', 'safari',
    'ghosts', 'switches', 'bakery', 'meteors', 'moving', 'critters', 'pantry', 'railway', 'knight', 'gap', 'flock', 'sender']);
  assert.deepEqual(Object.keys(GAME_CATEGORIES['Free-for-all']), GAME_CHOICES.slice(0, 18));
  assert.deepEqual(GAME_CHOICES.filter(isCoop), GAME_CHOICES.slice(18));
  const ballots = (...votes) => votes.map(vote => ({ vote }));
  assert.equal(winningChoice(ballots('', '9'), GAME_CHOICES), null);
  assert.equal(winningChoice(ballots(), GAME_CHOICES), null);
  assert.equal(winningChoice(ballots('platform', 'platform', 'invalid', 'rope'), GAME_CHOICES), 'platform');
  for (const [draw, expected] of [[0, 'platform'], [1, 'meteors']]) {
    assert.equal(winningChoice(ballots('meteors', 'platform'), GAME_CHOICES, n => {
      assert.equal(n, 2);
      return draw;
    }), expected);
  }
});
