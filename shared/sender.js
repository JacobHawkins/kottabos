import { movePlayer } from './movement.js';
import { within } from './coop.js';

export const GUARDIAN = { x: 288, y: 60 };
export const FLOOR = 126;
export const WAVE_MS = 720;
export const REVIVE_RANGE = 58;
export const REVIVE_MS = 800;
export const SHIELD_MS = 1200;
export const IMPACT_MS = 1050;

export function move(state, player, input, seconds, arena) {
  if (player.alive === false) return { x: player.x, y: player.y };
  const to = movePlayer(player, input, seconds, arena, 178);
  return { x: Math.max(10, Math.min(566, to.x)), y: Math.max(FLOOR, Math.min(374, to.y)) };
}

export function defenders(state) {
  return Array.from(state.players.values?.() ?? Object.values(state.players))
    .filter(p => p.participating && p.connected).sort((a, b) => a.lane - b.lane);
}

export function required(state, count = defenders(state).length) {
  const { done, goal } = state.team;
  if (done < 2) return 2;
  const limit = done < 5 ? 3 : done === goal - 1 ? 6 : 4;
  return Math.max(2, Math.min(count, limit));
}

export function waveY(slam, now) {
  return FLOOR - 20 + (now - slam.due) / WAVE_MS * 304;
}

// Only the lit recipient can bat the shot. The message identifies the
// current flight, so retries and late packets cannot block the next one.
export function action(state, me, index) {
  if (index !== 0 || !me?.connected || !me.participating || !me.alive ||
      state.gameId !== 'sender' || state.phase !== 'playing' || state.gameStage !== 'pass') return null;
  const orb = state.entities[0];
  const left = orb.due - state.roundElapsedMs;
  if (orb.owner !== me.id || left <= 0 || left > SHIELD_MS || me.actionAtMs >= orb.power) return null;
  return { action: 'shield', round: state.round, shot: Math.round(orb.due) };
}

export function options(state, me) {
  return [action(state, me, 0) ? 'Shield now!' : 'Shield'];
}

export function status(state, me, gamepad) {
  const score = `${state.team.done}/${state.team.goal} hits · `;
  if (!me?.participating) return score + 'Spectating';
  if (state.gameStage === 'rubble') return 'Guardian defeated!';
  if (state.gameStage === 'defeat') return 'The guardian stands…';
  if (!me.alive) return score + (me.distance ? 'Being revived…' : 'Down! A friend can revive you');
  if (action(state, me, 0)) return score + (gamepad ? 'Press A to shield!' : 'Shield now!');
  const [orb, slam] = state.entities;
  if (slam && Math.abs(slam.x - me.x) <= slam.power && waveY(slam, state.roundElapsedMs) < me.y + 18) {
    return score + 'Dodge sideways!';
  }
  if (state.gameStage === 'pass' && orb.owner === me.id) {
    return score + (me.actionAtMs >= orb.power ? 'Shield up!' : 'Incoming! Wait for green');
  }
  const down = defenders(state).find(p => !p.alive);
  if (down) return score + (within(me, down, REVIVE_RANGE) ? 'Stay close to revive' : 'Go to the + to revive');
  if (state.gameStage === 'hold') return score + 'A teammate needs to reconnect';
  if (state.gameStage === 'return') return score + 'Return to sender!';
  if (state.gameStage === 'miss') return score + 'Dropped it! Try again';
  if (state.gameStage === 'impact') return score + 'Direct hit!';
  return score + `Charge ${state.team.ready}/${required(state)} · Watch the orb`;
}
