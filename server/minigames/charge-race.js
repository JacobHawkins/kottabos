import { WIND_MS, RELEASE_MS, WIND_BURST, WIND_PER_SECOND } from '../../shared/arcade.js';
import { prepare, validAction, tick, rankedResult } from './arcade-common.js';

// Both races count server-accepted presses, freeze the charge at launch and
// keep a fixed distance scale even if a racer leaves during the reveal.
export function chargeRace({ id, name, charging, racing, nextAction, trackY, unit }) {
  function createRound(state) {
    const round = prepare(state, { columns: 20, rows: 16, name, duration: WIND_MS + RELEASE_MS });
    state.gameStage = charging;
    state.stageEndsMs = WIND_MS;
    round.tapBudgets = new Map();
    round.participantIds.forEach((playerId, index) => {
      const lane = 40 + (index + .5) * 448 / round.participantIds.length;
      Object.assign(state.players.get(playerId), { x: 40, y: lane, lane });
    });
    return round;
  }

  function act(state, player, input, round) {
    if (!round || !validAction(state, player, input, id) || !player.alive ||
        state.roundElapsedMs >= WIND_MS || input.action !== nextAction(player.charge)) return;
    const now = state.roundElapsedMs;
    const budget = round.tapBudgets.get(player.id) || { at: now, tokens: WIND_BURST };
    budget.tokens = Math.min(WIND_BURST, budget.tokens + (now - budget.at) * WIND_PER_SECOND / 1000);
    budget.at = now;
    round.tapBudgets.set(player.id, budget);
    if (budget.tokens < 1) return;
    budget.tokens--;
    player.actionAtMs = now;
    player.charge++;
  }

  function updateRound(state, round, { dtMs }) {
    if (round.outcome) return round.outcome;
    tick(state, dtMs);
    if (state.roundElapsedMs < WIND_MS) return null;
    state.gameStage = racing;
    state.stageEndsMs = state.gameEndsMs;
    const progress = Math.min(1, (state.roundElapsedMs - WIND_MS) / RELEASE_MS);
    round.trackDistance ??= Math.max(100, ...round.participantIds.map(playerId => (state.players.get(playerId)?.charge || 0) * 10));
    for (const playerId of round.participantIds) {
      const player = state.players.get(playerId);
      if (!player) continue;
      player.distance = Math.round(player.charge * 10 * (1 - (1 - progress) ** 2));
      player.x = 40 + player.distance / round.trackDistance * 560;
      player.y = trackY(player.x, player.lane, round.participantIds.length);
    }
    return state.roundElapsedMs >= state.gameEndsMs ? rankedResult(state, round, 'distance', unit, 1) : null;
  }

  return { createRound, act, updateRound };
}
