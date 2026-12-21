import { PLAYER_RADIUS, PLAYER_SPEED } from './constants.js';
import { normalizeInput } from './movement.js';

export const VILLAGE = Object.freeze({ columns: 16, rows: 10, tileSize: 48, width: 768, height: 480 });
export const HOUSES = [{ x: 48, y: 0, width: 144, height: 96 }, { x: 576, y: 0, width: 144, height: 96 }];
export const GATE = { x: 312, y: 48, width: 144, height: 24 };
export const POSTS = [{ x: 288, y: 0, width: 24, height: 72 }, { x: 456, y: 0, width: 24, height: 72 }];
const OPEN_WALLS = [...HOUSES, ...POSTS];
const CLOSED_WALLS = [...OPEN_WALLS, GATE];
export const PLATES = [{ x: 96, y: 264 }, { x: 672, y: 264 }];
export const SPRINGS = [{ x: 216, y: 408 }, { x: 552, y: 408 }];
export const SPRING_MS = 450;
export const BALL_RADIUS = 13;

export function inside(point, box, radius) {
  return point.x > box.x - radius && point.x < box.x + box.width + radius &&
    point.y > box.y - radius && point.y < box.y + box.height + radius;
}

// One fixed step never crosses a whole wall. Resolve axes independently so
// diagonal input slides along houses and the ball can reflect on each face.
export function slide(point, dx, dy, radius, gateOpen) {
  const next = { x: point.x + dx, y: point.y };
  const walls = gateOpen ? OPEN_WALLS : CLOSED_WALLS;
  for (const box of walls) {
    if (inside(next, box, radius)) next.x = dx > 0 ? box.x - radius : box.x + box.width + radius;
  }
  next.x = Math.max(radius, Math.min(VILLAGE.width - radius, next.x));
  next.y += dy;
  for (const box of walls) {
    if (inside(next, box, radius)) next.y = dy > 0 ? box.y - radius : box.y + box.height + radius;
  }
  next.y = Math.max(radius, Math.min(VILLAGE.height - radius, next.y));
  return next;
}

export function moveVillage(player, input, dtMs, now, gateOpen) {
  const direction = normalizeInput(input);
  let jumpedAtMs = player.jumpedAtMs;
  if (SPRINGS.some(pad => Math.hypot(pad.x - player.x, pad.y - player.y) < 20) &&
      (jumpedAtMs < 0 || now - jumpedAtMs >= SPRING_MS)) jumpedAtMs = now;
  const airborne = jumpedAtMs >= 0 && now - jumpedAtMs < SPRING_MS;
  const dx = direction.x * PLAYER_SPEED * dtMs / 1000;
  const dy = (airborne ? -300 : direction.y * PLAYER_SPEED) * dtMs / 1000;
  return { ...slide(player, dx, dy, PLAYER_RADIUS, gateOpen), jumpedAtMs };
}
