import { within } from './coop.js';
import { movePlayer } from './movement.js';

export const PENS = {
  left: { x: 72, y: 212, key: { x: 54, y: 62 } },
  right: { x: 504, y: 212, key: { x: 522, y: 62 } },
};
export const GRASS = [{ x: 162, y: 94 }, { x: 408, y: 304 }, { x: 218, y: 310 }, { x: 378, y: 92 }];
export const KEY_RADIUS = 40;
export const WHISTLE_RANGE = 124;
export const CALL_MS = 6200;
export const GATE_RADIUS = 56;
export const NAPPING = -1, GRAZING = 0, WINDUP = 1, CHARGE = 2;

export function move(state, player, input, seconds, arena) {
  if (state.roundElapsedMs < player.stunnedUntilMs) return { x: player.x, y: player.y };
  return movePlayer(player, input, seconds, arena);
}

export function options() {
  return ['Whistle'];
}

export function action(state, me, index) {
  if (index !== 0 || state.phase !== 'playing' || state.gameId !== 'flock' ||
      !me?.participating || !me.connected || !me.alive || !state.entities.length ||
      state.roundElapsedMs < me.stunnedUntilMs || state.roundElapsedMs - me.actionAtMs < 850 ||
      within(me, PENS[state.gameStage].key, KEY_RADIUS)) return null;
  return { action: 'whistle', round: state.round, previous: Math.round(me.actionAtMs), side: state.gameStage };
}

export function status(state, me) {
  const { done, goal, ready } = state.team;
  const score = `${done}/${goal} home · `;
  if (!me?.participating) return score + 'Spectating';
  const pen = PENS[state.gameStage], side = state.gameStage;
  if (!state.entities.length) return score + (done === goal ? 'All safe!' : 'Great work! Swap sides');
  if (me.stunnedUntilMs > state.roundElapsedMs) return score + 'Ram wreck!';
  if (within(me, pen.key, KEY_RADIUS)) return score + 'Gate open! Stay on the key';
  const followers = state.entities.filter(s => s.owner === me.id);
  if (followers.some(s => s.due - state.roundElapsedMs < 1500)) return score + 'Whistle again!';
  if (followers.length) return score + (ready ? `Lead ${followers.length} to the ${side} gate` : `Need help on the ${side} key!`);
  if (!ready) return score + `Cover the ${side} key or whistle`;
  return score + (state.entities.some(s => !s.owner && within(me, s, WHISTLE_RANGE))
    ? 'Whistle now!' : 'Get near a loose sheep');
}
