import { BRINK, BRINK_END_MS, BUMP_RADIUS, brinkBounds, moveBrink, onBrink } from '../../shared/brink.js';
import { prepare, survivalResult } from './arcade-common.js';
import { finishRound, livingIds } from './last-standing.js';
import { impactRocks, prepareRocks, startThrowing, throwRock } from './rocks.js';
import { noteSteering } from './activity.js';

export { throwRock as act };

export function createRound(state) {
  const round = prepare(state, { columns: BRINK.columns, rows: BRINK.rows,
    size: BRINK.tileSize, name: 'Brink', duration: BRINK_END_MS });
  round.arena = BRINK;
  prepareRocks(state);
  for (let i = 0; i < BRINK.columns * BRINK.rows; i++) state.tiles.push(0);

  // Equally spaced along a square, all the same distance from the closest edge.
  const low = 112, high = BRINK.width - low;
  round.participantIds.forEach((id, i, ids) => {
    const side = (.5 + 4 * i / ids.length) % 4;
    const along = low + (side % 1) * (high - low);
    const [x, y] = [[low, along], [along, high], [high, BRINK.width - along],
      [BRINK.width - along, low]][Math.floor(side)];
    Object.assign(state.players.get(id), { x, y });
  });
  return round;
}

// Accumulate all contacts from the same snapshot. A crowded collision can't
// pass a newly received impulse through every player in roster order.
function collide(players, now) {
  const changes = players.map(() => ({ x: 0, y: 0, vx: 0, vy: 0, hit: false }));
  for (let i = 0; i < players.length; i++) {
    const a = players[i];
    for (let j = i + 1; j < players.length; j++) {
      const b = players[j];
      const distance = Math.hypot(b.x - a.x, b.y - a.y);
      const overlap = 2 * BUMP_RADIUS - distance;
      if (overlap <= 0) continue;
      const nx = distance ? (b.x - a.x) / distance : 1, ny = distance ? (b.y - a.y) / distance : 0;
      const closing = Math.max(0, (a.vx - b.vx) * nx + (a.vy - b.vy) * ny);
      // Hard hits reward a run-up. Gentle contact still permits a steady push.
      const hit = closing > 80 && now - Math.max(a.hitAtMs, b.hitAtMs) >= 280;
      const impulse = hit ? Math.min(365, closing * 1.35) : closing / 2;
      for (const [index, sign] of [[i, -1], [j, 1]]) {
        const change = changes[index];
        change.x += sign * nx * overlap / 2;
        change.y += sign * ny * overlap / 2;
        change.vx += sign * nx * impulse;
        change.vy += sign * ny * impulse;
        change.hit ||= hit;
      }
    }
  }
  players.forEach((p, i) => {
    const change = changes[i];
    const shift = Math.min(1, BUMP_RADIUS / (Math.hypot(change.x, change.y) || 1));
    p.x += change.x * shift;
    p.y += change.y * shift;
    const vx = p.vx + change.vx, vy = p.vy + change.vy;
    const scale = Math.min(1, 390 / (Math.hypot(vx, vy) || 1));
    p.vx = vx * scale;
    p.vy = vy * scale;
    if (change.hit) p.hitAtMs = now;
  });
}

export function updateRound(state, round, { dtMs, inputs = new Map() }) {
  if (round.outcome) return round.outcome;
  const ids = livingIds(state, round);
  if (ids.length < 2) return finishRound(state, round, ids.length ? 'last-survivor' : 'no-participants');
  const before = state.roundElapsedMs;
  const step = Number.isFinite(dtMs) ? Math.max(0, Math.min(dtMs, BRINK_END_MS - before)) : 0;
  state.roundElapsedMs += step;
  const { inset } = brinkBounds(state.roundElapsedMs);
  const living = ids.map(id => state.players.get(id));
  for (const p of living) {
    const input = p.connected ? inputs.get(p.id) : undefined;
    const next = moveBrink(p, input, step);
    noteSteering(round, p, input, next);
    Object.assign(p, next);
  }
  collide(living.filter(p => onBrink(p, inset)), state.roundElapsedMs);
  impactRocks(state, round, before, living);
  const eliminated = [];
  for (const p of living) {
    if (!onBrink(p, inset)) {
      startThrowing(p, state.roundElapsedMs);
      eliminated.push(p.id);
    }
  }
  return survivalResult(state, round, eliminated);
}
