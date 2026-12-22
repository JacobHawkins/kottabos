export const BOAT_NAMES = ['Sun', 'Moon', 'Star'];
export const BOARDING_MS = 4300;
export const REVEAL_MS = 1650;
export const GHOST_LOCK_MS = 2000;

export function ferryAction(state, me, index) {
  if (state?.gameId !== 'ferry' || state.phase !== 'playing' || state.gameStage !== 'boarding' ||
      !me?.connected || !me.participating || !Number.isInteger(index) || index < 0 || index >= BOAT_NAMES.length) return null;
  const left = state.stageEndsMs - state.roundElapsedMs;
  if (left <= 0) return null;
  if (!me.alive) {
    if (left <= GHOST_LOCK_MS) return null;
    const players = typeof state.players.values === 'function' ? state.players.values() : Object.values(state.players);
    for (const p of players) {
      if (p.participating && !p.alive && p.ferryBoat === index && p.id !== me.id) return null;
    }
  }
  return { round: state.round, bell: state.ferryBell, action: me.alive ? 'board' : 'ghost', boat: index };
}
