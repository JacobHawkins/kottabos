import { PLAYER_COLORS, ARENA } from '../../shared/constants.js';
import { PAINT_SPEED, TILE_LOCK_MS } from '../../shared/arena.js';
import { tileIndexInArena } from '../../shared/movement.js';
import { rankedResult } from './arcade-common.js';
import { prepareField, advanceField } from './field.js';
import { credit } from './activity.js';

export { TILE_LOCK_MS };
export { punch as act } from './field.js';

export function createRound(state) {
  const { columns, rows, tileSize } = ARENA;
  const round = prepareField(state, { columns, rows, size: tileSize, name: 'Mosaic court', duration: 35_000 });
  round.speed = PAINT_SPEED;
  // Reuse the board's per-cell deadline array to restore wet paint on rejoin.
  for (let i = 0; i < state.tiles.length; i++) state.tileGoneAtMs.push(0);
  round.owners = new Map(round.participantIds.map(id => [PLAYER_COLORS.indexOf(state.players.get(id).color) + 1, id]));
  return round;
}

export function updateRound(state, round, { dtMs, inputs = new Map() }) {
  if (round.outcome) return round.outcome;
  const { active } = advanceField(state, round, inputs, dtMs);
  for (const [color, id] of round.owners) {
    if (state.players.has(id)) continue;
    for (let i = 0; i < state.tiles.length; i++) {
      if (state.tiles[i] === color) { state.tiles[i] = 0; state.tileGoneAtMs[i] = 0; }
    }
    round.owners.delete(color);
  }
  // Resolve the whole tick together. A contested tile keeps its current owner.
  const occupants = new Map();
  for (const player of active) {
    const tile = tileIndexInArena(player, round.arena);
    occupants.set(tile, occupants.has(tile) ? null : player);
  }
  for (const [tile, player] of occupants) {
    if (!player || state.roundElapsedMs < state.tileGoneAtMs[tile]) continue;
    const color = PLAYER_COLORS.indexOf(player.color) + 1;
    const previousColor = state.tiles[tile];
    if (previousColor === color) continue;
    const previous = state.players.get(round.owners.get(previousColor));
    if (previous) {
      previous.fieldScore--;
      credit(round, player.id, 'repaints');
    }
    state.tiles[tile] = color;
    player.fieldScore++;
    state.tileGoneAtMs[tile] = state.roundElapsedMs + TILE_LOCK_MS;
  }
  return state.roundElapsedMs >= state.gameEndsMs ? rankedResult(state, round, 'fieldScore', 'tiles') : null;
}
