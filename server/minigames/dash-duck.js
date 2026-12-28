import { RUN_JUMP_MS, DUCK_MS, RUNNER_X, SPEED_SHOT_MS, MAX_RUN_SPEED, jumpArc } from '../../shared/arcade.js';
import { livingIds } from './last-standing.js';
import { credit } from './activity.js';
import { prepare, entity, removeEntity, validAction, cooldown, tick, moveCursor, survivalResult } from './arcade-common.js';

export function createRound(state) {
  const round = prepare(state, { columns: 20, rows: 16, name: 'Obstacle sprint', duration: 75_000 });
  round.lanes = new Map();
  round.obstacles = [];
  round.participantIds.forEach((id, i) => {
    const lane = 40 + (i + .5) * 448 / round.participantIds.length;
    Object.assign(state.players.get(id), { x: RUNNER_X, y: lane, lane, runSpeed: 1 });
    round.lanes.set(id, { spawnAtMs: 700, index: 0 });
  });
  return round;
}

// All lanes see the same sequence, even when one is several obstacles ahead.
function spawn(state, round, p) {
  const now = state.roundElapsedMs, lane = round.lanes.get(p.id);
  if (now < lane.spawnAtMs) return;
  if (lane.index === round.obstacles.length) round.obstacles.push(round.pick(2) ? 'hurdle' : 'bar');
  const kind = round.obstacles[lane.index++];
  // Ease into the sprint, then cut 20 ms of travel and 12.5 ms of spacing
  // each second. Without speed shots there's still time to recover from a duck.
  const travel = Math.max(1100, 2500 - now / 50) / p.runSpeed;
  entity(state, round, { owner: p.id, kind, due: now + travel, power: travel });
  lane.spawnAtMs = now + Math.max(740, 1600 - now / 80) / p.runSpeed;
}

function speedUp(state, round, target) {
  const now = state.roundElapsedMs, lane = round.lanes.get(target.id);
  const speed = Math.min(MAX_RUN_SPEED, target.runSpeed + .5);
  const ratio = target.runSpeed / speed;
  target.runSpeed = speed;
  target.immuneUntilMs = now + 2000;
  lane.spawnAtMs = now + (lane.spawnAtMs - now) * ratio;
  // Scale both times equally so the obstacle accelerates from its current
  // position. Already crossed obstacles must never hit a second time.
  for (const obstacle of state.entities) {
    if (obstacle.owner !== target.id || obstacle.due <= now) continue;
    obstacle.due = now + (obstacle.due - now) * ratio;
    obstacle.power *= ratio;
  }
}

export function act(state, p, input, round) {
  if (!validAction(state, p, input, 'runner') || !round || round.outcome) return;
  const now = state.roundElapsedMs;
  if (p.alive) {
    if (now < p.duckUntilMs || p.jumpedAtMs >= 0 && now - p.jumpedAtMs < RUN_JUMP_MS) return;
    if (input.action === 'jump') p.jumpedAtMs = now;
    if (input.action === 'duck') p.duckUntilMs = now + DUCK_MS;
  } else if (input.action === 'speed' && cooldown(state, p, SPEED_SHOT_MS)) {
    const targets = livingIds(state, round).map(id => state.players.get(id))
      .filter(target => Math.hypot(target.x - p.x, target.y - p.y) <= 28 &&
        target.immuneUntilMs <= now && target.runSpeed < MAX_RUN_SPEED)
      .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y));
    if (targets[0]) speedUp(state, round, targets[0]);
  }
}

export function updateRound(state, round, { dtMs, inputs = new Map() }) {
  if (round.outcome) return round.outcome;
  const early = survivalResult(state, round); if (early) return early;
  const before = state.roundElapsedMs;
  tick(state, dtMs);
  for (const id of round.participantIds) {
    const p = state.players.get(id);
    if (!p) continue;
    if (p.alive) spawn(state, round, p);
    else moveCursor(state, p, inputs.get(id), dtMs);
  }
  const eliminated = [];
  for (const obstacle of [...state.entities]) {
    const p = state.players.get(obstacle.owner);
    if (!p?.alive || state.roundElapsedMs > obstacle.due + 240) removeEntity(state, obstacle);
    if (!p?.alive || obstacle.due <= before || obstacle.due > state.roundElapsedMs) continue;
    const dodged = obstacle.kind === 'hurdle' ? jumpArc(p.jumpedAtMs, obstacle.due) >= .45
      : p.duckUntilMs > obstacle.due && p.duckUntilMs - DUCK_MS <= obstacle.due;
    if (dodged) credit(round, p.id, 'dodges');
    else {
      p.hits++;
      p.dingAtMs = obstacle.due;
      if (p.hits >= 3) { p.alive = false; eliminated.push(p.id); }
    }
  }
  return survivalResult(state, round, eliminated);
}
