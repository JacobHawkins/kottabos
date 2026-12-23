import { PLAYER_RADIUS, PLAYER_SPEED } from './constants.js';
import { movePlayer, normalizeInput } from './movement.js';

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
// The village art is drawn at 3× with one tile of padding on each side.
export const WATERFALL = { x: 345, y: 450, width: 78, height: 30 };
export const OBSERVATORY = 'Starfall Observatory';
export const PORTALS = [{ x: 56, y: 224 }, { x: 712, y: 224 }];
export const PIANO = Array.from({ length: 8 }, (_, i) => ({ x: 128 + i * 64, y: 374, width: 64, height: 80 }));
// Number the keys from the left. Both tunes can be walked without leaving the piano.
export const HOME_TUNE = [1, 2, 1];
export const GROVE_TUNE = [6, 7, 8, 7];
export const CENTER_PORTAL = { x: 384, y: 186 };
export const STARS = [
  { x: 132, y: 102 }, { x: 272, y: 182 }, { x: 384, y: 54 }, { x: 496, y: 182 },
  { x: 636, y: 102 }, { x: 560, y: 306 }, { x: 208, y: 306 },
];
export const ALL_STARS = (1 << STARS.length) - 1;
export const GROVE = 'Glowcap Grove';
export const GROVE_EXIT = { x: 384, y: 56 };
export const CAPS = [
  { x: 128, y: 92 }, { x: 640, y: 92 }, { x: 128, y: 388 }, { x: 384, y: 404 }, { x: 640, y: 388 },
];
export const ALL_CAPS = (1 << CAPS.length) - 1;
export const WIND_FLOWERS = [{ x: 84, y: 240 }, { x: 684, y: 240 }];
export const WIND_MS = 1800;

export function near(point, center, radius = 30) {
  return Math.hypot(point.x - center.x, point.y - center.y) < radius;
}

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

export function moveVillage(player, input, dtMs, now, gateOpen, mapName) {
  if (mapName === GROVE) {
    const speed = now < player.windUntilMs ? PLAYER_SPEED * 2 : PLAYER_SPEED;
    const next = movePlayer(player, input, dtMs / 1000, VILLAGE, speed);
    // Only crossing into a flower starts a gust. Staying on it cannot chain boosts.
    const gust = WIND_FLOWERS.some(flower => near(next, flower) && !near(player, flower));
    return { ...next, windUntilMs: gust ? now + WIND_MS : player.windUntilMs };
  }
  if (mapName === OBSERVATORY) {
    const next = movePlayer(player, input, dtMs / 1000, VILLAGE);
    // Emerge just beyond the opposite ring so standing still cannot bounce
    // back and forth. Both the client and server predict the same landing.
    const portal = PORTALS.findIndex(p => near(next, p));
    if (portal !== -1) next.x = PORTALS[1 - portal].x + (portal ? 68 : -68);
    return next;
  }
  const direction = normalizeInput(input);
  let jumpedAtMs = player.jumpedAtMs;
  if (SPRINGS.some(pad => Math.hypot(pad.x - player.x, pad.y - player.y) < 20) &&
      (jumpedAtMs < 0 || now - jumpedAtMs >= SPRING_MS)) jumpedAtMs = now;
  const airborne = jumpedAtMs >= 0 && now - jumpedAtMs < SPRING_MS;
  const dx = direction.x * PLAYER_SPEED * dtMs / 1000;
  const dy = (airborne ? -300 : direction.y * PLAYER_SPEED) * dtMs / 1000;
  return { ...slide(player, dx, dy, PLAYER_RADIUS, gateOpen), jumpedAtMs };
}
