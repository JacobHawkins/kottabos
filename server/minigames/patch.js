import { prepare, validAction } from './arcade-common.js';
import { rankedOutcome } from './scoring.js';
import { PATCHES, PATCH_COUNT, TURN_MS, REVEAL_MS, patchAction } from '../../shared/patch.js';

function begin(state, round, players, kind) {
  state.gameStage = 'turn';
  state.stageEndsMs = state.roundElapsedMs + TURN_MS;
  state.patchIndex++;
  state.patchKind = kind;
  round.turns.clear();
  const offset = round.pick(4);
  players.forEach((p, index) => {
    p.patchLocked = false;
    p.patchVote = -1;
    p.dingAtMs = -1;
    if (!p.alive) return;
    // Start everyone with a clockwise quarter-turn. Later poses vary by
    // seat, but everyone needs the same minimum number of turns per cutout.
    const first = state.patchIndex === 1;
    const turn = first ? 1 : state.patchIndex % 3 === 0 ? 2 : (offset + index) % 2 ? 1 : 3;
    p.patchAngle = first ? 0 : (offset + index) % 4;
    p.patchTarget = (p.patchAngle + turn) % 4;
  });
}

export function createRound(state) {
  const round = prepare(state, { name: 'Button Cottage', columns: 22, rows: 15,
    duration: PATCH_COUNT * (TURN_MS + REVEAL_MS) });
  round.turns = new Map();
  state.patchIndex = 0;
  for (const p of state.players.values()) {
    p.hearts = p.participating ? 3 : 0;
    p.fieldScore = 0;
  }
  begin(state, round, [...state.players.values()], 0);
  return round;
}

export function act(state, p, input, round) {
  if (!round || round.outcome || !validAction(state, p, input, 'patch') || state.players.get(p.id) !== p ||
      input.patch !== state.patchIndex || !round.participantIds.includes(p.id)) return false;
  const allowed = patchAction(state, p, input.index);
  if (!allowed || allowed.action !== input.action) return false;
  if (allowed.action === 'fabric') p.patchVote = allowed.index;
  else if (allowed.action === 'stitch') p.patchLocked = true;
  else {
    const count = round.turns.get(p.id) ?? 0;
    if (count >= 24) return false;
    round.turns.set(p.id, count + 1);
    p.patchAngle = (p.patchAngle + (allowed.index === 0 ? 3 : 1)) % 4;
  }
  return true;
}

function choosePatch(state, round, players) {
  const votes = PATCHES.map(() => 0);
  for (const p of players) if (!p.alive && p.patchVote >= 0) votes[p.patchVote]++;
  const high = Math.max(...votes);
  if (!high) return (state.patchKind + 1) % PATCHES.length;
  const winners = votes.map((_, index) => index).filter(i => votes[i] === high);
  return winners[round.pick(winners.length)];
}

function reveal(state, players) {
  state.gameStage = 'reveal';
  state.stageEndsMs = state.roundElapsedMs + REVEAL_MS;
  for (const p of players) {
    if (!p.alive) continue;
    if (p.patchLocked && p.patchAngle === p.patchTarget) p.fieldScore++;
    else {
      p.dingAtMs = state.roundElapsedMs;
      p.hearts--;
      p.alive = p.hearts > 0;
    }
  }
}

export function updateRound(state, round, { dtMs }) {
  if (round.outcome) return round.outcome;
  const players = round.participantIds.map(id => state.players.get(id)).filter(Boolean);
  const end = Math.min(state.gameEndsMs, state.roundElapsedMs + (Number.isFinite(dtMs) ? Math.max(0, dtMs) : 0));
  while (true) {
    if (state.gameStage === 'turn') {
      const allLocked = players.every(p => !p.alive || p.patchLocked);
      const deadline = allLocked ? Math.max(state.roundElapsedMs, state.stageEndsMs - TURN_MS + 1200) : state.stageEndsMs;
      if (end < deadline) break;
      state.roundElapsedMs = deadline;
      reveal(state, players);
    }
    if (end < state.stageEndsMs) break;
    state.roundElapsedMs = state.stageEndsMs;
    if (state.patchIndex >= PATCH_COUNT || !players.some(p => p.alive)) {
      const metrics = Object.fromEntries(players.map(p => [p.id, {
        value: p.fieldScore, label: p.fieldScore + (p.fieldScore === 1 ? ' match' : ' matches'),
      }]));
      return rankedOutcome(state, round, metrics);
    }
    begin(state, round, players, choosePatch(state, round, players));
  }
  state.roundElapsedMs = end;
  return null;
}
