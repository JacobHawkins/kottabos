import { randomInt } from 'node:crypto';
import {
  ARENA, TILE_GONE, TILE_SAFE, TILE_WARNING, TILE_WARNING_MS,
} from '../../shared/constants.js';
import { tileIndexAt } from '../../shared/movement.js';
import { movePlatform } from '../../shared/brink.js';
import { punch } from './field.js';
import { credit, noteSteering } from './activity.js';
import { impactRocks, prepareRocks, startThrowing, throwRock } from './rocks.js';
import { livingIds, finishRound, recordEliminations } from './last-standing.js';
export { finishRound };

export function act(state, player, input, round) {
  if (input?.action === 'rock') return throwRock(state, player, input, round);
  return punch(state, player, input, round);
}

// Start in opposite pairs, one tile in from the rim with room to move.
const SPAWNS = [[1, 1], [14, 1], [5, 1], [10, 1], [1, 3], [14, 3]].flatMap(([column, row]) => {
  const x = (column + .5) * ARENA.tileSize, y = (row + .5) * ARENA.tileSize;
  return [{ x, y }, { x: ARENA.width - x, y: ARENA.height - y }];
});

/** Prepare the full courtyard before instructions, regardless of the previous game. */
export function createRound(state) {
  const { columns, rows, tileSize } = ARENA;
  Object.assign(state, { columns, rows, cellSize: tileSize, mapName: 'Courtyard', gameEndsMs: 0 });
  state.tiles.length = 0;
  state.tileGoneAtMs.length = 0;
  for (let i = 0; i < columns * rows; i++) {
    state.tiles.push(TILE_SAFE);
    state.tileGoneAtMs.push(0);
  }
  prepareRocks(state);
  const participantIds = [];
  for (const [id, player] of state.players) {
    player.participating = Boolean(player.connected);
    player.alive = player.participating;
    if (player.participating) {
      Object.assign(player, SPAWNS[participantIds.length]);
      participantIds.push(id);
    }
  }
  state.roundElapsedMs = 0;
  return {
    participantIds,
    pick: randomInt,
    arena: ARENA,
    elapsedMs: 0,
    outcome: null,
  };
}

function triggerFloor(state, player, elapsedMs) {
  const tile = tileIndexAt(player);
  if (tile >= 0 && state.tiles[tile] === TILE_SAFE) {
    state.tiles[tile] = TILE_WARNING;
    // Public, elapsed-round deadlines let every client display the same warning
    // progress, including after recovery. Repeated visits never extend a timer.
    state.tileGoneAtMs[tile] = elapsedMs + TILE_WARNING_MS;
  }
}

/** Advance one playing-phase simulation step; disconnected players still fall. */
export function updateRound(state, round, { dtMs, inputs = new Map() }) {
  if (round.outcome) return round.outcome;
  const stepMs = Number.isFinite(dtMs) ? Math.max(0, dtMs) : 0;
  const before = livingIds(state, round);
  // A permanent leave can settle the round between simulation steps. Resolve
  // that existing winner before a new movement/hazard step can eliminate them.
  if (before.length === 1) return finishRound(state, round, 'last-survivor');
  if (before.length === 0) return finishRound(state, round, 'no-participants');

  // This runs only after countdown. Warn spawn/current tiles before applying
  // input, so moving immediately cannot avoid starting their countdowns.
  for (const id of before) triggerFloor(state, state.players.get(id), round.elapsedMs);
  round.elapsedMs += stepMs;
  state.roundElapsedMs = round.elapsedMs;

  for (const id of before) {
    const player = state.players.get(id);
    const input = player.connected ? inputs.get(id) : undefined;
    // A stun pauses steering, but incoming rocks still carry the player.
    const steerMs = Math.max(0, Math.min(stepMs, round.elapsedMs - player.stunnedUntilMs));
    const position = movePlatform(player, input, stepMs, round.arena, steerMs);
    if (steerMs && noteSteering(round, player, input, position)) {
      const tile = tileIndexAt(player), next = tileIndexAt(position);
      if (next !== tile && next >= 0 && state.tileGoneAtMs[tile] - round.elapsedMs <= 250 &&
          (state.tiles[next] === TILE_SAFE || state.tileGoneAtMs[next] > round.elapsedMs)) {
        credit(round, id, 'escapes');
      }
    }
    Object.assign(player, position);
    triggerFloor(state, player, round.elapsedMs);
  }
  if (state.rocks?.length) impactRocks(state, round, round.elapsedMs - stepMs, before.map(id => state.players.get(id)));
  for (let tile = 0; tile < state.tiles.length; tile += 1) {
    if (state.tiles[tile] === TILE_WARNING && round.elapsedMs >= state.tileGoneAtMs[tile]) {
      state.tiles[tile] = TILE_GONE;
    }
  }
  // Movement is resolved before this tick's disappearances: stepping out on the
  // deadline tick can escape, stepping onto a hole cannot. Resolve all falls
  // together, so participant iteration order never decides a tied final fall.
  const eliminated = [];
  for (const id of before) {
    const player = state.players.get(id);
    const tile = tileIndexAt(player);
    if (tile < 0 || state.tiles[tile] === TILE_GONE) {
      startThrowing(player, state.roundElapsedMs);
      eliminated.push(id);
    }
  }
  recordEliminations(round, eliminated, state.roundElapsedMs);
  const remaining = livingIds(state, round);
  if (remaining.length === 0) {
    return finishRound(state, round, eliminated.length ? 'simultaneous-elimination' : 'no-participants');
  }
  if (remaining.length === 1) return finishRound(state, round, 'last-survivor');
  return null;
}
