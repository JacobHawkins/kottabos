import { randomInt } from 'node:crypto';
import { arenaFor } from '../../shared/arena.js';
import { STEP_MS } from '../../shared/constants.js';
import { FUSE_MS, GUST_COOLDOWN_MS, GUST_RADIUS, GUST_TRAIL_MS, GUST_WARNING_MS,
  fuseHearts, gustAngle, moveFuse } from '../../shared/fuse.js';
import { entity, prepare, removeEntity, survivalResult, validAction } from './arcade-common.js';
import { livingIds } from './last-standing.js';
import { credit, noteSteering } from './activity.js';

const TAG_DISTANCE = 34;
const PROTECTION_MS = 1250;

export function createRound(state, pick = randomInt) {
  const round = prepare(state, { columns: 18, rows: 12, size: 32, name: 'Spark Plaza' });
  round.arena = arenaFor(state);
  round.pick = pick;
  round.passAfter = 0;
  const ids = round.participantIds;
  const hearts = fuseHearts(ids.length);
  // Exactly one heart burns every six seconds, even if the carrier drops.
  state.gameEndsMs = Math.max(1, hearts * ids.length - 1) * FUSE_MS;
  state.stageEndsMs = FUSE_MS;
  state.carrierId = ids.length ? ids[pick(ids.length)] : '';
  for (const p of state.players.values()) {
    p.hearts = p.participating ? hearts : 0;
    p.vx = p.vy = 0;
  }
  ids.forEach((id, index) => {
    const a = 2 * Math.PI * index / ids.length;
    const p = state.players.get(id);
    p.x = Math.round(round.arena.width * (.5 - .34 * Math.cos(a)));
    p.y = Math.round(round.arena.height * (.5 - .34 * Math.sin(a)));
  });
  return round;
}

export function act(state, p, input, round) {
  if (!validAction(state, p, input, 'fuse') || input.action !== 'gust' ||
      p.alive || state.players.get(p.id) !== p || !round?.eliminatedAt?.has(p.id) || round.outcome ||
      input.previous !== p.actionAtMs || state.roundElapsedMs - p.actionAtMs < GUST_COOLDOWN_MS ||
      state.entities.some(e => e.kind === 'gust')) return;
  const { width, height } = round.arena;
  const { fromX, fromY, x, y } = input;
  if (![fromX, fromY, x, y].every(Number.isFinite) ||
      fromX < 0 || fromX > width || fromY < 0 || fromY > height ||
      x < 0 || x > width || y < 0 || y > height) return;
  const angle = gustAngle(input);
  if (angle === null) return;
  // Echo the last accepted integer timestamp to reject delayed duplicates.
  p.actionAtMs = Math.ceil(state.roundElapsedMs);
  entity(state, round, { kind: 'gust', owner: p.id, x: fromX, y: fromY,
    power: angle, due: state.roundElapsedMs + GUST_WARNING_MS });
}

function effects(state, players, before) {
  if (!state.entities.length) return;
  const now = state.roundElapsedMs;
  for (const e of [...state.entities]) {
    if (e.kind === 'gust' && before < e.due && now >= e.due) {
      const dx = Math.cos(e.power), dy = Math.sin(e.power);
      for (const p of players) {
        const offset = (p.y - e.y) * dx - (p.x - e.x) * dy;
        if (Math.abs(offset) <= GUST_RADIUS) {
          p.vx = dx * 700;
          p.vy = dy * 700;
        }
      }
    }
    if (now >= e.due + GUST_TRAIL_MS) removeEntity(state, e);
  }
}

function giveTo(state, round, next, previous) {
  state.carrierId = next.id;
  round.carrierMoved = false;
  next.immuneUntilMs = 0;
  if (previous) previous.immuneUntilMs = state.roundElapsedMs + PROTECTION_MS;
  round.previousId = previous?.id;
  round.passAfter = state.roundElapsedMs + 300;
}

function tryPass(state, round, players, carrier) {
  // Require separation as well as the timer. Two stationary overlapping
  // players cannot keep passing back and forth without another approach.
  const targets = [];
  let closest = TAG_DISTANCE;
  for (const p of players) {
    if (p === carrier) continue;
    const gap = Math.hypot(p.x - carrier.x, p.y - carrier.y);
    if (p.id === round.previousId) {
      if (gap <= TAG_DISTANCE + 6) continue;
      round.previousId = undefined;
    }
    if (p.immuneUntilMs > state.roundElapsedMs || gap > closest) continue;
    if (gap < closest) targets.length = 0;
    closest = gap;
    targets.push(p);
  }
  if (targets.length && state.roundElapsedMs >= round.passAfter) {
    if (carrier.connected && round.carrierMoved && state.stageEndsMs - state.roundElapsedMs <= 1000) {
      credit(round, carrier.id, 'hotPasses');
    }
    giveTo(state, round, targets[targets.length > 1 ? round.pick(targets.length) : 0], carrier);
  }
}

function nextCarrier(state, round, players) {
  const available = players.filter(p => p.immuneUntilMs <= state.roundElapsedMs);
  const pool = available.length ? available : players;
  return pool[round.pick(pool.length)];
}

function pop(state, round, players) {
  const carrier = state.players.get(state.carrierId);
  entity(state, round, { kind: 'pop', x: carrier.x, y: carrier.y, due: state.roundElapsedMs });
  carrier.hearts -= 1;
  carrier.alive = carrier.hearts > 0;
  const result = survivalResult(state, round, carrier.alive ? [] : [carrier.id]);
  if (result) {
    state.carrierId = '';
    return result;
  }
  const others = players.filter(p => p !== carrier);
  giveTo(state, round, nextCarrier(state, round, others), carrier);
  state.stageEndsMs += FUSE_MS;
}

export function updateRound(state, round, { dtMs, inputs = new Map() }) {
  if (round.outcome) return round.outcome;
  const end = Math.min(state.gameEndsMs, state.roundElapsedMs + (Number.isFinite(dtMs) ? Math.max(0, dtMs) : 0));
  let players = livingIds(state, round).map(id => state.players.get(id));
  if (players.length < 2) {
    state.carrierId = '';
    return survivalResult(state, round);
  }
  // Permanent departure passes the burning fuse on without adding time.
  if (!state.players.has(state.carrierId)) giveTo(state, round, nextCarrier(state, round, players));
  while (state.roundElapsedMs < end) {
    const before = state.roundElapsedMs;
    const next = Math.min(end, before + STEP_MS);
    state.roundElapsedMs = next + 1e-7 >= state.stageEndsMs ? state.stageEndsMs : next;
    for (const p of players) {
      const input = p.connected ? inputs.get(p.id) : undefined;
      const to = moveFuse(p, input, state.roundElapsedMs - before, round.arena, state, p);
      if (noteSteering(round, p, input, to) && p.id === state.carrierId) round.carrierMoved = true;
      Object.assign(p, to);
    }
    effects(state, players, before);
    tryPass(state, round, players, state.players.get(state.carrierId));
    if (state.roundElapsedMs >= state.stageEndsMs) {
      const result = pop(state, round, players);
      if (result) return result;
      players = players.filter(p => p.alive);
    }
  }
  return null;
}
