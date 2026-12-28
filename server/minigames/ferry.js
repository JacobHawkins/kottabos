import { BOARDING_MS, REVEAL_MS, BOAT_NAMES, ferryAction } from '../../shared/ferry.js';
import { prepare, tick, validAction } from './arcade-common.js';
import { livingIds, finishRound, recordEliminations } from './last-standing.js';
import { credit } from './activity.js';

const HEARTS = 3;

function startBoarding(state, round, start) {
  round.choices.clear();
  state.gameStage = 'boarding';
  state.stageEndsMs = start + BOARDING_MS;
  state.ferryBell++;
  state.waveFromRight = state.ferryBell === 1 ? Boolean(round.pick(2)) : !state.waveFromRight;
  state.sunkBoat = -1;
  for (const p of state.players.values()) {
    p.ferryBoat = -1;
    p.dingAtMs = -1;
  }
}

export function createRound(state) {
  const round = prepare(state, { name: 'Twilight Harbor', columns: 24, rows: 15 });
  // At least one heart is lost every crossing, even if every player is idle.
  const maxBells = Math.max(1, HEARTS * round.participantIds.length - 1);
  state.gameEndsMs = maxBells * (BOARDING_MS + REVEAL_MS);
  round.choices = new Map();
  state.ferryBell = 0;
  for (const p of state.players.values()) p.hearts = p.participating ? HEARTS : 0;
  startBoarding(state, round, 0);
  return round;
}

export function act(state, p, input, round) {
  if (!round || round.outcome || !validAction(state, p, input, 'ferry') ||
      input.bell !== state.ferryBell || state.players.get(p.id) !== p) return false;
  const allowed = ferryAction(state, p, input.boat);
  if (!allowed || allowed.action !== input.action) return false;
  // Only the sender gets an acknowledgement. Living choices must leave no
  // footprint in shared state until the bell, including on a change of boat.
  round.choices.set(p.id, input.boat);
  if (!p.alive) p.ferryBoat = input.boat;
  return true;
}

function reveal(state, round) {
  const bell = state.stageEndsMs;
  const boats = BOAT_NAMES.map(() => []);
  const ghosts = new Set();
  for (const id of round.participantIds) {
    const p = state.players.get(id);
    if (!p) continue;
    if (!p.alive) {
      if (p.ferryBoat >= 0) ghosts.add(p.ferryBoat);
      continue;
    }
    p.ferryBoat = round.choices.get(id) ?? round.pick(boats.length);
    boats[p.ferryBoat].push(p);
  }
  // The first maximum in the wave's path wins a tie. An empty boat can
  // carry a ghost, but it can never take the wave for a living passenger.
  let busiest = 0;
  for (let i = 0; i < boats.length; i++) {
    const index = state.waveFromRight ? boats.length - 1 - i : i;
    if (!boats[index].length) continue;
    const count = boats[index].length + Number(ghosts.has(index));
    if (count > busiest) { busiest = count; state.sunkBoat = index; }
  }
  const eliminated = [];
  for (const [index, passengers] of boats.entries()) {
    if (index === state.sunkBoat) continue;
    for (const p of passengers) {
      if (round.choices.has(p.id)) credit(round, p.id, 'tickets');
    }
  }
  for (const p of boats[state.sunkBoat]) {
    p.dingAtMs = bell;
    p.hearts--;
    if (!p.hearts) { p.alive = false; eliminated.push(p.id); }
  }
  recordEliminations(round, eliminated, bell);
  state.gameStage = 'reveal';
  state.stageEndsMs = bell + REVEAL_MS;
}

export function updateRound(state, round, { dtMs }) {
  if (round.outcome) return round.outcome;
  if (state.gameStage === 'boarding' && livingIds(state, round).length < 2) return finishRound(state, round, 'last-survivor');
  tick(state, dtMs);
  state.roundElapsedMs = Math.min(state.roundElapsedMs, state.gameEndsMs);
  while (state.roundElapsedMs >= state.stageEndsMs) {
    if (state.gameStage === 'boarding') {
      reveal(state, round);
      continue;
    }
    // Keep the final crossing on screen before publishing the standings.
    const alive = livingIds(state, round).length;
    if (alive < 2) return finishRound(state, round, alive ? 'last-survivor' : 'simultaneous-elimination');
    startBoarding(state, round, state.stageEndsMs);
  }
  return null;
}
