import test from 'node:test';
import assert from 'node:assert/strict';
import { PartyState, PlayerState } from '../server/state.js';
import { openVillage, placeInLobby, updateVillage } from '../server/lobby.js';
import {
  ALL_CAPS, ALL_STARS, BALL_RADIUS, CAPS, CENTER_PORTAL, GATE, GROVE, GROVE_EXIT, GROVE_TUNE,
  HOME_TUNE, HOUSES, OBSERVATORY, PIANO, PLATES, PORTALS, SPRINGS, STARS, VILLAGE,
  WATERFALL, WIND_FLOWERS, WIND_MS, inside, moveVillage,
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

function standOnKey(player, note) {
  const key = PIANO[note - 1];
  player.x = key.x + key.width / 2;
  player.y = key.y + key.height / 2;
}

test('walking a tune opens the center portal, a second tune redirects it and standing still never travels', () => {
  const { state, players, step } = setup(MAX_PLAYERS);
  state.mapName = OBSERVATORY;
  const [pianist, visitor, offline] = players;
  Object.assign(visitor, CENTER_PORTAL);
  Object.assign(offline, { ...CENTER_PORTAL, connected: false, score: 42 });
  standOnKey(pianist, 1);
  step(45);
  step(13, { x: 1 });
  step(60);
  assert.equal(state.starPortal, '', 'a held key cannot supply the last note');
  step(13, { x: -1 });
  assert.equal(state.starPortal, 'Village');
  step(60);
  assert.equal(state.mapName, OBSERVATORY, 'the portal opened under an idle visitor');
  standOnKey(pianist, 6);
  step();
  step(26, { x: 1 });
  assert.equal(state.starPortal, 'Village');
  step(13, { x: -1 });
  assert.equal(state.starPortal, GROVE);
  visitor.x += 50;
  step();
  assert.equal(state.mapName, OBSERVATORY, 'the reserved seat cannot take the party through');
  Object.assign(visitor, CENTER_PORTAL);
  step();
  assert.equal(state.mapName, GROVE);
  assert.equal(state.pianoNotes, 0);
  assert.equal(state.starPortal, '');
  assert.equal(state.litStars, 0);
  assert.equal(offline.score, 42);
  assert.equal(offline.connected, false);
  assert.equal(new Set(players.map(p => [p.x, p.y].join())).size, MAX_PLAYERS);
  Object.assign(visitor, GROVE_EXIT);
  step();
  assert.equal(state.mapName, OBSERVATORY);
  assert.equal(state.starPortal, '');
  for (const note of HOME_TUNE) { standOnKey(pianist, note); step(); }
  Object.assign(visitor, CENTER_PORTAL);
  step();
  assert.equal(state.mapName, 'Village');
  assert.equal(state.waterfallLit, true, 'the party can revisit the observatory without scoring again');
  assert.equal(state.starPortal, '');
  Object.assign(visitor, { x: 384, y: 464 });
  step();
  assert.equal(state.mapName, OBSERVATORY);
  openVillage(state);
  assert.equal(state.waterfallLit, false, 'a fresh lobby starts with a locked waterfall');
});

test('friends can share a melody, or finish their own over other players and wrong notes', () => {
  const { state, players: [a, b, c], step } = setup(3);
  state.mapName = OBSERVATORY;
  standOnKey(a, 1);
  standOnKey(b, 2);
  step();
  standOnKey(c, 1);
  step();
  assert.equal(state.starPortal, '', 'a simultaneous chord is unordered');
  for (const player of [a, b, c]) player.y = 320;
  step();
  for (const [i, note] of HOME_TUNE.entries()) {
    const player = [a, b, c][i];
    standOnKey(player, note);
    step();
    player.y = 320;
    step();
  }
  assert.equal(state.starPortal, 'Village');
  for (const note of [6, 7, 4, 8, 7]) { standOnKey(a, note); step(); }
  assert.equal(state.starPortal, 'Village', 'a wrong note breaks the sequence');
  for (const [i, note] of GROVE_TUNE.entries()) {
    standOnKey(a, note);
    standOnKey(b, i % 2 ? 3 : 4);
    step();
  }
  assert.equal(state.starPortal, GROVE);
});

test('rejoining on a held piano key does not finish a shared tune', () => {
  const { state, players: [a, b], step } = setup();
  state.mapName = OBSERVATORY;
  standOnKey(a, 1);
  step();
  a.connected = false;
  standOnKey(b, 2);
  step();
  a.connected = true;
  step();
  assert.equal(state.starPortal, '');
  a.y = 320;
  step();
  standOnKey(a, 1);
  step();
  assert.equal(state.starPortal, 'Village');
});

test('glowcaps start a replayable eight-second firefly dance and the star arch clears grove progress', () => {
  const { state, players: [a, b], step } = setup();
  state.mapName = GROVE;
  Object.assign(b, { ...CAPS[0], connected: false });
  for (const cap of CAPS.slice(1)) { Object.assign(a, cap); step(); }
  assert.equal(state.litCaps, ALL_CAPS - 1);
  b.connected = true;
  step();
  assert.equal(state.litCaps, ALL_CAPS);
  a.y = b.y = 180;
  step(235);
  assert.equal(state.litCaps, ALL_CAPS);
  step(10);
  assert.equal(state.litCaps, 0);
  Object.assign(a, CAPS[0]);
  step();
  assert.equal(state.litCaps, 1);
  Object.assign(b, GROVE_EXIT);
  step();
  assert.equal(state.litCaps, 0);
  assert.equal(state.mapName, OBSERVATORY);
});

test('wind flowers double speed on entry, match prediction and wear off even while occupied', () => {
  const { state, players: [a, b], step } = setup();
  state.mapName = GROVE;
  const flower = WIND_FLOWERS[0];
  Object.assign(a, { x: flower.x - 31, y: flower.y });
  const right = { x: 1 };
  let predicted = a;
  for (let i = 0; i < 2; i++) {
    predicted = moveVillage(predicted, right, STEP_MS, (state.tick + 1) * STEP_MS, false, GROVE);
    step(1, right);
    assert.equal(a.windUntilMs, predicted.windUntilMs);
    assert.equal(a.x, predicted.x);
  }
  assert.equal(a.x, flower.x - 16);
  const expiry = a.windUntilMs;
  step(Math.ceil(WIND_MS / STEP_MS) + 1);
  step(1, right);
  assert.equal(a.windUntilMs, expiry);
  assert.equal(a.x, flower.x - 11);
  step(10, right);
  step(3, { x: -1 });
  assert.ok(a.windUntilMs > expiry);
  Object.assign(b, GROVE_EXIT);
  step();
  assert.equal(a.windUntilMs, 0);
});
