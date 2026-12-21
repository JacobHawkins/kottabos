import test from 'node:test';
import assert from 'node:assert/strict';
import { PartyState, PlayerState } from '../server/state.js';
import { openVillage, placeInLobby, updateVillage } from '../server/lobby.js';
import { BALL_RADIUS, GATE, HOUSES, PLATES, SPRINGS, VILLAGE, inside, moveVillage } from '../shared/lobby.js';
import { MAX_PLAYERS, PLAYER_RADIUS, STEP_MS } from '../shared/constants.js';

function setup(count = 2) {
  const state = new PartyState();
  const village = openVillage(state);
  const players = Array.from({ length: count }, (_, index) => {
    const player = new PlayerState({ id: String(index) });
    placeInLobby(player, index);
    state.players.set(player.id, player);
    return player;
  });
  function step(ticks = 1, input) {
    for (let i = 0; i < ticks; i++) {
      state.tick++;
      updateVillage(state, village, new Map([['0', input]]));
    }
  }
  return { state, players, step };
}

test('the village fits a full party, blocks houses and predicts spring jumps', () => {
  const { state, players, step } = setup(MAX_PLAYERS);
  for (const p of players) {
    assert.ok(players.every(other => p === other || Math.hypot(p.x - other.x, p.y - other.y) > 50));
    assert.ok(!HOUSES.some(box => inside(p, box, PLAYER_RADIUS)));
  }
  const hero = players[0];
  Object.assign(hero, { x: 90, y: 125 });
  step(20, { y: -1 });
  assert.equal(hero.y, 96 + PLAYER_RADIUS);
  Object.assign(hero, SPRINGS[0]);
  const prediction = moveVillage(hero, {}, STEP_MS, (state.tick + 1) * STEP_MS, false);
  step();
  assert.equal(hero.jumpedAtMs, prediction.jumpedAtMs);
  assert.equal(hero.y, prediction.y);
  step(20);
  assert.ok(hero.y < SPRINGS[0].y - 100);
});

test('a kick rolls beyond contact, bounces, and a stranded ball resets', () => {
  const { state, players: [player], step } = setup();
  Object.assign(player, { x: state.ball.x - 28, y: state.ball.y });
  step(1, { x: 1 });
  const kick = state.ball.vx;
  assert.ok(kick > 300);
  step();
  assert.ok(state.ball.vx > 0 && state.ball.vx < kick);
  state.ball.x = VILLAGE.width - BALL_RADIUS - 2;
  step();
  assert.ok(state.ball.vx < 0);
  Object.assign(player, { x: 140 });
  Object.assign(state.ball, { x: BALL_RADIUS, vx: 0 });
  step(95);
  assert.deepEqual(state.ball.toJSON(), { x: 384, y: 240, vx: 0, vy: 0 });
});

test('both plates open the gate together and keep it clear through recovery', () => {
  const { state, players: [a, b], step } = setup();
  Object.assign(a, PLATES[0]);
  step();
  assert.equal(state.plates, 1);
  assert.equal(state.gateOpen, false);
  Object.assign(b, PLATES[1]);
  step();
  assert.equal(state.plates, 3);
  assert.equal(state.gateOpen, true);
  Object.assign(a, { x: GATE.x + 70, y: GATE.y, connected: false });
  step(200);
  assert.equal(state.gateOpen, true);
  Object.assign(a, { y: 180, connected: true });
  step();
  assert.equal(state.gateOpen, false);
  step(30, { y: -1 });
  assert.equal(a.y, GATE.y + GATE.height + PLAYER_RADIUS);
});
