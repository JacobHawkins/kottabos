import { STEP_MS } from '../../shared/constants.js';
import { TeamState } from '../state.js';
import { advanceField, prepareField } from './field.js';

export function prepareTeam(state, name, duration, goal, unit) {
  const round = prepareField(state, { columns: 12, rows: 8, size: 48, name, duration });
  state.team = new TeamState({ goal });
  round.unit = unit;
  return round;
}

export function teamResult(state, round, reason, headline) {
  const ids = round.participantIds.filter(id => state.players.has(id));
  const won = reason === 'cleared';
  const { done, goal } = state.team;
  const label = `${done}/${goal} ${round.unit}`;
  round.outcome = {
    reason, winnerIds: won ? ids : [],
    resultText: reason === 'too-few-players' ? 'Round canceled. Two players needed.'
      : `${headline} ${label} · ${won ? '+3 each' : '0 points'}`,
    pointsByPlayer: Object.fromEntries(ids.map(id => [id, won ? 3 : 0])),
    metricsByPlayer: Object.fromEntries(ids.map(id => [id, { value: done, label }])),
  };
  return round.outcome;
}

// Count reserved seats for results, but only connected teammates can interact.
// Resolve the last step at the deadline so an on-time delivery still counts.
export function playTeam(state, round, { dtMs, inputs = new Map() }, advance) {
  if (round.outcome) return round.outcome;
  if (round.participantIds.filter(id => state.players.has(id)).length < 2) {
    return teamResult(state, round, 'too-few-players');
  }
  const end = Math.min(state.gameEndsMs, state.roundElapsedMs + (Number.isFinite(dtMs) ? Math.max(0, dtMs) : 0));
  while (state.roundElapsedMs < end) {
    const dt = Math.min(STEP_MS, end - state.roundElapsedMs);
    const { active, step } = advanceField(state, round, inputs, dt);
    const result = advance(state, round, active, step);
    if (result) return result;
  }
  return state.roundElapsedMs >= state.gameEndsMs ? teamResult(state, round, 'time-limit', 'Time’s up!') : null;
}
