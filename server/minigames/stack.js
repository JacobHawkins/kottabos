import { StackRoom } from '../state.js';
import { prepare, validAction } from './arcade-common.js';
import { rankedOutcome } from './scoring.js';
import { STACK_FLOORS, SWING_MS, SETTLE_MS, ROOMS, stackAction, stackVotes, craneX, massOffset } from '../../shared/stack.js';

function nextRoom(state, round, players) {
  const counts = stackVotes(players);
  const high = Math.max(...counts);
  if (!high) return (state.stackRoom + 1) % ROOMS.length;
  const tied = counts.map((votes, i) => i).filter(i => counts[i] === high);
  return tied[round.pick(tied.length)];
}

function beginSwing(state, players, at, kind) {
  state.gameStage = 'swing';
  state.stackFloor++;
  state.stackRoom = kind;
  state.stageEndsMs = at + SWING_MS;
  for (const p of players) {
    p.stackVote = -1;
    p.stackResult = '';
    p.stackDropX = 0;
    p.actionAtMs = -1;
  }
}

export function createRound(state) {
  const round = prepare(state, { name: 'Sunrise Works', columns: 22, rows: 17,
    duration: STACK_FLOORS * (SWING_MS + SETTLE_MS) });
  for (const p of state.players.values()) {
    p.tower.clear();
    p.centered = 0;
    p.hearts = p.participating ? 3 : 0;
  }
  state.stackFloor = 0;
  beginSwing(state, state.players.values(), 0, 0);
  return round;
}

function miss(p, at, reason) {
  p.actionAtMs = at;
  p.stackResult = reason;
  p.hearts--;
  p.alive = p.hearts > 0;
}

function drop(state, p) {
  const roof = p.tower[p.tower.length - 1];
  const roofX = roof?.x ?? 0;
  const half = ROOMS[roof?.kind ?? 0].half;
  const kind = state.stackRoom;
  const mass = massOffset(kind, roofX);
  p.stackDropX = craneX(state);
  const distance = Math.abs(p.stackDropX + mass - roofX);
  // A room tips if its weight falls outside the last floor's real support.
  // A clean drop snaps into balance, while an overhang stays where it landed.
  if (distance > half) return miss(p, state.roundElapsedMs, 'miss');
  const centered = distance <= 14;
  p.actionAtMs = state.roundElapsedMs;
  p.stackResult = centered ? 'centered' : 'landed';
  if (centered) p.centered++;
  p.tower.push(new StackRoom({ kind, x: centered ? roofX - mass : p.stackDropX, centered }));
}

export function act(state, p, input, round) {
  if (!round || round.outcome || !validAction(state, p, input, 'stack') || state.players.get(p.id) !== p ||
      input.floor !== state.stackFloor || !round.participantIds.includes(p.id)) return false;
  const allowed = stackAction(state, p, input.action === 'drop' ? 0 : input.room);
  if (!allowed || allowed.action !== input.action) return false;
  if (p.alive) drop(state, p);
  else p.stackVote = allowed.room;
  return true;
}

function finish(state, round, players) {
  const metrics = Object.fromEntries(players.map(p => [p.id, {
    value: p.tower.length * (STACK_FLOORS + 1) + p.centered,
    label: p.tower.length + (p.tower.length === 1 ? ' floor' : ' floors') + ' · ' + p.centered + ' centered',
  }]));
  return rankedOutcome(state, round, metrics);
}

export function updateRound(state, round, { dtMs }) {
  if (round.outcome) return round.outcome;
  const players = round.participantIds.map(id => state.players.get(id)).filter(Boolean);
  if (!players.length) return finish(state, round, players);
  const end = Math.min(state.gameEndsMs, state.roundElapsedMs + (Number.isFinite(dtMs) ? Math.max(0, dtMs) : 0));
  while (true) {
    if (state.gameStage === 'swing') {
      // When all builders have dropped, show the landings immediately.
      const waiting = players.filter(p => p.alive && !p.stackResult);
      if (waiting.length && end < state.stageEndsMs) break;
      if (waiting.length) state.roundElapsedMs = state.stageEndsMs;
      for (const p of waiting) miss(p, state.roundElapsedMs, 'timeout');
      state.gameStage = 'settle';
      state.stageEndsMs = state.roundElapsedMs + SETTLE_MS;
    }
    if (end < state.stageEndsMs) break;
    state.roundElapsedMs = state.stageEndsMs;
    if (state.stackFloor === STACK_FLOORS || !players.some(p => p.alive)) return finish(state, round, players);
    beginSwing(state, players, state.roundElapsedMs, nextRoom(state, round, players));
  }
  state.roundElapsedMs = end;
  return null;
}
