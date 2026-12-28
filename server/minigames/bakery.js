import { BAKE_MS, BUN, DOUGH, STATIONS, STATION_RADIUS, within } from '../../shared/coop.js';
import { entity } from './arcade-common.js';
import { prepareTeam, playTeam, teamResult } from './coop.js';
import { credit } from './activity.js';

export function createRound(state) {
  const round = prepareTeam(state, 'Buttercup Bakery', 36_000, 0, 'served');
  state.team.goal = 5 * round.participantIds.length;
  for (const p of state.players.values()) p.haul = 0;
  return round;
}

function advance(state, round, active) {
  // All buns take the same time. The rack can serve anyone, including the
  // original baker, and a disconnected baker never blocks the line.
  while (state.entities.length && state.entities[0].due <= state.roundElapsedMs) {
    state.entities.shift();
    state.team.ready++;
  }
  const [pantry, oven, rack, counter] = STATIONS;
  for (const player of active) {
    if (player.haul === DOUGH && within(player, oven, STATION_RADIUS)) {
      player.haul = 0;
      credit(round, player.id, 'dough');
      entity(state, round, { kind: 'baking', due: state.roundElapsedMs + BAKE_MS });
    } else if (player.haul === BUN && within(player, counter, STATION_RADIUS)) {
      player.haul = 0;
      credit(round, player.id, 'buns');
      if (++state.team.done === state.team.goal) return teamResult(state, round, 'cleared', 'Sold out!');
    } else if (!player.haul && state.team.ready && within(player, rack, STATION_RADIUS)) {
      state.team.ready--;
      player.haul = BUN;
    } else if (!player.haul && within(player, pantry, STATION_RADIUS)) {
      player.haul = DOUGH;
    }
  }
}

export function updateRound(state, round, frame) {
  return playTeam(state, round, frame, advance);
}
