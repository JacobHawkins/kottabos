import test from 'node:test';
import assert from 'node:assert/strict';
import { PartyState, PlayerState } from '../server/state.js';
import { games } from '../server/minigames/index.js';
import { PLAYER_COLORS, MAX_PLAYERS, STEP_MS } from '../shared/constants.js';
import { WIND_MS, RELEASE_MS, RUN_JUMP_MS, WIND_BURST, WIND_PER_SECOND, windTrackY, runnerObstacleX, runnerCue, RUNNER_X } from '../shared/arcade.js';
import { entity } from '../server/minigames/arcade-common.js';

function setup(id, count = 3) {
  const state = new PartyState({ gameId: id, phase: 'playing', round: 5, sessionRound: 1 });
  const players = Array.from({ length: count }, (_, i) => new PlayerState({ id: String(i), name: `Player ${i}`, color: PLAYER_COLORS[i] }));
  for (const p of players) state.players.set(p.id, p);
  const round = games[id].createRound(state);
  const step = (ms = 34, inputs = new Map()) => games[id].updateRound(state, round, { dtMs: ms, inputs });
  const action = (p, action, extra = {}) => games[id].act?.(state, p, { action, round: state.round, ...extra }, round);
  return { state, round, players, step, action };
}

for (const id of ['windup', 'runner']) {
  test(`${id}: twelve distinct participants, late joins, action roles and bounded ending`, () => {
    const { state, round, players, step, action } = setup(id, MAX_PLAYERS);
    assert.equal(new Set(players.map(p => `${p.x}:${p.y}`)).size, MAX_PLAYERS);
    const late = new PlayerState({ id: 'late' }); state.players.set(late.id, late);
    for (const p of [late, players[0]]) {
      const before = JSON.stringify(p.toJSON());
      for (const name of ['wind', 'jump', 'duck', 'speed']) action(p, name, { round: -1 });
      assert.equal(JSON.stringify(p.toJSON()), before);
    }
    players[0].connected = false;
    const before = JSON.stringify(players[0].toJSON());
    for (const name of ['wind', 'jump', 'duck', 'speed']) action(players[0], name);
    assert.equal(JSON.stringify(players[0].toJSON()), before);
    let outcome;
    for (let i = 0; i < 2400 && !outcome; i++) outcome = step();
    assert.ok(outcome, 'game terminates even with idle or disconnected players');
    assert.ok(!outcome.winnerIds.includes('late'));
    assert.equal(step(5000), outcome, 'outcome is immutable');
    assert.ok(players.every(p => p.score === 0), 'only the party layer awards scores');
    assert.ok(round.participantIds.length === MAX_PLAYERS);
  });
}

test('wind-up counts distinct taps, freezes at the deadline and awards points in distance order', () => {
  const { state, players: [a, b, c], step, action } = setup('windup');
  action(a, 'wind'); action(a, 'wind'); action(a, 'wind', { charge: 9999 });
  assert.equal(a.charge, 3);
  step(80); action(a, 'wind'); action(b, 'wind');
  assert.equal(a.charge, 4);
  a.connected = false;
  step(WIND_MS - 80); action(b, 'wind');
  assert.equal(state.gameStage, 'racing'); assert.equal(b.charge, 1);
  step(RELEASE_MS / 2);
  assert.ok(a.distance > b.distance && b.distance > c.distance);
  const outcome = step(RELEASE_MS / 2);
  assert.equal(a.distance, 40); assert.equal(b.distance, 10);
  assert.deepEqual(outcome.pointsByPlayer, { [a.id]: 3, [b.id]: 2, [c.id]: 1 });
});

test('runner jump and duck clear the matching hazards and three dings unlock speed shots', () => {
  const { state, round, players: [a, b, c], step, action } = setup('runner');
  for (const lane of round.lanes.values()) lane.spawnAtMs = Infinity;
  function obstacle(kind) {
    for (const owner of round.participantIds) entity(state, round, { owner, kind, due: state.roundElapsedMs + 200, power: 2000 });
  }
  obstacle('hurdle'); action(a, 'jump'); action(b, 'duck');
  step(200);
  assert.equal(a.hits, 0); assert.equal(b.hits, 1); assert.equal(c.hits, 1);
  step(RUN_JUMP_MS);
  obstacle('bar'); action(a, 'duck'); action(b, 'jump'); step(200);
  assert.equal(a.hits, 0); assert.equal(b.hits, 2);
  step(700); obstacle('hurdle'); action(a, 'jump'); action(c, 'jump'); step(200);
  assert.equal(b.alive, false); assert.equal(c.alive, true);
  step(600);
  b.x = a.x; b.y = a.y;
  action(b, 'stun');
  assert.equal(a.stunnedUntilMs, 0);
  action(b, 'speed');
  assert.equal(a.runSpeed, 1.5);
  action(a, 'jump');
  assert.equal(a.jumpedAtMs, state.roundElapsedMs, 'speed does not lock controls');
});

test('unboosted obstacles approach faster and more often while alternating actions stay playable to the buzzer', () => {
  const { state, round, players, step, action } = setup('runner', 2);
  let index = 0, lastAction;
  round.pick = () => index++ % 2;
  const spawns = [];
  let result;
  for (let tick = 0; tick < 2300 && !result; tick++) {
    result = step(STEP_MS);
    const now = state.roundElapsedMs;
    const hazards = state.entities.filter(e => e.owner === players[0].id);
    const newest = hazards.at(-1);
    if (newest && newest.id !== spawns.at(-1)?.id) spawns.push({ id: newest.id, at: now, travel: newest.power });
    const next = hazards.find(e => e.due > now);
    if (next && next.due - now <= 300 && next.id !== lastAction) {
      lastAction = next.id;
      for (const p of players) action(p, next.kind === 'hurdle' ? 'jump' : 'duck');
    }
  }
  assert.equal(result.reason, 'time-limit');
  assert.ok(players.every(p => p.hits === 0));
  assert.ok(spawns[0].travel > 2450);
  assert.ok(spawns.find(e => e.at >= 30_000).travel <= 1900);
  assert.equal(spawns.at(-1).travel, 1100);
  assert.ok(spawns[1].at - spawns[0].at > 1550);
  assert.ok(spawns.at(-1).at - spawns.at(-2).at < 780);
});

test('speed shots accelerate only the targeted lane, preserving positions and advancing cues and collisions together', () => {
  const { state, round, players: [a, b, c], step, action } = setup('runner');
  b.alive = false;
  round.pick = () => 1;
  step(700);
  step(900);
  const first = state.entities.find(e => e.owner === a.id);
  const other = state.entities.find(e => e.owner === c.id);
  const originalDue = first.due;
  const x = runnerObstacleX(first, state.roundElapsedMs);
  b.x = a.x; b.y = a.y;
  action(b, 'speed', { target: c.id, speed: 100 });
  assert.equal(c.runSpeed, 1);
  assert.equal(other.due, originalDue);
  assert.ok(first.due < originalDue);
  assert.ok(Math.abs(runnerObstacleX(first, state.roundElapsedMs) - x) < 1e-8);
  step(first.due - state.roundElapsedMs - 400);
  assert.match(runnerCue(state, state.roundElapsedMs, a), /NOW!/);
  assert.doesNotMatch(runnerCue(state, state.roundElapsedMs, c), /NOW!/);
  assert.equal(state.entities.filter(e => e.owner === a.id).length, 2, 'next obstacle arrives sooner');
  assert.equal(state.entities.filter(e => e.owner === c.id).length, 1);
  a.connected = false;
  step(401);
  assert.equal(a.hits, 1, 'accelerated hazard hits a disconnected runner');
  assert.equal(c.hits, 0);
  step(originalDue - state.roundElapsedMs + 1);
  assert.equal(a.hits, 1);
  assert.equal(c.hits, 1);
});

test('speed shots respect range, role, cooldown, target protection and a 3× cap', () => {
  const { round, players: [a, b, c, d], step, action } = setup('runner', 4);
  for (const lane of round.lanes.values()) lane.spawnAtMs = Infinity;
  b.alive = d.alive = false;
  action(a, 'speed');
  action(b, 'speed');
  b.y = d.y = a.y;
  action(b, 'speed');
  assert.equal(a.runSpeed, 1, 'living players cannot fire and misses use the cooldown');
  step(1800);
  action(b, 'speed');
  action(d, 'speed');
  assert.equal(a.runSpeed, 1.5);
  b.y = c.y;
  action(b, 'speed');
  assert.equal(c.runSpeed, 1, 'cannot immediately shoot another player');
  b.y = a.y;
  for (const expected of [2, 2.5, 3, 3]) {
    step(2000);
    action(b, 'speed');
    assert.equal(a.runSpeed, expected);
  }
});

test('wind-up accepts rapid distinct taps and network bursts, but bounds sustained flooding', () => {
  const { state, players: [a], step, action } = setup('windup');
  for (let i = 0; i < WIND_BURST + 1000; i++) action(a, 'wind');
  assert.equal(a.charge, WIND_BURST);
  step(100); action(a, 'wind'); action(a, 'wind'); action(a, 'wind'); action(a, 'wind');
  assert.equal(a.charge, WIND_BURST + 3);
  for (let ms = 100; ms < WIND_MS; ms += 50) {
    step(50);
    for (let i = 0; i < 100; i++) action(a, 'wind');
  }
  assert.ok(a.charge <= WIND_BURST + WIND_MS / 1000 * WIND_PER_SECOND);
  const finalCharge = a.charge;
  action(a, 'wind'); assert.equal(a.charge, finalCharge);
  step(RELEASE_MS);
  assert.ok(a.x <= 600);
  assert.equal(a.y, windTrackY(a.x, a.lane, 3));
  assert.equal(state.gameStage, 'racing');
});

test('toy hills rise and fall while staying in separate lanes for twelve players', () => {
  const { players, step, action } = setup('windup', 12);
  for (const p of players) for (let i = 0; i < 8; i++) action(p, 'wind');
  step(WIND_MS + RELEASE_MS / 3);
  for (const p of players) {
    assert.equal(p.y, windTrackY(p.x, p.lane, 12));
    assert.ok(Math.abs(p.y - p.lane) <= 448 / 12 / 4);
  }
  assert.ok(windTrackY(80, 200, 2) > 200);
  assert.ok(windTrackY(180, 200, 2) < 200);
});

test('runner obstacles cross the feet at contact, remain visible afterward, and ding only once', () => {
  const { state, round, players: [a], step } = setup('runner');
  for (const lane of round.lanes.values()) lane.spawnAtMs = Infinity;
  const e = entity(state, round, { owner: a.id, kind: 'hurdle', due: 1000, power: 2000 });
  assert.ok(runnerObstacleX(e, 900) > RUNNER_X);
  assert.equal(runnerObstacleX(e, 1000), a.x);
  assert.ok(runnerObstacleX(e, 1100) < RUNNER_X);
  step(1000);
  assert.equal(a.hits, 1);
  assert.ok(state.entities.includes(e));
  step(100); assert.equal(a.hits, 1);
  step(200); assert.equal(a.hits, 1);
  assert.equal(state.entities.length, 0);
});

test('removed game ids cannot be selected or instantiated', async () => {
  const { MINIGAMES } = await import('../shared/party.js');
  assert.deepEqual(Object.keys(MINIGAMES), Object.keys(games));
});

test('departing racers do not change the distance scale or hills under remaining toys', () => {
  const { state, players: [a, b], step, action } = setup('windup');
  for (let n = 0; n < 8; n++) action(a, 'wind');
  action(b, 'wind');
  step(WIND_MS + 1000);
  const x = b.x, y = b.y;
  state.players.delete(a.id);
  step(0);
  assert.equal(b.x, x);
  assert.equal(b.y, y);
  assert.equal(state.laneCount, 3);
});
