import { arenaFor } from '../../shared/arena.js';
import { movePlayer } from '../../shared/movement.js';
import { prepare } from './arcade-common.js';

// Place each additional seat on the tile farthest from the nearest player.
function fieldSpawns({ columns, rows, tileSize }, count) {
  const floor = Array.from({ length: columns * rows }, (_, i) => ({
    x: (i % columns + .5) * tileSize,
    y: (Math.floor(i / columns) + .5) * tileSize,
  }));
  const chosen = [floor.shift()];
  while (chosen.length < count && floor.length) {
    const distances = floor.map(p => Math.min(...chosen.map(s => (s.x - p.x) ** 2 + (s.y - p.y) ** 2)));
    chosen.push(floor.splice(distances.indexOf(Math.max(...distances)), 1)[0]);
  }
  return chosen;
}

export function prepareField(state, options) {
  const round = prepare(state, options);
  round.arena = arenaFor(state);
  for (let i = 0; i < state.rows * state.columns; i++) state.tiles.push(0);
  const starts = fieldSpawns(round.arena, round.participantIds.length);
  round.participantIds.forEach((id, i) => {
    Object.assign(state.players.get(id), starts[i], { fieldScore: 0 });
  });
  return round;
}

export function advanceField(state, round, inputs, dtMs) {
  const delta = Number.isFinite(dtMs) ? Math.max(0, dtMs) : 0;
  const step = Math.min(delta, state.gameEndsMs - state.roundElapsedMs);
  state.roundElapsedMs += step;
  const active = [];
  for (const id of round.participantIds) {
    const player = state.players.get(id);
    if (!player?.connected) continue;
    const input = inputs.get(id);
    if (input) Object.assign(player, movePlayer(player, input, step / 1000, round.arena, round.speed));
    active.push(player);
  }
  return { active, step };
}
