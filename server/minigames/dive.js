import { randomInt } from 'node:crypto';
import { DiveState } from '../state.js';
import { BONUS_LOCK, DEPTHS, TIDES, TIDE_MS, WARNING_MS, diveAction, diveTime, swimTime } from '../../shared/dive.js';
import { prepare, rankedResult, validAction } from './arcade-common.js';

function startDive(state, round) {
  const wave = ++state.dive.wave;
  state.stageEndsMs = wave * TIDE_MS;
  state.gameStage = 'descend';
  state.dive.biteAt = -1;
  // Keep the strike time server-side until the fin breaks the water.
  round.strike = (wave - 1) * TIDE_MS + 3150 + round.pick(3100);
  round.locked = false;
  state.dive.bonuses.clear();
  state.dive.bonuses.push(0, 0, 0);
  for (const p of state.players.values()) {
    p.diveVote = 0;
    p.haul = 0;
    p.diveStatus = p.alive ? 'diving' : 'out';
  }
}

export function createRound(state, pick = randomInt) {
  const round = prepare(state, { name: 'Pearl Reef', columns: 24, rows: 16, duration: TIDES * TIDE_MS });
  round.pick = pick;
  state.dive = new DiveState({ wave: 0 });
  round.participantIds.forEach((id, lane) => {
    Object.assign(state.players.get(id), { lane, hearts: 2, fieldScore: 0 });
  });
  startDive(state, round);
  return round;
}

export function act(state, p, input, round) {
  if (!round || round.outcome || !validAction(state, p, input, 'dive') ||
      input.wave !== state.dive.wave || state.players.get(p.id) !== p) return;
  const index = input.action === 'pearl' ? DEPTHS.indexOf(input.depth) : 0;
  const allowed = diveAction(state, p, index);
  if (!allowed || input.action !== allowed.action) return;
  if (input.action === 'pearl') p.diveVote = input.depth;
  else {
    p.actionAtMs = state.roundElapsedMs;
    p.diveStatus = 'rising';
  }
}

function resolve(state, round, players) {
  const now = state.roundElapsedMs, elapsed = diveTime(state);
  if (!round.locked && elapsed >= BONUS_LOCK) {
    for (const p of players) {
      if (p.diveVote) state.dive.bonuses[DEPTHS.indexOf(p.diveVote)] += 2;
    }
    round.locked = true;
  }
  if (now >= round.strike - WARNING_MS) {
    state.dive.biteAt = round.strike;
    state.gameStage = now >= round.strike ? 'splash' : 'danger';
  }
  for (const p of players) {
    if (p.diveStatus === 'rising') {
      const back = p.actionAtMs + swimTime(p.actionAtMs - (state.dive.wave - 1) * TIDE_MS);
      if (back <= Math.min(now, round.strike)) {
        p.fieldScore += p.haul;
        p.haul = 0;
        p.diveStatus = 'banked';
      }
    }
    if (!['diving', 'rising'].includes(p.diveStatus)) continue;
    if (now >= round.strike) {
      p.diveStatus = 'bitten';
      p.haul = 0;
      p.hearts--;
      p.alive = p.hearts > 0;
    } else if (p.diveStatus === 'diving') {
      const rows = Math.min(5, Math.floor(elapsed / 1000));
      p.haul = rows * (rows + 1) / 2;
      DEPTHS.forEach((d, i) => { if (rows >= d) p.haul += state.dive.bonuses[i]; });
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
    if (!players.some(p => p.alive) || state.roundElapsedMs >= state.gameEndsMs) {
      return rankedResult(state, round, 'fieldScore', 'pearls');
    }
    if (state.roundElapsedMs === state.stageEndsMs) startDive(state, round);
  } while (state.roundElapsedMs < end);
  return null;
}
