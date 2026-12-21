import {
  TILE_GONE, TILE_SAFE, TILE_WARNING, TILE_WARNING_MS,
} from '../../shared/constants.js';
import { tileIndexInArena } from '../../shared/movement.js';
import { movePlatform } from '../../shared/brink.js';
import { fall, impactRocks, prepareRocks, throwRock } from './rocks.js';
import { prepareMap, mapSpawns } from './maps.js';

import { livingIds, finishRound } from './last-standing.js';
export { finishRound, throwRock as act };

const SPAWNS = [
  // Tile centers around the inset perimeter, in opposite pairs. The first four
  // retain the original corner starts; the full set has quarter-turn symmetry
  // and at least one tile of separation without giving anyone a central start.
  { x: 96, y: 96 },
  { x: 352, y: 352 },
  { x: 352, y: 96 },
  { x: 96, y: 352 },
  { x: 160, y: 96 },
  { x: 288, y: 352 },
  { x: 352, y: 160 },
  { x: 96, y: 288 },
  { x: 288, y: 96 },
  { x: 160, y: 352 },
  { x: 352, y: 288 },
  { x: 96, y: 160 },
];

/** Prepare participants and floor at countdown start; the party owns phase changes. */
export function createRound(state, map = 'classic') {
  const arena = prepareMap(state, map);
  prepareRocks(state);
  const spawns = map === 'classic' ? SPAWNS : mapSpawns(state, state.players.size);
  const participantIds = [];
  for (const [id, player] of state.players) {
    player.participating = Boolean(player.connected);
    player.alive = player.participating;
    if (player.participating) {
      const spawn = spawns[participantIds.length];
      player.x = spawn.x;
      player.y = spawn.y;
      participantIds.push(id);
    }
  }
  state.roundElapsedMs = 0;
  return {
    participantIds,
    arena,
    elapsedMs: 0,
    lastEliminatedIds: [],
    outcome: null,
  };
}

function triggerFloor(state, player, elapsedMs, arena) {
  const tile = tileIndexInArena(player, arena);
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
  for (const id of before) triggerFloor(state, state.players.get(id), round.elapsedMs, round.arena);
  round.elapsedMs += stepMs;
  state.roundElapsedMs = round.elapsedMs;

  for (const id of before) {
    const player = state.players.get(id);
    const input = player.connected ? inputs.get(id) : undefined;
    Object.assign(player, movePlatform(player, input, stepMs, round.arena));
    triggerFloor(state, player, round.elapsedMs, round.arena);
  }
  if (state.rocks?.length) impactRocks(state, round.elapsedMs - stepMs, before.map(id => state.players.get(id)));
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
    const tile = tileIndexInArena(player, round.arena);
    if (tile < 0 || state.tiles[tile] === TILE_GONE) {
      fall(player, state.roundElapsedMs);
      eliminated.push(id);
    }
  }
  const remaining = livingIds(state, round);
  if (remaining.length === 0) {
    round.lastEliminatedIds = eliminated;
    return finishRound(state, round, eliminated.length ? 'simultaneous-elimination' : 'no-participants');
  }
  if (remaining.length === 1) return finishRound(state, round, 'last-survivor');
  return null;
}
