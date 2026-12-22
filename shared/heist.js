import { PLAYER_RADIUS } from './constants.js';
import { normalizeInput } from './movement.js';

export const HEIST = { columns: 16, rows: 10, size: 48, name: 'Ruby Cove', duration: 45_000 };
export const LAMP = { x: 384, y: -16 };
export const MIRRORS = [{ x: 0, y: 116 }, { x: 384, y: 480 }, { x: 768, y: 116 }];
export const DOCK = { x: 278, y: 408, width: 212 };
export const RUBY = { x: 384, y: 86, power: 5 };
export const COVER = [
  { x: 172, y: 116, r: 30 }, { x: 596, y: 116, r: 30 },
  { x: 302, y: 198, r: 28, boat: true }, { x: 466, y: 198, r: 28, boat: true },
  { x: 120, y: 300, r: 34 }, { x: 648, y: 300, r: 34 },
];
export const SWEEP_MS = 7500;
export const FLASH_MS = 700;
export const BEAM_HALF_ANGLE = .075;
export const REFLECTION_RADIUS = 17;
const START_MS = 1600, CROSS_MS = 5200, ARC = 1.54;
const edges = { width: HEIST.columns * HEIST.size, height: HEIST.rows * HEIST.size };

export function onDock(p) {
  return p.y >= DOCK.y && p.x >= DOCK.x && p.x <= DOCK.x + DOCK.width;
}

export function moveHeist(position, input, dtMs, arena, state, player = position) {
  const d = normalizeInput(input);
  const speed = Math.max(105, 186 - (player.haul || 0) * 12);
  const distance = Number.isFinite(dtMs) ? Math.min(HEIST.duration, Math.max(0, dtMs)) * speed / 1000 : 0;
  let { x, y } = position;
  // Project onto the rim of solid cover. Short steps also handle diagonal
  // movement and prediction replay without tunnelling through a boat.
  for (let left = distance; left > 0; left -= 8) {
    const step = Math.min(left, 8);
    x = Math.max(PLAYER_RADIUS, Math.min(arena.width - PLAYER_RADIUS, x + step * d.x));
    y = Math.max(PLAYER_RADIUS, Math.min(arena.height - PLAYER_RADIUS, y + step * d.y));
    for (const c of COVER) {
      const len = Math.hypot(x - c.x, y - c.y), limit = c.r + PLAYER_RADIUS;
      if (len >= limit) continue;
      x = c.x + (len ? (x - c.x) / len : 1) * limit;
      y = c.y + (len ? (y - c.y) / len : 0) * limit;
    }
  }
  return { x, y };
}

// Measure angles from vertical so zero points straight down the beach.
export function sweepAt(ms) {
  const sweep = Math.floor(ms / SWEEP_MS);
  const phase = (ms % SWEEP_MS - START_MS) / CROSS_MS;
  const direction = sweep % 2 ? -1 : 1;
  return { sweep, direction, active: phase >= 0 && phase < 1,
    angle: direction * ARC * (Math.max(0, Math.min(1, phase)) * 2 - 1) };
}

export function mirrorTime(sweep, index) {
  const m = MIRRORS[index];
  const angle = Math.atan2(m.x - LAMP.x, m.y - LAMP.y);
  return Math.round(sweep * SWEEP_MS + START_MS + CROSS_MS * (1 + (sweep % 2 ? -angle : angle) / ARC) / 2);
}

// Finite segment from the lamp or a mirror to a player's feet. The static
// shadow markings use this same visibility test as the authoritative hit.
export function sheltered(p, origin = LAMP) {
  const dx = p.x - origin.x, dy = p.y - origin.y, length2 = dx * dx + dy * dy;
  for (const c of COVER) {
    const x = c.x - origin.x, y = c.y - origin.y;
    const along = x * dx + y * dy;
    if (along > 0 && along < length2 && (x * dy - y * dx) ** 2 <= c.r ** 2 * length2) return true;
  }
  return false;
}

export function inBeam(p, beam) {
  if (!beam.active) return false;
  const angle = Math.atan2(p.x - LAMP.x, p.y - LAMP.y);
  return Math.abs(beam.angle - angle) <= BEAM_HALF_ANGLE && !sheltered(p);
}

// Clip each light ray at the first object or shoreline. The renderer uses
// this for the cone, and both sides use it for the exact reflected segment.
export function rayEnd(origin, dx, dy) {
  let length = Math.min(dx > 0 ? (edges.width - origin.x) / dx : dx < 0 ? -origin.x / dx : Infinity,
    dy > 0 ? (edges.height - origin.y) / dy : dy < 0 ? -origin.y / dy : Infinity);
  for (const c of COVER) {
    const x = c.x - origin.x, y = c.y - origin.y;
    const along = x * dx + y * dy;
    const chord = c.r ** 2 - (x * dy - y * dx) ** 2;
    if (along > 0 && chord >= 0) length = Math.min(length, along - Math.sqrt(chord));
  }
  return { x: origin.x + length * dx, y: origin.y + length * dy };
}

export function reflection(mirror) {
  const bottom = mirror.y === edges.height;
  const dx = bottom ? mirror.power * .55 : mirror.x ? -1 : 1;
  const dy = bottom ? -1 : .55 + .1 * mirror.power;
  const length = Math.hypot(dx, dy);
  return rayEnd(mirror, dx / length, dy / length);
}

export function inReflection(p, mirror) {
  const end = reflection(mirror);
  const dx = end.x - mirror.x, dy = end.y - mirror.y;
  const x = p.x - mirror.x, y = p.y - mirror.y;
  const along = (x * dx + y * dy) / (dx * dx + dy * dy);
  return along >= 0 && along <= 1 && Math.hypot(x - along * dx, y - along * dy) <= REFLECTION_RADIUS &&
    !sheltered(p, mirror);
}

export function heistAction(state, me, index) {
  if (state?.gameId !== 'heist' || state.phase !== 'playing' || !me?.connected || !me.participating || me.alive ||
      !Number.isInteger(index) || index < 0 || index >= MIRRORS.length) return null;
  const mirror = state.entities[index];
  if (mirror?.kind !== 'mirror' || mirror.owner) return null;
  let sweep = Math.floor(state.roundElapsedMs / SWEEP_MS);
  if (mirrorTime(sweep, index) - state.roundElapsedMs < 1200) sweep++;
  if (sweep * SWEEP_MS >= state.gameEndsMs) return null;
  if (state.entities.some(m => m.kind === 'mirror' && m.owner === me.id && Math.floor(m.due / SWEEP_MS) === sweep)) return null;
  return { action: 'mirror', round: state.round, index, sweep };
}
