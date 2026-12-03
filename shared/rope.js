export const STRIKES_OUT = 3;
export const WHEEL_POINTS = 8;
export const JUMP_MS = 480;
export const NEXT_JUMP_MS = JUMP_MS;

// Collision and drawing use the same arc. The leading/trailing few frames
// leave the feet low enough for the rope to clip them.
export function jumpHeight(jumpedAt, elapsed) {
  if (jumpedAt < 0) return 0;
  const t = Math.max(0, Math.min(1, (elapsed - jumpedAt) / JUMP_MS));
  return 4 * t * (1 - t);
}

export function inRopeArena(state) {
  return state?.gameId === 'rope' && state.sessionRound > 0 &&
    ['intro', 'countdown', 'playing', 'results'].includes(state.phase);
}
