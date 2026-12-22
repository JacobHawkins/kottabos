import test from 'node:test';
import assert from 'node:assert/strict';
import { GAME_CHOICES } from '../shared/party.js';
import { winningChoice } from '../server/voting.js';

test('ballots resolve empty, plurality and tied choices, including the last tied option', () => {
  assert.deepEqual(GAME_CHOICES, ['platform', 'rope', 'windup', 'runner', 'pattern', 'rocket', 'maze',
    'territory', 'bites', 'brink', 'fuse', 'ferry', 'heist', 'stack', 'echo', 'moon', 'dive', 'patch', 'safari', 'pinball']);
  const ballots = (...votes) => votes.map(vote => ({ vote }));
  assert.equal(winningChoice(ballots('', '9'), GAME_CHOICES, 'platform'), 'platform');
  assert.equal(winningChoice(ballots(), GAME_CHOICES, 'rope'), 'rope');
  assert.equal(winningChoice(ballots('platform', 'platform', 'invalid', 'rope'), GAME_CHOICES, 'platform'), 'platform');
  for (const [draw, expected] of [[0, 'platform'], [1, 'pinball']]) {
    assert.equal(winningChoice(ballots('pinball', 'platform'), GAME_CHOICES, 'rope', n => {
      assert.equal(n, 2);
      return draw;
    }), expected);
  }
});
