import { movePlayer } from './movement.js';
import { within } from './coop.js';

export const BELLS = [{ x: 68, y: 182 }, { x: 508, y: 182 }];
export const HOARDS = [{ x: 132, y: 56 }, { x: 444, y: 56 }];
export const CAGE = { x: 288, y: 256 };
export const EXIT = { x: 288, y: 326, halfWidth: 122 };
export const DRAGON = { x: 288, y: 182 };
export const WINDUP = 1200, FLAME = 1350, DISTRACT = 4100, REACH = 49;
export const atExit = p => p.y >= EXIT.y && Math.abs(p.x - EXIT.x) <= EXIT.halfWidth;
export const trapped = (state, p) => p.stunnedUntilMs > state.roundElapsedMs;

export function burning(p, side) {
  const distance = (p.x - DRAGON.x) * (side === 0 ? -1 : 1);
  return distance > 18 && Math.abs(p.y - DRAGON.y) <= 18 + distance * .2;
}

export function move(state, player, input, seconds, arena) {
  if (trapped(state, player)) return { x: player.x, y: player.y };
  const next = movePlayer(player, input, seconds, arena, player.haul ? 124 : 206);
  const dx = next.x - DRAGON.x, dy = next.y - DRAGON.y;
  const distance = Math.hypot(dx, dy);
  if (distance < 61) {
    next.x = DRAGON.x + 61 * dx / (distance || 1);
    next.y = DRAGON.y + 61 * dy / (distance || 1);
  }
  return next;
}

function crew(state) {
  const players = typeof state.players.values === 'function' ? [...state.players.values()] : Object.values(state.players);
  return players.filter(p => p.connected && p.participating);
}

export function options(state, me) {
  if (within(me, CAGE, REACH) && crew(state).some(p => trapped(state, p))) return ['Rescue'];
  if (HOARDS.some(h => within(me, h, REACH))) return ['Loot'];
  return ['Ring'];
}

export function action(state, me, index) {
  if (index !== 0 || state?.gameId !== 'pantry' || state.phase !== 'playing' || !me?.connected ||
      !me.participating || trapped(state, me) || state.roundElapsedMs - me.actionAtMs < 160) return null;
  const { side, ringAt, ringer } = state.pantry;
  const request = { round: state.round, ringAt: Math.round(ringAt) };
  const team = crew(state);
  if (within(me, CAGE, REACH) && team.some(p => trapped(state, p))) return { ...request, action: 'rescue' };
  if (me.haul || state.team.done >= state.team.goal || team.length < 2) return null;
  if (state.roundElapsedMs - ringAt >= DISTRACT) {
    const bell = BELLS.findIndex(b => within(me, b, REACH));
    if (bell !== -1 && ringer !== me.id) return { ...request, action: 'ring', bell };
  } else if (ringer !== me.id && me.charge !== ringAt && within(me, HOARDS[1 - side], REACH)) {
    return { ...request, action: 'loot' };
  }
  return null;
}

export function status(state, me) {
  const score = state.team.done + '/' + state.team.goal + ' · ';
  if (!me?.participating) return score + 'Spectating';
  if (trapped(state, me)) return score + 'Caged! Send a friend to the lock';
  const { side, ringAt, ringer } = state.pantry;
  const now = state.roundElapsedMs, age = now - ringAt;
  const team = crew(state);
  if (age < WINDUP + FLAME && burning(me, side)) return score + 'Fire! Dodge up or down!';
  if (team.some(p => trapped(state, p))) return score + 'Rescue friends at the cage!';
  if (team.length < 2) return score + 'Waiting for a teammate';
  if (state.team.done >= state.team.goal) return score + 'Everyone to the exit ↓';
  if (me.haul) return score + (me.haul === 2 ? 'Crown! Both to the exit ↓' : 'Take loot to the exit ↓');
  if (age < DISTRACT) {
    if (ringer === me.id) return score + 'Your turn to loot next!';
    if (me.charge === ringAt) return score + 'Get ready to ring';
    return score + (side ? 'Loot left!' : 'Loot right!') + ' ' + ((DISTRACT - age) / 1000).toFixed(1) + 's';
  }
  if (ringer === me.id) return score + 'Swap roles! Wait at a hoard';
  return score + 'Ring to unlock the opposite hoard';
}
