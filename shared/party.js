export const MINIGAMES = Object.freeze({ platform: 'Stay on the Platform', rope: 'Jump Wheel',
  windup: 'Wind-up Rally', runner: 'Dash & Duck', pattern: 'Draw the Pattern' });
export const GAME_CHOICES = Object.freeze(Object.keys(MINIGAMES));
export const GAME_SELECTION = Object.freeze({ vote: 'Party vote', sequential: 'Sequential', random: 'True random' });
export const MAP_CHOICES = ['classic', 'small', 'large', 'shaped'];
export const INTRO_MS = 8000;
export const RESULTS_MS = 6000;
export const VOTE_MS = 5000;
export const DISBAND_CODE = 4012;
export const KICK_CODE = 4011;

export function canChooseColor(phase) {
  return ['lobby', 'gameVote', 'mapVote', 'waiting'].includes(phase);
}

export function canMoveInParty(phase, player, gameId) {
  return Boolean(player?.connected && (phase === 'lobby' ||
    (phase === 'playing' && !['rope', 'windup'].includes(gameId) && player.participating &&
      (player.alive ? gameId !== 'runner' && !(gameId === 'pattern' && player.traceDone) : gameId === 'runner'))));
}
