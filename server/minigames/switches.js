import { CIRCUITS, HOLD_MS, SOCKETS, SWITCH_RADIUS, within } from '../../shared/coop.js';
import { entity } from './arcade-common.js';
import { prepareTeam, playTeam, teamResult } from './coop.js';
import { credit } from './activity.js';

// The sockets are farther apart than two radii. Even the biggest party has
// enough spare sockets to light an entirely different circuit next time.
function lightCircuit(state, round, count) {
  const available = SOCKETS.filter(s => !state.entities.some(e => e.x === s.x && e.y === s.y));
  state.entities.clear();
  state.team.heldMs = 0;
  for (let i = 0; i < Math.min(8, count); i++) {
    const [socket] = available.splice(round.pick(available.length), 1);
    entity(state, round, { kind: 'switch', ...socket });
  }
}

export function createRound(state) {
  const round = prepareTeam(state, 'Sparkworks', 30_000, CIRCUITS, 'circuits');
  lightCircuit(state, round, round.participantIds.length);
  return round;
}

function advance(state, round, active, step) {
  // A returning player can help immediately. Restore extra pads next circuit.
  while (state.entities.length > Math.max(2, active.length)) state.entities.pop();
  let full = true;
  for (const pad of state.entities) {
    pad.owner = active.find(p => within(p, pad, SWITCH_RADIUS))?.id ?? '';
    if (!pad.owner) full = false;
  }
  state.team.heldMs = full ? state.team.heldMs + step : 0;
  if (state.team.heldMs < HOLD_MS - 1e-8) return null;
  // The displayed owner is only the first occupant of a shared pad.
  for (const p of active) {
    if (!round.atSpawn.has(p.id) && state.entities.some(pad => within(p, pad, SWITCH_RADIUS))) {
      credit(round, p.id, 'circuits');
    }
  }
  if (++state.team.done === CIRCUITS) return teamResult(state, round, 'cleared', 'Power restored!');
  lightCircuit(state, round, active.length);
}

export function updateRound(state, round, frame) {
  return playTeam(state, round, frame, advance);
}
