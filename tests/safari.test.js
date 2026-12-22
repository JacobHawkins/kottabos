import test from 'node:test';
import assert from 'node:assert/strict';
import { PlayerState, PartyState } from '../server/state.js';
import { act, createRound, updateRound } from '../server/minigames/safari.js';
import { CENTER, FILM, FRAME, FOCUS, SHUTTER_MS, photoValue, safariAction, safariOptions, subjectX } from '../shared/safari.js';
import { STEP_MS } from '../shared/constants.js';

function start(n = 3) {
  const state = new PartyState({ phase: 'playing', round: 3, gameId: 'safari' });
  const players = Array.from({ length: n }, (_, i) => new PlayerState({ id: String(i), name: 'P' + i }));
  for (const p of players) state.players.set(p.id, p);
  const round = createRound(state);
  const send = (p, fields) => act(state, p, { ...safariAction(state, p, 0), ...fields }, round);
  const step = (dtMs = STEP_MS) => updateRound(state, round, { dtMs });
  function exhaust(...shooters) {
    for (let i = 0; i < FILM; i++) {
      for (const p of shooters) send(p);
      step(700);
    }
  }
  return { state, players, send, step, exhaust };
}

test('the photo includes subjects inside the white frame and doubles the value in the gold strip in either direction', () => {
  for (const power of [-1000, 1000]) {
    const lion = { kind: 'lion', due: 1000, power };
    assert.equal(subjectX(lion, 1000), CENTER);
    assert.equal(photoValue(lion, 1000 - FRAME - 1), 0);
    assert.equal(photoValue(lion, 1000 - FRAME), 5);
    assert.equal(photoValue(lion, 1000 - FOCUS), 10);
    assert.equal(photoValue(lion, 1000 + FOCUS), 10);
    assert.equal(photoValue(lion, 1001 + FOCUS), 5);
    assert.equal(photoValue(lion, 1001 + FRAME), 0);
  }
});

test('a shared crossing rewards simultaneous shots without trusting a claimed score or reusing a frame', () => {
  const { state, players: [a,b], step, send } = start();
  step(500);
  const first = safariAction(state, a, 0);
  assert.deepEqual(safariOptions(state, a), ['Snap']);
  send(a, { points: 10000, at: 0 }); send(b);
  assert.equal(a.lastPhoto, 4);
  assert.equal(a.fieldScore, b.fieldScore);
  assert.equal(a.film, FILM - 1);
  assert.equal(safariAction(state, a, 0), null);
  send(a, { action: 'snap', round: 3, film: FILM - 1 });
  assert.equal(a.film, FILM - 1);
  step(SHUTTER_MS);
  send(a, first);
  assert.equal(a.film, FILM - 1);
  send(a);
  assert.equal(a.film, FILM - 2);
});

test('late spectators, disconnected players, bad film values and wrong roles cannot shoot or call birds', () => {
  const { state, players: [a], send } = start();
  const late = new PlayerState({ id: 'late' });
  state.players.set(late.id, late);
  const snap = safariAction(state, a, 0);
  assert.deepEqual(safariOptions(state, late), []);
  assert.equal(safariAction(state, a, 1), null);
  send(late, snap);
  for (const input of [{ film: -1 }, { film: '8' }, { round: 2 }, { action: 'whistle' }]) send(a, input);
  a.connected = false;
  send(a, snap);
  assert.equal(a.film, FILM);
  assert.equal(late.fieldScore, 0);
  assert.ok(!state.entities.some(e => e.kind === 'bird'));
});

test('out of film, one whistle attracts a rare bird for the other players and reconnecting preserves the cooldown', () => {
  const { state, players: [a,b,c], step, send, exhaust } = start();
  exhaust(a,b);
  assert.equal(a.alive, false);
  assert.deepEqual(safariOptions(state, a), ['Whistle']);
  const score = a.fieldScore;
  const old = safariAction(state, a, 0);
  send(a); send(b);
  const birds = () => state.entities.filter(e => e.kind === 'bird');
  assert.equal(birds().length, 1);
  assert.equal(birds()[0].owner, a.id);
  step(1500);
  send(c);
  assert.equal(photoValue(birds()[0], state.roundElapsedMs), 14);
  assert.equal(c.lastPhoto, state.entities.reduce((total, e) => total + photoValue(e, state.roundElapsedMs), 0));
  a.connected = false;
  step(2000);
  a.connected = true;
  assert.equal(birds().length, 0);
  assert.equal(safariAction(state, a, 0), null);
  step(1500);
  send(a, old);
  assert.equal(birds().length, 0);
  send(a);
  assert.equal(birds().length, 1);
  assert.equal(a.film, 0);
  assert.equal(a.fieldScore, score);
});

test('all film spent finishes early by photo points, and an idle twelve-person round times out once', () => {
  const quick = start(2);
  quick.exhaust(...quick.players);
  const result = quick.step();
  assert.ok(quick.state.roundElapsedMs < 6000);
  assert.equal(result.winnerIds.length, 2);
  assert.equal(quick.step(), result);

  const { state, players: [a,b], send, step } = start(12);
  b.connected = false;
  step(500); send(a);
  let outcome;
  for (let i = 0; i < 1210 && !outcome; i++) {
    outcome = step();
    assert.ok(state.entities.length <= 3);
  }
  assert.equal(state.roundElapsedMs, 40000);
  assert.equal(outcome.pointsByPlayer[a.id], 12);
  assert.equal(outcome.pointsByPlayer[b.id], 1);
  assert.equal(step(), outcome);
});
