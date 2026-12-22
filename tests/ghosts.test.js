import assert from 'node:assert/strict';
import test from 'node:test';
import { PartyState, PlayerState } from '../server/state.js';
import { createRound, updateRound } from '../server/minigames/ghosts.js';
import { ghostTeams, FLASH_RANGE, GHOST_ROUND_MS, ROYAL_TRAP_MS, TRAP_MS, TRAP_RANGE } from '../shared/ghosts.js';

function manor(count = 2) {
  const state = new PartyState({ gameId: 'ghosts', phase: 'playing' });
  const players = Array.from({ length: count }, (_, i) => new PlayerState({ id: String(i) }));
  for (const p of players) state.players.set(p.id, p);
  const round = createRound(state);
  const step = (dtMs, inputs) => updateRound(state, round, { dtMs, inputs });
  function clearWisps() {
    for (let i = 1; i < state.ghosts.total; i++) {
      const { kind, x, y } = state.entities[0];
      assert.equal(kind, 'wisp');
      for (const p of players) Object.assign(p, { x, y });
      assert.equal(step(TRAP_MS), null);
      assert.equal(state.ghosts.caught, i);
    }
    assert.equal(state.entities.length, 1);
    assert.equal(state.entities[0].kind, 'royal');
    return state.entities[0];
  }
  return { state, players, step, clearWisps };
}

test('one light freezes a wisp but a second adventurer must enter the ring and stay', () => {
  const { state, players: [a, b], step } = manor();
  const ghost = state.entities[0];
  Object.assign(ghost, { x: 240, y: 180 });
  Object.assign(a, { x: ghost.x + FLASH_RANGE, y: 180 });
  step(1200);
  assert.equal(ghost.x, 240);
  assert.equal(ghost.y, 180);
  assert.equal(ghostTeams(state)[0].frozen, true);
  assert.equal(ghost.power, 0);
  Object.assign(b, { x: ghost.x - TRAP_RANGE - 1, y: 180 });
  step(TRAP_MS);
  assert.equal(ghost.power, 0);
  b.x++;
  step(TRAP_MS - 1);
  assert.equal(state.ghosts.caught, 0);
  const [team] = ghostTeams(state.toJSON());
  assert.equal(team.catcher.id, b.id);
  assert.deepEqual(team.lights.map(p => p.id), [a.id]);
  assert.ok(team.ghost.power > .99 && team.ghost.power < 1);
  step(1);
  assert.equal(state.ghosts.caught, 1);
  assert.notEqual(state.entities[0].id, ghost.id);
});

test('a drop breaks an unfinished catch, a spectator cannot help and either role can switch', () => {
  const { state, players: [a, b], step } = manor();
  const ghost = state.entities[0];
  Object.assign(ghost, { x: 220, y: 180 });
  Object.assign(a, { x: 200, y: 180 });
  Object.assign(b, { x: 300, y: 180 });
  step(500);
  assert.equal(ghostTeams(state)[0].catcher.id, a.id);
  b.connected = false;
  state.players.set('late', new PlayerState({ id: 'late', x: 220, y: 180 }));
  step(TRAP_MS);
  assert.equal(ghost.power, 0);
  assert.equal(state.ghosts.caught, 0);
  b.connected = true;
  step(500, new Map([[b.id, { x: -1 }]]));
  assert.equal(ghostTeams(state)[0].catcher.id, b.id);
  step(TRAP_MS);
  assert.equal(state.ghosts.caught, 1);
});

test('each player targets just the nearest wisp and separate pairs can capture simultaneously', () => {
  const { state, players, step } = manor(4);
  const [left, right] = state.entities;
  Object.assign(left, { x: 220, y: 180 });
  Object.assign(right, { x: 320, y: 180 });
  for (const [i, p] of players.entries()) Object.assign(p, { x: [210, 270, 280, 390][i], y: 180 });
  const [a, b] = ghostTeams(state);
  assert.deepEqual([a.catcher, ...a.lights, b.catcher, ...b.lights], players);
  step(TRAP_MS);
  assert.equal(state.ghosts.caught, 2);
  assert.equal(state.entities.length, 2);
  assert.ok(state.entities.every(g => g.kind === 'wisp' && g.id !== left.id && g.id !== right.id));
});

test('the crowned ghost requires more lights and scales back for reserved seats', () => {
  const { state, players, step, clearWisps } = manor(4);
  const king = clearWisps();
  assert.equal(state.ghosts.required, 4);
  Object.assign(king, { x: 320, y: 180 });
  for (const p of players) Object.assign(p, { x: 320, y: 180 });
  players[3].x = 10;
  step(ROYAL_TRAP_MS);
  assert.equal(king.power, 0);
  assert.equal(king.x, 320);
  players[3].connected = false;
  step(800);
  assert.equal(state.ghosts.required, 3);
  assert.ok(king.power > .5);
  players[2].connected = players[1].connected = false;
  step(1000);
  assert.equal(state.ghosts.required, 2);
  assert.equal(king.power, 0);
  players[1].connected = true;
  step(ROYAL_TRAP_MS - 1);
  const result = step(1);
  assert.equal(result.reason, 'cleared');
  assert.deepEqual(result.winnerIds, players.map(p => p.id));
  assert.deepEqual(Object.values(result.pointsByPlayer), [3, 3, 3, 3]);
});

test('a last-instant catch beats midnight, otherwise the party shares a loss', () => {
  for (const missedBy of [0, 1]) {
    const { state, players, step, clearWisps } = manor();
    const { x, y } = clearWisps();
    for (const p of players) Object.assign(p, { x, y });
    state.roundElapsedMs = GHOST_ROUND_MS - ROYAL_TRAP_MS + missedBy;
    const result = step(3000);
    assert.equal(result.reason, missedBy ? 'midnight' : 'cleared');
    assert.deepEqual(result.winnerIds, missedBy ? [] : ['0', '1']);
    assert.deepEqual(Object.values(result.pointsByPlayer), missedBy ? [1, 1] : [3, 3]);
    assert.equal(result.metricsByPlayer['0'].label, missedBy ? '6/7 caught' : '7/7 caught');
    assert.equal(step(5000), result);
    assert.ok(players.every(p => p.score === 0), 'only the party room applies awards');
  }
});

test('permanent departures exclude leavers and cancel an impossible solo hunt without points', () => {
  const { state, step } = manor(3);
  state.players.delete('2');
  assert.equal(step(100), null);
  state.players.delete('1');
  state.players.set('late', new PlayerState({ id: 'late' }));
  const result = step(100);
  assert.equal(result.reason, 'too-few-players');
  assert.deepEqual(result.pointsByPlayer, { 0: 0 });
  assert.deepEqual(result.winnerIds, []);
});

test('parties of 2–12 can clear a finite hunt and restart without inherited progress', () => {
  for (let count = 2; count <= 12; count++) {
    const { state, players, step, clearWisps } = manor(count);
    assert.equal(state.entities.length, Math.floor(count / 2));
    assert.equal(state.ghosts.total, 3 + 2 * count);
    const { x, y } = clearWisps();
    for (const p of players) Object.assign(p, { x, y });
    assert.equal(state.ghosts.required, Math.min(count, 4));
    assert.equal(step(ROYAL_TRAP_MS).winnerIds.length, count);
    assert.equal(state.ghosts.caught, state.ghosts.total);
    assert.equal(state.entities.length, 0);
    createRound(state);
    assert.equal(state.ghosts.caught, 0);
    assert.equal(state.ghosts.required, 2);
    assert.equal(state.gameStage, 'wisps');
    assert.equal(state.roundElapsedMs, 0);
  }
});
