import { isPunchGame } from './field.js';

const freeForAll = Object.freeze({ platform: 'Stay on the Platform', rope: 'Jump Wheel',
  windup: 'Wind-up Rally', runner: 'Dash & Duck', pattern: 'Draw the Pattern',
  rocket: 'Rocket Relay', maze: 'Lantern Run', territory: 'Tile Takeover', bites: 'Bite Hunt', brink: 'Brink',
  fuse: 'Pass the Fuse', ferry: 'Last Ferry', heist: 'Lighthouse Heist',
  stack: 'Stack Shack', echo: 'Echo Orchard',
  dive: 'Deep Dive', patch: 'Patchwork Panic', safari: 'Shutter Safari' });

const coOp = Object.freeze({ ghosts: 'Ghostlight Guild', switches: 'Switch Sprint',
  bakery: 'Bun Brigade', meteors: 'Meteor Guard', moving: 'Moving Day', critters: 'The Usual Critters',
  pantry: "Dragon's Pantry", railway: 'Railway Ruckus', knight: 'Two Left Feet', gap: 'Mind the Gap',
  flock: 'Flock Together', sender: 'Return to Sender' });
export const GAME_CATEGORIES = Object.freeze({ 'Free-for-all': freeForAll, 'Co-op': coOp });
export const MINIGAMES = Object.freeze(Object.assign({}, ...Object.values(GAME_CATEGORIES)));
export const GAME_CHOICES = Object.freeze(Object.keys(MINIGAMES));
export const GAME_SELECTION = Object.freeze({ vote: 'Party vote', sequential: 'Sequential', random: 'Shuffle' });
export const SESSION_FORMATS = Object.freeze({
  quick: { name: 'Quick Blast', rounds: 5 },
  party: { name: 'Party Night', rounds: 10 },
  championship: { name: 'Championship', rounds: 15 },
  endless: { name: 'Endless', rounds: 0 },
});
export const GAME_POOLS = Object.freeze({
  all: 'All minigames', competitive: 'Competitive only', coop: 'Cooperative only',
});

export function gamesForPool(pool) {
  if (pool === 'all') return GAME_CHOICES;
  return Object.keys(pool === 'coop' ? coOp : freeForAll);
}

export function isLastRound(state) {
  const limit = SESSION_FORMATS[state.session.sessionFormat].rounds;
  return limit > 0 && state.sessionRound === limit;
}
export const INTRO_MS = 24_000;
export const RESULTS_MS = 6000;
export const LEADERBOARD_INTERVAL = 5;
export const LEADERBOARD_MS = 120_000;
export const VOTE_MS = 5000;
export const DISBAND_CODE = 4012;
export const KICK_CODE = 4011;

export function isCoop(gameId) {
  return Object.hasOwn(coOp, gameId);
}

export function canChooseColor(phase) {
  return ['lobby', 'gameVote', 'waiting'].includes(phase);
}

export function canMoveInParty(phase, player, gameId, elapsedMs = 0) {
  if (!player?.connected) return false;
  if (phase === 'lobby') return true;
  if (phase !== 'playing' || !player.participating) return false;
  if (gameId === 'runner') return !player.alive;
  if (!player.alive || ['rope', 'windup', 'rocket', 'ferry', 'stack', 'echo',
    'dive', 'patch', 'safari', 'critters', 'railway', 'knight', 'gap'].includes(gameId)) return false;
  if (gameId === 'maze') return player.finishedAtMs < 0 && player.stunnedUntilMs <= elapsedMs;
  if (isPunchGame(gameId)) return !(player.stunnedUntilMs > elapsedMs);
  return gameId !== 'pattern' || !player.traceDone;
}
