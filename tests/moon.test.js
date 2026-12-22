import test from 'node:test';
import assert from 'node:assert/strict';
import { MOON, ORBITS, PLANET, flyShip, inRing, moonAction, moonOptions } from '../shared/moon.js';
import { PartyState, PlayerState } from '../server/state.js';
import { act, createRound, updateRound } from '../server/minigames/moon.js';

function setup(n = 2) {
  const state = new PartyState({ phase: 'playing', gameId: 'moon', round: 4 });
  const players = Array.from({ length: n }, (_, i) => new PlayerState({ id: String(i), name: 'Pilot ' + i }));
  players.forEach(p => state.players.set(p.id, p));
  const round = createRound(state);
  const tick = dtMs => updateRound(state, round, { dtMs });
  const send = (p, input) => act(state, p, { action: 'aim', launch: state.moonLaunch, round: 4, ...input }, round);
  return { state, round, players, send, tick };
}

test('a full sky holds twelve ships, synchronized launches, and only bounded same-launch actions', () => {
  const { state, players, send, tick } = setup(12);
  assert.equal(new Set(players.map(p => p.x + ',' + p.y)).size, 12);
  assert.ok(players.every(p => p.hearts === 2 && p.alive && inRing(p)));
  const [a, b] = players;
  for (const bad of [{ x: 1, y: 1 }, { x: null, y: 1 }, { x: Infinity, y: 0 }, { x: .2, y: .5, launch: 0 },
    { x: .1, y: .3, round: 3 }, { x: 0, y: .1, action: 'orbit' }]) assert.equal(send(a, bad), false);
  state.phase = 'countdown';
  assert.equal(send(a, { x: .1, y: .2 }), false);
  state.phase = 'playing';
  const late = new PlayerState({ id: 'late' });
  state.players.set(late.id, late);
  assert.equal(send(late, { x: 0, y: 0 }), false);
  assert.ok(send(a, { x: -.2, y: -.4 }));
  assert.ok(send(a, { x: .3, y: -.4 }));
  assert.ok(send(b, { x: 0, y: 1 }));
  tick(MOON.aimMs - 1);
  assert.equal(a.vx + b.vy, 0);
  tick(1);
  assert.deepEqual([a.vx, a.vy, b.vy], [.3 * MOON.speed, -.4 * MOON.speed, MOON.speed]);
  assert.equal(send(b, { x: .8, y: 0 }), false);
  assert.equal(state.gameStage, 'flight');
});

test('gravity bends the same partial preview and authoritative path, and moving the moon changes it', () => {
  const { state, players: [p], send, tick } = setup();
  const shot = { x: .36, y: -.55 };
  send(p, shot);
  const preview = { x: p.x, y: p.y, vx: shot.x * MOON.speed, vy: shot.y * MOON.speed };
  const other = { ...preview };
  flyShip(preview, state.moonOrbit, 800);
  flyShip(other, 2, 800);
  assert.ok(Math.abs(preview.x - other.x) > .5);
  assert.ok(Math.abs(preview.y - p.y - shot.y * MOON.speed * .8) > 5);
  tick(MOON.aimMs + 800);
  assert.ok(Math.hypot(p.x - preview.x, p.y - preview.y) < .01);
  for (const body of [PLANET, ORBITS[state.moonOrbit]]) {
    assert.ok(Math.hypot(p.x - body.x, p.y - body.y) >= body.r);
  }
});

test('a disconnected ship still flies, collects, loses a shield at landing, and retains its stars', () => {
  const { state, players: [a, b], send, tick } = setup();
  assert.ok(send(a, { x: 0, y: 1 }));
  a.connected = false;
  tick(MOON.aimMs + MOON.flightMs - 1);
  assert.equal(inRing(a), false);
  assert.equal(a.hearts, 2);
  assert.equal(a.fieldScore, 1);
  tick(1);
  assert.equal(a.hearts, 1);
  assert.ok(inRing(a));
  assert.equal(send(a, { x: 0, y: 1 }), false);
  a.connected = true;
  send(a, { x: 0, y: 1 });
  tick(MOON.aimMs + MOON.flightMs);
  assert.equal(state.gameStage, 'orbit');
  assert.equal(a.alive, false);
  assert.equal(b.alive, true);
  assert.equal(a.fieldScore, 1);
  const result = tick(100000);
  assert.equal(state.moonLaunch, 8);
  assert.equal(state.roundElapsedMs, 72800);
  assert.deepEqual(result.winnerIds, [a.id]);
  assert.deepEqual(result.pointsByPlayer, { 0: 2, 1: 1 });
  assert.equal(tick(10), result);
});

test('only the current eliminated pilot can reposition the shared moon before aiming, then control rotates', () => {
  const { state, players: [a, b, c], send, tick } = setup(3);
  for (let i = 0; i < 2; i++) {
    send(a, { x: 0, y: 1 });
    send(b, { x: 1, y: 0 });
    tick(7000);
  }
  assert.equal(state.moonPilotId, a.id);
  assert.deepEqual(moonOptions(state, a), ['West', 'North', 'East']);
  assert.equal(moonAction(state, b, 0), null);
  assert.equal(moonAction(state, a, 3), null);
  const input = moonAction(state, a, 2);
  assert.equal(send(c, input), false);
  assert.ok(send(a, input));
  assert.equal(state.moonOrbit, 2);
  tick(MOON.orbitMs);
  assert.equal(state.gameStage, 'aim');
  assert.equal(send(a, { ...input, orbit: 0 }), false);
  tick(MOON.aimMs);
  assert.equal(send(a, { ...input, orbit: 1 }), false);
  assert.equal(state.moonOrbit, 2);
  tick(MOON.flightMs);
  assert.equal(state.moonPilotId, b.id);
  assert.equal(send(b, input), false, 'stale orbit selection');
});

test('both ships going out ends the round early and still ranks by stars', () => {
  const { state, players: [a, b], send, tick } = setup();
  const play = () => {
    send(a, { x: 0, y: 1 });
    send(b, { x: 0, y: -1 });
    return tick(7000);
  };
  play();
  const result = play();
  assert.equal(state.moonLaunch, 2);
  assert.ok(!a.alive && !b.alive);
  assert.equal(result.metricsByPlayer[a.id].value, a.fieldScore);
  assert.equal(result.metricsByPlayer[b.id].value, b.fieldScore);
});
