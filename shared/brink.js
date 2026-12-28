import { movePlayer, normalizeInput } from './movement.js';

export const BRINK = Object.freeze({ columns: 9, rows: 9, tileSize: 64, width: 576, height: 576 });
export const BRINK_SPEED = 205;
export const BUMP_RADIUS = 17;
export const ROCK_RADIUS = 36;
export const ROCK_FLIGHT_MS = 850;
export const ROCK_IMPACT_MS = 300;
export const ROCK_COOLDOWN_MS = 4500;
const PERIOD_MS = 8000;
const CLOSE_MS = 1000;
const RINGS = 6;
export const BRINK_END_MS = RINGS * PERIOD_MS;

export function hasRocks(gameId) {
  return gameId === 'platform' || gameId === 'brink' || gameId === 'maze';
}

export function throwingRocks(state, player) {
  return state?.phase === 'playing' && hasRocks(state.gameId) && player?.participating && !player.alive;
}

// The same clock drives the warning, drawing, targeting limits and elimination.
export function brinkBounds(ms) {
  const cycle = Math.floor(ms / PERIOD_MS);
  const phase = ms % PERIOD_MS;
  const step = BRINK.width / (2 * RINGS);
  const remainingMs = Math.max(0, PERIOD_MS - CLOSE_MS - phase);
  const fraction = Math.max(0, (phase - (PERIOD_MS - CLOSE_MS)) / CLOSE_MS);
  const done = ms >= BRINK_END_MS;
  return {
    inset: Math.min(RINGS, cycle + fraction) * step,
    nextInset: Math.min(RINGS, cycle + 1) * step,
    remainingMs: done ? 0 : remainingMs,
    warning: !done && remainingMs > 0 && remainingMs <= 2000,
    closing: !done && remainingMs === 0,
  };
}

export function onBrink({ x, y }, inset) {
  return x > inset && y > inset && x < BRINK.width - inset && y < BRINK.height - inset;
}

// Accelerate towards the desired velocity. A shove can exceed running speed,
// but the same steering limit lets the player brake or recover immediately.
export function moveBrink(p, input, dtMs) {
  const direction = normalizeInput(input);
  const dt = dtMs / 1000;
  const dx = direction.x * BRINK_SPEED - p.vx, dy = direction.y * BRINK_SPEED - p.vy;
  const change = Math.min(1, 740 * dt / (Math.hypot(dx, dy) || 1));
  const vx = p.vx + dx * change, vy = p.vy + dy * change;
  return { x: p.x + vx * dt, y: p.y + vy * dt, vx, vy };
}

// Platforms and bridges have no running inertia. A rock adds a short
// decaying impulse on top of normal movement, including for a dropped seat.
export function movePlatform(p, input, dtMs, arena, steerMs = dtMs) {
  const next = movePlayer(p, input, steerMs / 1000, arena);
  const speed = Math.hypot(p.vx, p.vy);
  if (!speed) return { ...next, vx: 0, vy: 0 };
  const decay = Math.exp(-dtMs / 200);
  const displacement = .2 * (1 - decay);
  const remainder = speed * decay < 2 ? 0 : decay;
  return {
    x: Math.max(.01, Math.min(arena.width - .01, next.x + displacement * p.vx)),
    y: Math.max(.01, Math.min(arena.height - .01, next.y + displacement * p.vy)),
    vx: p.vx * remainder, vy: p.vy * remainder,
  };
}
