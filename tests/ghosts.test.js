import assert from 'node:assert/strict';
import test from 'node:test';
import { PartyState, PlayerState } from '../server/state.js';
import { createRound, updateRound } from '../server/minigames/ghosts.js';
import {
  ghostTeams, FLASH_RANGE, GHOST_ROUND_MS, ROYAL_TRAP_MS, TRAP_MS, TRAP_RANGE,
  OPENING_ESCAPE_MS, WISP_ESCAPE_MS, ROYAL_ESCAPE_MS,
} from '../shared/ghosts.js';

function manor(count = 2) {
  const state = new PartyState({ gameId: 'ghosts', phase: 'playing' });
  const players = Array.from({ length: count }, (_, i) => new PlayerState({ id: String(i) }));
  for (const p of players) state.players.set(p.id, p);
  const round = createRound(state);
  const step = (dtMs, inputs) => updateRound(state, round, { dtMs, inputs });
  function clearWisps() {
    while (state.gameStage === 'wisps') {
      const expected = state.ghosts.caught + state.entities.length;
      state.entities.forEach(({ kind, x, y }, index) => {
        assert.equal(kind, 'wisp');
        for (const p of players.slice(index * 2, index * 2 + 2)) Object.assign(p, { x, y });
      });
      assert.equal(step(TRAP_MS), null);
      assert.equal(state.ghosts.caught, expected);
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
    const king = clearWisps();
    const { x, y } = king;
    for (const p of players) Object.assign(p, { x, y });
    state.roundElapsedMs = GHOST_ROUND_MS - ROYAL_TRAP_MS + missedBy;
    king.due = state.roundElapsedMs + ROYAL_ESCAPE_MS;
    const result = step(3000);
    assert.equal(result.reason, missedBy ? 'midnight' : 'cleared');
    assert.deepEqual(result.winnerIds, missedBy ? [] : ['0', '1']);
    assert.deepEqual(Object.values(result.pointsByPlayer), missedBy ? [0, 0] : [3, 3]);
    assert.equal(result.metricsByPlayer['0'].label, missedBy ? '6/7 caught' : '7/7 caught');
    assert.equal(step(5000), result);
    assert.ok(players.every(p => p.score === 0), 'only the party room applies awards');
  }
});

test('a frozen wisp can escape mid-trap, consuming a life without counting as a catch', () => {
  const { state, players: [a, b], step } = manor();
  const ghost = state.entities[0];
  assert.equal(state.gameEndsMs, 30_000);
  assert.equal(ghost.due, OPENING_ESCAPE_MS);
  const { id, x, y } = ghost;
  Object.assign(a, { x, y });
  Object.assign(b, { x: x + FLASH_RANGE + 1, y });
  step(OPENING_ESCAPE_MS - TRAP_MS + 1);
  Object.assign(b, { x, y });
  step(TRAP_MS - 2);
  assert.ok(ghost.power > .99);
  assert.equal(state.ghosts.lives, 2);
  step(1);
  assert.equal(state.ghosts.caught, 0);
  assert.equal(state.ghosts.lives, 1);
  assert.equal(state.ghosts.lastEscapeMs, OPENING_ESCAPE_MS);
  assert.equal(state.entities[0].id, id);
  assert.equal(ghost.due, OPENING_ESCAPE_MS + WISP_ESCAPE_MS);
  assert.equal(ghost.power, 0);
  assert.notDeepEqual([ghost.x, ghost.y], [x, y]);
  for (const player of [a, b]) Object.assign(player, { x: ghost.x, y: ghost.y });
  step(TRAP_MS);
  assert.equal(state.ghosts.caught, 1);
  assert.equal(state.ghosts.lives, 1);
});

test('simultaneous escapes cost one life each and an idle party loses before midnight', () => {
  for (const size of [2, 3, 4, 7, 12]) {
    const { state, players, step } = manor(size);
    for (const p of players) Object.assign(p, { x: 1, y: 1 });
    assert.equal(step(OPENING_ESCAPE_MS), null);
    assert.equal(state.ghosts.lives, 1);
    assert.equal(state.ghosts.caught, 0);
    const result = step(GHOST_ROUND_MS);
    assert.equal(result.reason, 'escaped');
    assert.equal(state.roundElapsedMs, OPENING_ESCAPE_MS + WISP_ESCAPE_MS);
    assert.equal(state.ghosts.lives, 0);
    assert.deepEqual(result.winnerIds, []);
    assert.deepEqual(Object.values(result.pointsByPlayer), players.map(() => 0));
    assert.equal(step(5000), result);
  }
});

test('a crown caught on the escape deadline wins, a millisecond late costs the last life', () => {
  for (const missedBy of [0, 1]) {
    const { state, players, step, clearWisps } = manor();
    const king = clearWisps();
    assert.equal(king.due, state.roundElapsedMs + ROYAL_ESCAPE_MS);
    state.ghosts.lives = 1;
    state.roundElapsedMs = king.due - ROYAL_TRAP_MS + missedBy;
    for (const player of players) Object.assign(player, { x: king.x, y: king.y });
    const result = step(ROYAL_TRAP_MS);
    assert.equal(result.reason, missedBy ? 'escaped' : 'cleared');
    assert.equal(state.ghosts.lives, missedBy ? 0 : 1);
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
    assert.equal(state.ghosts.total, 6 * Math.floor(count / 2) + 1);
    assert.equal(state.ghosts.lives, 1 + Math.floor(count / 2));
    const { x, y } = clearWisps();
    for (const p of players) Object.assign(p, { x, y });
    assert.equal(state.ghosts.required, Math.min(count, 4));
    assert.equal(step(ROYAL_TRAP_MS).winnerIds.length, count);
    assert.equal(state.ghosts.caught, state.ghosts.total);
    assert.equal(state.entities.length, 0);
    createRound(state);
    assert.equal(state.ghosts.caught, 0);
    assert.equal(state.ghosts.lastEscapeMs, -1);
    assert.equal(state.ghosts.required, 2);
    assert.equal(state.gameStage, 'wisps');
    assert.equal(state.roundElapsedMs, 0);
  }
});
