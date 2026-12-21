import { NEXT_JUMP_MS } from '../shared/rope.js';

// The 480 ms arc clears contact from about 57 to 423 ms after takeoff.
// Leave a simulation tick at each end. A fixed lead stays useful as the
// interval shortens, unlike triggering on a percentage of the rotation.
const OPEN_MS = 390;
const CLOSE_MS = 90;

export function jumpCue(state, player, now, jumpedAt, latency) {
  if (state.phase !== 'playing' || !player?.connected || !player.participating || !player.alive) return null;
  const duration = state.ropeHitMs - state.ropeStartMs;
  const elapsed = now - state.ropeStartMs;
  // Allow for the snapshot coming down and the button press going back up.
  const lead = Math.min(200, Math.max(0, latency));
  const remaining = duration - elapsed - lead;
  const fill = Math.max(0, Math.min(1, elapsed / Math.max(1, duration - lead - OPEN_MS)));
  const airborne = jumpedAt >= 0 && now - jumpedAt < NEXT_JUMP_MS;
  if (remaining > OPEN_MS && state.ropeSwing > 1 && elapsed < Math.min(260, duration / 4)) {
    return { kind: player.dingAtMs === state.ropeStartMs ? 'miss' : 'clear', fill };
  }
  if (airborne) return { kind: 'air', fill };
  if (remaining > OPEN_MS) return { kind: 'ready', fill };
  return { kind: remaining >= CLOSE_MS ? 'jump' : 'wait', fill: 1 };
}
