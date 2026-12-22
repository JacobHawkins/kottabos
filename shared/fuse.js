import { movePlayer } from './movement.js';

export const FUSE_MS = 6000;
export const GUST_WARNING_MS = 750;
export const GUST_COOLDOWN_MS = 4500;
export const GUST_TRAIL_MS = 650;
export const GUST_RADIUS = 48;
export const MIN_DRAG = 24;

export function fuseHearts(count) {
  return count <= 3 ? 3 : count <= 6 ? 2 : 1;
}

// The drag determines a strip across the whole plaza. Length never adds force.
export function gustAngle({ fromX, fromY, x, y }) {
  if (Math.hypot(x - fromX, y - fromY) < MIN_DRAG) return null;
  return Math.atan2(y - fromY, x - fromX);
}

// Predict the same decaying impulse between patches, even after releasing
// the joystick. Solid rails keep feet and the carried fuse inside the court.
export function moveFuse(position, input, dtMs, arena, state, player) {
  const speed = state.carrierId === player.id ? 200 : 170;
  const next = movePlayer(position, input, dtMs / 1000, arena, speed);
  const decay = Math.exp(-dtMs / 140);
  const { vx = 0, vy = 0 } = position;
  const delta = .14 * (1 - decay);
  const remaining = Math.hypot(vx, vy) * decay < 2 ? 0 : decay;
  return {
    x: Math.max(18, Math.min(arena.width - 18, next.x + vx * delta)),
    y: Math.max(18, Math.min(arena.height - 18, next.y + vy * delta)),
    vx: vx * remaining, vy: vy * remaining,
  };
}
