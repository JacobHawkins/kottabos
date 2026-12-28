import { randomInt } from 'node:crypto';
import { DiveState } from '../state.js';
import { TIDES, TIDE_MS, WARNING_MS, diveAction, diveTime, swimTime } from '../../shared/dive.js';
import { prepare, rankedResult, validAction } from './arcade-common.js';
import { credit } from './activity.js';

function startDive(state, round) {
  const wave = ++state.dive.wave;
  state.stageEndsMs = wave * TIDE_MS;
  state.gameStage = 'descend';
  state.dive.biteAt = -1;
  // Only the server knows when the jaws will close until the warning.
  round.strike = (wave - 1) * TIDE_MS + 3150 + round.pick(3100);
  for (const p of state.players.values()) {
    if (!p.participating) continue;
    p.haul = 0;
    p.actionAtMs = -1;
    p.diveStatus = 'diving';
  }
}

export function createRound(state, pick = randomInt) {
  const round = prepare(state, { name: 'Pearl Reef', columns: 24, rows: 16, duration: TIDES * TIDE_MS });
  round.pick = pick;
  state.dive = new DiveState({ wave: 0 });
  round.participantIds.forEach((id, lane) => {
    Object.assign(state.players.get(id), { lane, hearts: 0, fieldScore: 0 });
  });
  startDive(state, round);
  return round;
}

export function act(state, p, input, round) {
  if (!round || round.outcome || !validAction(state, p, input, 'dive') ||
      input.wave !== state.dive.wave || state.players.get(p.id) !== p) return;
  if (input.action !== 'surface' || !diveAction(state, p, 0)) return;
  p.actionAtMs = state.roundElapsedMs;
  p.diveStatus = 'rising';
}

function resolve(state, round, players) {
  const now = state.roundElapsedMs, elapsed = diveTime(state);
  if (now >= round.strike - WARNING_MS) {
    state.dive.biteAt = round.strike;
    state.gameStage = now >= round.strike ? 'splash' : 'danger';
  }
  for (const p of players) {
    // A single simulation step can cross both deadlines. Resolve the
    // actual arrival first, giving the diver an exact tie with the bite.
    if (p.diveStatus === 'rising') {
      const back = p.actionAtMs + swimTime(p.actionAtMs - (state.dive.wave - 1) * TIDE_MS);
      if (back <= Math.min(now, round.strike)) {
        if (round.strike - back <= 250) credit(round, p.id, 'closeDives');
        p.fieldScore += p.haul;
        p.haul = 0;
        p.diveStatus = 'banked';
      }
    }
    if (!['diving', 'rising'].includes(p.diveStatus)) continue;
    if (now >= round.strike) {
      p.diveStatus = 'bitten';
      p.haul = 0;
    } else if (p.diveStatus === 'diving') {
      const rows = Math.min(5, Math.floor(elapsed / 1000));
      p.haul = rows * (rows + 1) / 2;
    }
  }
}

export function updateRound(state, round, { dtMs }) {
  if (round.outcome) return round.outcome;
  const players = round.participantIds.map(id => state.players.get(id)).filter(Boolean);
  const end = Math.min(state.gameEndsMs, state.roundElapsedMs + (Number.isFinite(dtMs) ? Math.max(0, dtMs) : 0));
  do {
    state.roundElapsedMs = Math.min(end, state.stageEndsMs);
    resolve(state, round, players);
    if (!players.length || state.roundElapsedMs >= state.gameEndsMs) {
      return rankedResult(state, round, 'fieldScore', 'pearls');
    }
    if (state.roundElapsedMs === state.stageEndsMs) startDive(state, round);
  } while (state.roundElapsedMs < end);
  return null;
}
