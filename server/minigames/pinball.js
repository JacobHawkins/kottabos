import { STEP_MS } from '../../shared/constants.js';
import {
  PIN, BUMPERS, ballSpeed, bumperRadius, flipperUp, goalAngle, goalAt, pinballAction,
} from '../../shared/pinball.js';
import { entity, prepare, survivalResult, validAction } from './arcade-common.js';

// Cycle through occupied goals starting from a random seat. A new ball
// telegraphs its serve outside the bumper triangle before rolling forward.
function serve(state, round, ball, offset = 0) {
  for (let n = 0; n < round.participantIds.length; n++) {
    const lane = round.next++ % round.participantIds.length;
    const player = state.players.get(round.participantIds[lane]);
    if (!player?.alive) continue;
    const angle = goalAngle(lane, state.laneCount);
    Object.assign(ball, { x: PIN.x + 147 * Math.cos(angle), y: PIN.y + 147 * Math.sin(angle),
      power: angle, due: state.roundElapsedMs + 1500 + offset, owner: player.id });
    return;
  }
}

export function createRound(state) {
  const round = prepare(state, PIN);
  round.next = round.pick(Math.max(1, state.laneCount));
  round.participantIds.forEach((id, lane) => {
    const angle = goalAngle(lane, state.laneCount);
    Object.assign(state.players.get(id), { lane, hearts: 2, hitAtMs: -10000,
      x: PIN.x + PIN.edge * Math.cos(angle), y: PIN.y + PIN.edge * Math.sin(angle) });
  });
  for (const { x, y } of BUMPERS) entity(state, round, { x, y, kind: 'bumper', power: -10000 });
  for (let i = 0; i < Math.ceil(state.laneCount / 2); i++) {
    serve(state, round, entity(state, round, { kind: 'ball' }), i * 380);
  }
  return round;
}

export function act(state, p, input, round) {
  if (!round || round.outcome || !validAction(state, p, input, 'pinball') || state.players.get(p.id) !== p ||
      round.participantIds[p.lane] !== p.id) return false;
  const allowed = pinballAction(state, p, input.index);
  if (!allowed || input.action !== allowed.action || input.ready !== allowed.ready) return false;
  p.actionAtMs = state.roundElapsedMs;
  if (p.alive) p.charge = input.index === 0 ? -1 : 1;
  else Object.assign(state.entities[input.index], { owner: p.id, due: p.actionAtMs + PIN.warningMs });
  return true;
}

function reflect(ball, nx, ny) {
  const vx = Math.cos(ball.power), vy = Math.sin(ball.power);
  const dot = vx * nx + vy * ny;
  if (dot < 0) ball.power = Math.atan2(vy - 2 * dot * ny, vx - 2 * dot * nx);
}

function roll(state, round, ball, from, now, eliminated) {
  if (ball.owner && !state.players.get(ball.owner)?.alive) return serve(state, round, ball);
  if (now < ball.due) return;
  ball.owner = '';
  // Re-serve a ball trapped in a loop of rebounds off vacant goal sectors.
  if (now - ball.due > 5500) return serve(state, round, ball);
  const length = ballSpeed(now) * (now - Math.max(from, ball.due)) / 1000;
  ball.x += Math.cos(ball.power) * length;
  ball.y += Math.sin(ball.power) * length;
  for (let i = 0; i < BUMPERS.length; i++) {
    const b = state.entities[i], r = bumperRadius(b, now) + PIN.radius;
    const dx = ball.x - b.x, dy = ball.y - b.y, d = Math.hypot(dx, dy);
    if (d >= r) continue;
    const nx = d ? dx / d : 1, ny = d ? dy / d : 0;
    ball.x = b.x + nx * r;
    ball.y = b.y + ny * r;
    reflect(ball, nx, ny);
    b.power = now;
  }

  const x = ball.x - PIN.x, y = ball.y - PIN.y, radius = Math.hypot(x, y);
  if (radius < PIN.edge) return;
  const angle = Math.atan2(y, x);
  const lane = goalAt(angle, state.laneCount);
  const p = state.players.get(round.participantIds[lane]);
  const nx = x / radius, ny = y / radius;
  ball.x = PIN.x + nx * PIN.edge;
  ball.y = PIN.y + ny * PIN.edge;
  if (!p?.alive || p.immuneUntilMs > now) {
    reflect(ball, -nx, -ny);
    return;
  }
  if (flipperUp(p, now)) {
    ball.power = angle + Math.PI + .48 * p.charge;
    ball.due = now;
    p.dingAtMs = now;
    return;
  }
  p.hitAtMs = now;
  p.immuneUntilMs = now + 1300;
  p.hearts--;
  if (!p.hearts) {
    p.alive = false;
    p.actionAtMs = -10000;
    eliminated.push(p.id);
  }
  serve(state, round, ball);
}

export function updateRound(state, round, { dtMs }) {
  if (round.outcome) return round.outcome;
  const delta = Number.isFinite(dtMs) ? Math.max(0, dtMs) : 0;
  const end = Math.min(state.gameEndsMs, state.roundElapsedMs + delta);
  do {
    const eliminated = [];
    const until = Math.min(end, state.roundElapsedMs + STEP_MS);
    // A ball moves less than half a radius per contact step. Resolve all
    // the hits in this simulation tick before testing for a last survivor.
    while (state.roundElapsedMs < until) {
      const from = state.roundElapsedMs;
      const now = state.roundElapsedMs = Math.min(until, from + STEP_MS / 3);
      for (const entity of state.entities) {
        if (entity.kind === 'ball') roll(state, round, entity, from, now, eliminated);
        else if (entity.owner && now >= entity.due + PIN.pulseMs) entity.owner = '';
      }
    }
    const result = survivalResult(state, round, eliminated);
    if (result) return result;
  } while (state.roundElapsedMs < end);
  return null;
}
