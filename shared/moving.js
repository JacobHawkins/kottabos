import { movePlayer } from './movement.js';

export const ROOMS = [64, 192, 320];
export const WALL = 338, DOOR = 41, RUG = 482, REACH = 45;
export const FURNITURE = {
  couch: { length: 46, depth: 19, speed: 112 },
  fridge: { length: 42, depth: 21, speed: 80 },
  piano: { length: 48, depth: 27, speed: 99 },
  cabinet: { length: 44, depth: 18, speed: 119 },
  table: { length: 50, depth: 23, speed: 91 },
};

export function grips(piece) {
  const length = FURNITURE[piece.kind].length + 12;
  const cos = Math.cos(piece.angle), sin = Math.sin(piece.angle);
  return [[-length, 0], [length, 0], [0, 42], [0, -42]].slice(0, piece.hands)
    .map(([dx, dy]) => ({
      x: piece.x + dx * cos - dy * sin, y: piece.y + dx * sin + dy * cos,
    }));
}

export function holders(state, index) {
  return (typeof state.players.values === 'function' ? [...state.players.values()] : Object.values(state.players))
    .filter(p => p.connected && p.participating && p.haul === index + 1);
}

// The mover's feet snap to their handle while attached. No one client can
// predict the combined direction of several people holding a rigid piece.
export function move(state, player, input, seconds, arena) {
  if (player.haul) return { x: player.x, y: player.y };
  const next = movePlayer(player, input, seconds, arena, 212);
  // Slide past doorposts and along the two interior partition walls.
  const blocked = p => p.x >= WALL - 15 && (p.x < WALL + 15
    ? !ROOMS.some(y => Math.abs(y - p.y) < DOOR - 4)
    : [128, 256].some(y => Math.abs(y - p.y) < 10));
  if (blocked(next) && !blocked(player)) {
    if (!blocked({ x: player.x, y: next.y })) next.x = player.x;
    else if (!blocked({ x: next.x, y: player.y })) next.y = player.y;
    else return { x: player.x, y: player.y };
  }
  return next;
}

export function nearestHandle(state, me) {
  let best, distance = REACH;
  state.moving.pieces.forEach((piece, index) => {
    if (piece.resetAt || piece.delivered) return;
    const crew = holders(state, index);
    grips(piece).forEach((handle, lane) => {
      const d = Math.hypot(handle.x - me.x, handle.y - me.y);
      if (d > distance || crew.some(p => p.lane === lane)) return;
      distance = d;
      best = { index, lane };
    });
  });
  return best;
}

export function options(state, me) {
  return [me.haul ? 'Drop' : 'Grab', 'Turn'];
}

export function action(state, me, index) {
  if (state?.gameId !== 'moving' || state.phase !== 'playing' || !me?.connected ||
      !me.participating || state.roundElapsedMs - me.actionAtMs < 180) return null;
  const request = { round: state.round, previous: Math.round(me.actionAtMs) };
  if (index === 0) {
    if (me.haul) return { ...request, action: 'drop' };
    const handle = nearestHandle(state, me);
    return handle ? { ...request, action: 'grab', ...handle } : null;
  }
  const piece = state.moving.pieces[me.haul - 1];
  if (index === 1 && piece && piece.turnUntil + 250 < state.roundElapsedMs &&
      holders(state, me.haul - 1).length === piece.hands) {
    return { ...request, action: 'turn' };
  }
  return null;
}

export function status(state, me, gamepad) {
  const progress = state.team.done + '/' + state.team.goal + ' moved · ';
  if (!me?.participating) return progress + 'Spectating';
  if (state.moving.pieces.some(p => p.bumps >= 3 && p.kind === 'cabinet')) return progress + 'Crash! New glass on the truck';
  const piece = state.moving.pieces[me.haul - 1];
  if (!piece) {
    if (me.jumpedAtMs >= 0 && state.roundElapsedMs - me.jumpedAtMs < 900) return progress + 'Perfect fit!';
    return progress + (nearestHandle(state, me) ? 'Grab a gold handle!' : 'Find a free handle at the truck');
  }
  const hands = holders(state, me.haul - 1).length;
  if (hands < piece.hands) return progress + piece.kind + ' · ' + hands + '/' + piece.hands + ' hands';
  if (state.roundElapsedMs - piece.bumpedAt < 800) {
    return progress + (piece.kind === 'cabinet' ? 'Glass! ' + (3 - piece.bumps) + ' bumps left' : 'Bonk! Back up and line up');
  }
  if (Math.abs(Math.sin(piece.angle)) > .45) return progress + 'Turn ' + (gamepad ? '(B) ' : '') + 'to fit the door';
  return progress + 'Walk together to the ' + ['top', 'middle', 'bottom'][piece.room] + ' rug';
}
