import test from 'node:test';
import assert from 'node:assert/strict';
import { PartyState, PlayerState } from '../server/state.js';
import { openVillage, placeInLobby, updateVillage } from '../server/lobby.js';
import {
  ALL_STARS, BALL_RADIUS, GATE, HOUSES, OBSERVATORY, PIANO, PLATES, PORTALS, SPRINGS, STARS, VILLAGE,
  WATERFALL, inside, moveVillage,
} from '../shared/lobby.js';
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

test('only a goal lights the waterfall and any connected visitor can transport the whole party', () => {
  const { state, players: [a, b, offline], step } = setup(3);
  const pool = { x: VILLAGE.width / 2, y: WATERFALL.y + 5 };
  Object.assign(a, pool);
  Object.assign(b, { x: state.ball.x, y: state.ball.y + 24 });
  step(60);
  assert.equal(state.waterfallLit, false, 'a kick into the closed gate is not a goal');
  assert.equal(state.mapName, 'Village');
  Object.assign(a, PLATES[0]);
  Object.assign(b, PLATES[1]);
  step();
  assert.equal(state.gateOpen, true);
  Object.assign(a, { x: state.ball.x, y: 30 });
  step();
  assert.equal(state.waterfallLit, false, 'a player entering the gate is not a goal');
  Object.assign(a, { x: 384, y: 264, score: 12 });
  Object.assign(offline, { ...pool, connected: false });
  Object.assign(state.ball, { x: 384, y: 240, vx: 0, vy: 0 });
  step(30);
  assert.equal(state.waterfallLit, true);
  Object.assign(state.ball, { x: 200, y: 244, vx: 0, vy: 0 });
  step(200);
  assert.equal(state.gateOpen, false);
  assert.equal(state.waterfallLit, true);
  assert.equal(state.mapName, 'Village', 'a reserved seat cannot trigger a transfer');
  Object.assign(b, pool);
  step();
  assert.equal(state.mapName, OBSERVATORY);
  assert.equal(state.phase, 'lobby');
  assert.equal(a.score, 12);
  assert.equal(offline.connected, false);
  assert.ok(offline.y < WATERFALL.y);
  assert.equal(state.players.size, 3);
  assert.equal(state.waterfallLit, false);
});

test('teleporters, shared piano chords and the crown of stars work in the second lobby only', () => {
  const { state, players: [a, b], step } = setup();
  state.mapName = OBSERVATORY;
  Object.assign(a, { x: PORTALS[0].x + 31, y: PORTALS[0].y });
  const predicted = moveVillage(a, { x: -1 }, STEP_MS, 0, false, OBSERVATORY);
  step(1, { x: -1 });
  assert.ok(a.x > VILLAGE.width / 2);
  assert.equal(a.x, predicted.x);
  step(10);
  assert.equal(a.x, predicted.x, 'the exit is clear of the return portal');
  Object.assign(a, SPRINGS[0]);
  Object.assign(b, { x: PIANO[7].x, y: PIANO[7].y });
  step();
  assert.equal(a.jumpedAtMs, -1, 'old springs are inactive');
  assert.equal(state.pianoNotes, 0b10000010);
  b.connected = false;
  step();
  assert.equal(state.pianoNotes, 2);
  Object.assign(b, STARS[0]);
  Object.assign(a, STARS[1]);
  step();
  assert.equal(state.litStars, 2);
  assert.equal(state.pianoNotes, 0);
  b.connected = true;
  for (const star of STARS.slice(2)) {
    Object.assign(a, star);
    step();
  }
  assert.equal(state.litStars, ALL_STARS);
  Object.assign(a, { x: PIANO[0].x, y: PIANO[0].y });
  Object.assign(b, { x: 384, y: 240 });
  step(175);
  assert.equal(state.litStars, ALL_STARS);
  step(10);
  assert.equal(state.litStars, 0, 'the puzzle can be replayed after the meteor shower');
  Object.assign(a, STARS[0]);
  step();
  assert.equal(state.litStars, 1);
  openVillage(state);
  assert.equal(state.mapName, 'Village');
  assert.equal(state.litStars, 0);
  assert.equal(state.pianoNotes, 0);
});
