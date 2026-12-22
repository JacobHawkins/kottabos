import { rankedOutcome } from './scoring.js';

export function livingIds(state, round) {
  return round.participantIds.filter((id) => {
    const player = state.players.get(id);
    return player?.participating && player.alive;
  });
}

// Record simultaneous eliminations together. The wheel can resolve multiple
// passes in a single update, so use its contact time rather than the room tick.
export function recordEliminations(round, ids, time) {
  if (!ids.length) return;
  round.eliminatedAt ??= new Map();
  for (const id of ids) round.eliminatedAt.set(id, time);
}

/** Decide one result. Scores are deliberately awarded only by the party layer. */
export function finishRound(state, round, reason = 'round-ended') {
  if (round.outcome) return round.outcome;
  const metrics = Object.fromEntries(round.participantIds.map(id => [id, state.players.get(id)?.alive
    ? { value: Infinity, label: 'Survived' }
    : { value: round.eliminatedAt?.get(id) ?? -1, label: 'Out' }]));
  return rankedOutcome(state, round, metrics, { reason });
}
