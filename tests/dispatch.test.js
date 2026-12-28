import test from 'node:test';
import assert from 'node:assert/strict';
import { PartyState, PlayerState } from '../server/state.js';
import { games } from '../server/minigames/index.js';
import { action as command, aligned, approaching, assignment, trainAt } from '../shared/railway.js';
import { action as investigate, clues, traits } from '../shared/critters.js';

function setup(gameId, count) {
  const state = new PartyState({ gameId, phase: 'playing', round: 1 });
  const players = Array.from({ length: count }, (_, i) => new PlayerState({ id: String(i) }));
  for (const p of players) state.players.set(p.id, p);
  const game = games[gameId], round = game.createRound(state);
  const step = dtMs => game.updateRound(state, round, { dtMs });
  const act = (p, input) => game.act(state, p, input, round);
  return { state, players, act, step, round };
}

function solve({ state, players, act, step }, wrong = false) {
  const active = players.filter(p => p.connected && state.players.has(p.id));
  const c = state.critters;
  for (const p of active) act(p, investigate(state, p, 0));
  const possible = clues(c.evidence);
  const matches = c.suspects.map(code => traits(code).every((v, i) => possible[i].includes(v)));
  assert.equal(matches.filter(Boolean).length, 1);
  const target = matches.indexOf(!wrong);
  step(3500);
  for (const p of active) {
    act(p, investigate(state, p, 1, target));
    act(p, investigate(state, p, 2));
    act(p, investigate(state, p, 3));
  }
  return step(1600);
}

function dispatch({ state, players, act, step }, skip, brakes = true) {
  let result;
  while (!result) {
    const r = state.railway;
    for (const p of players) {
      if (!p.connected || p === skip) continue;
      const mine = assignment(r, p.id);
      if (!mine || state.roundElapsedMs < r.start + 720) continue;
      const { train, i } = mine;
      if (!aligned(train, i)) act(p, command(state, p, 0));
      else if (brakes && approaching(r, train, state.roundElapsedMs)) act(p, command(state, p, 1));
    }
    result = step(200);
  }
  return result;
}

for (const n of [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) {
  test('a unique thief and a unanimous arrest through five cases for ' + n, () => {
    const party = setup('critters', n);
    for (let i = 0; i < 5; i++) {
      const { state } = party;
      assert.equal(state.critters.evidence, 0);
      assert.equal(state.team.done, i);
      const result = solve(party);
      if (i === 4) assert.deepEqual(Object.values(result.pointsByPlayer), Array(n).fill(3));
      else assert.equal(result, null);
    }
  });
  test('matching signals and braking complete five routes for ' + n, () => {
    const party = setup('railway', n);
    const result = dispatch(party);
    assert.deepEqual(Object.values(result.pointsByPlayer), Array(n).fill(3));
    assert.equal(party.state.team.done, 5);
    assert.equal(party.state.team.lives, 3);
    assert.ok(party.state.roundElapsedMs > 35000);
  });
}

test('a mark is public but cannot authorize an arrest, wrong arrests and stale commands', () => {
  const party = setup('critters', 2);
  const { state, players: [a, b], act, step } = party;
  const vote = investigate(state, a, 3);
  act(a, investigate(state, a, 2));
  assert.equal(state.critters.detectives[0].mark, 0);
  act(a, vote);
  act(b, { ...vote, suspect: 125 });
  step(3000);
  assert.equal(state.gameStage, 'search');
  act(a, vote);
  solve(party, true);
  assert.equal(state.team.lives, 2);
  act(b, vote);
  assert.equal(state.critters.detectives[1].vote, -1);
  solve(party, true);
  assert.equal(solve(party, true).reason, 'wrong-arrest');
});

test('private testimony can be covered and the missing detective can return for later cases', () => {
  const party = setup('critters', 3);
  const { state, players, step } = party;
  players[0].connected = false;
  step(300);
  assert.equal(state.critters.evidence, 0);
  solve(party);
  players[0].connected = true;
  for (let i = 0; i < 4; i++) solve(party);
  assert.equal(state.team.done, 5);
  assert.equal(step(200).pointsByPlayer['0'], 3);
});

test('three accidents from ignoring a lever or crossing lose the round', () => {
  const trip = setup('railway', 2);
  assert.equal(dispatch(trip, trip.players[1]).reason, 'derailed');
  const crossing = setup('railway', 5);
  assert.equal(dispatch(crossing, null, false).reason, 'derailed');
  assert.equal(crossing.state.team.done, 1);
});

test('neither partner can identify a thief from their own clue or commit before sharing', () => {
  const { state, players, act, step, round } = setup('critters', 2);
  for (const p of players) {
    const facts = clues(round.clues.get(p.id));
    assert.ok(state.critters.suspects.filter(code => traits(code).every((v, i) => facts[i].includes(v))).length >= 2);
    act(p, investigate(state, p, 3));
  }
  step(600);
  assert.equal(state.gameStage, 'search');
  assert.equal(state.team.lives, 3);
  assert.equal(step(60000).reason, 'time-limit');
});

test('a prepared line survives a dispatcher drop and rejoin without losing the approach', () => {
  const trip = setup('railway', 3);
  const { state, players, act, step } = trip;
  players.forEach(p => act(p, command(state, p, 0)));
  step(8400);
  players[2].connected = false;
  step(1000);
  assert.equal(state.team.done, 1);
  step(500);
  players[2].connected = true;
  step(150);
  assert.equal(state.railway.trip, 2);
  assert.equal(dispatch(trip).reason, 'cleared');
});

test('a dispatcher can flag a colleague but cannot operate their switch, and regrouping rejects stale inputs', () => {
  const trip = setup('railway', 3);
  const { state, players: [a, b, c], step, act } = trip;
  const r = state.railway, train = r.trains[0];
  const input = command(state, a, 0);
  act(a, command(state, a, 2));
  assert.ok(train.switches[1].flaggedUntil > 0);
  step(300);
  act(a, input);
  assert.ok(aligned(train, 0) && !aligned(train, 1));
  assert.ok(trainAt(r, train, state.roundElapsedMs) > 0);
  c.connected = false;
  step(100);
  act(a, input);
  assert.ok(!aligned(state.railway.trains[0], assignment(state.railway, a.id).i));
  assert.equal(state.railway.trains[0].switches.length, 2);
  assert.equal(dispatch(trip).pointsByPlayer[c.id], 3);
  assert.ok(b.connected);
});
