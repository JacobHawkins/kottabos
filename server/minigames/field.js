import { arenaFor } from '../../shared/arena.js';
import { movePlayer } from '../../shared/movement.js';
import { prepare } from './arcade-common.js';
import { mapSpawns } from './maps.js';

export function prepareField(state, options) {
  const round = prepare(state, options);
  round.arena = arenaFor(state);
  for (let i = 0; i < state.rows * state.columns; i++) state.tiles.push(0);
  const starts = mapSpawns(state, round.participantIds.length);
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
