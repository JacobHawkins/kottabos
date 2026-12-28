export const PUNCH_RANGE = 64;
export const PUNCH_COOLDOWN_MS = 2000;
export const STUN_MS = 800;
export const PUNCH_IMMUNITY_MS = 1000;

export function isPunchGame(gameId) {
  return gameId === 'platform' || gameId === 'territory' || gameId === 'bites';
}

export function punchAction(state, me) {
  if (!isPunchGame(state?.gameId) || state.phase !== 'playing' || !me?.connected || !me.participating ||
      !me.alive || (state.gameEndsMs > 0 && state.roundElapsedMs >= state.gameEndsMs) ||
      me.stunnedUntilMs > state.roundElapsedMs ||
      me.actionAtMs + PUNCH_COOLDOWN_MS > state.roundElapsedMs) return null;
  // Echo the previous swing to reject delayed duplicates after the cooldown.
  return { action: 'punch', round: state.round, previous: Math.round(me.actionAtMs) };
}
