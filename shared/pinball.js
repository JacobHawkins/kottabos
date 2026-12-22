export const PIN = {
  columns: 24, rows: 16, size: 32, name: 'Neon Arcade', duration: 45_000,
  x: 384, y: 256, edge: 218, radius: 11,
  flipMs: 600, resetMs: 1100, warningMs: 550, pulseMs: 1350, rechargeMs: 2800,
};
export const BUMPERS = [
  { x: 318, y: 294, name: 'Rose', color: 0xff528c },
  { x: 384, y: 180, name: 'Gold', color: 0xffc041 },
  { x: 450, y: 294, name: 'Sky', color: 0x46dcff },
];

export const goalAngle = (lane, count) => Math.PI / 2 + lane * Math.PI * 2 / count;
export const goalHalf = count => Math.min(.68, Math.PI * .78 / count);
export const ballSpeed = ms => 212 + ms * .0038;
export const flipperUp = (p, ms) => p.alive && ms - p.actionAtMs < PIN.flipMs;
export const bumperRadius = (b, ms) => b.owner && ms >= b.due && ms < b.due + PIN.pulseMs ? 50 : 23;

export function goalAt(angle, count) {
  const sector = Math.PI * 2 / count;
  const nearest = Math.round((angle - Math.PI / 2) / sector);
  if (Math.abs(angle - (Math.PI / 2 + nearest * sector)) > goalHalf(count)) return -1;
  return (nearest + count) % count;
}

// A flipper lights just before impact. Never tell the player to flip for a
// ball that will first hit a bumper and head in a different direction.
export function incoming(state, ball, now) {
  const dx = Math.cos(ball.power), dy = Math.sin(ball.power);
  const x = ball.x - PIN.x, y = ball.y - PIN.y;
  const dot = x * dx + y * dy;
  const distance = Math.sqrt(Math.max(0, dot * dot + PIN.edge ** 2 - x * x - y * y)) - dot;
  for (let i = 0; i < BUMPERS.length; i++) {
    const b = state.entities[i], u = b.x - ball.x, v = b.y - ball.y;
    if (u * dx + v * dy > 0 && Math.abs(u * dy - v * dx) <= bumperRadius(b, now) + PIN.radius) return null;
  }
  const px = x + distance * dx, py = y + distance * dy;
  return { lane: goalAt(Math.atan2(py, px), state.laneCount), x: PIN.x + px, y: PIN.y + py,
    ms: Math.max(0, ball.due - now) + distance / ballSpeed(now) * 1000 };
}

export function pinballOptions(state, me) {
  if (state?.gameId !== 'pinball' || !me?.participating) return [];
  return me.alive ? ['Left flip', 'Right flip'] : BUMPERS.map(b => b.name);
}

export function pinballAction(state, me, index) {
  if (!Number.isInteger(index) || index < 0 || index >= pinballOptions(state, me).length ||
      !me.connected || state.phase !== 'playing' || state.roundElapsedMs >= state.gameEndsMs) return null;
  if (state.roundElapsedMs - me.actionAtMs < (me.alive ? PIN.resetMs : PIN.rechargeMs)) return null;
  if (!me.alive && state.entities[index].owner) return null;
  return { action: me.alive ? 'flip' : 'pulse', round: state.round, index, ready: Math.round(me.actionAtMs) };
}

export function shouldFlip(state, me) {
  const now = state.roundElapsedMs;
  return me?.participating && me.alive && me.immuneUntilMs <= now && now - me.actionAtMs >= PIN.resetMs &&
    state.entities.some(ball => {
      if (ball.kind !== 'ball') return false;
      const hit = incoming(state, ball, now);
      return hit?.lane === me.lane && hit.ms > 0 && hit.ms <= 545;
    });
}

export function pinballStatus(state, me) {
  if (!me?.participating) return 'Spectating';
  const now = state.roundElapsedMs;
  const age = now - me.actionAtMs;
  if (!me.alive) return age < PIN.rechargeMs ? 'Out · Bumper in ' + Math.ceil((PIN.rechargeMs - age) / 1000) + 's'
    : 'Out · Power up a bumper';
  const health = me.hearts + (me.hearts === 1 ? ' heart · ' : ' hearts · ');
  if (me.immuneUntilMs > now) return health + 'Goal shielded';
  if (flipperUp(me, now)) return health + (me.charge < 0 ? 'Left flip' : 'Right flip');
  if (age < PIN.resetMs) return health + 'Resetting';
  return health + (shouldFlip(state, me) ? 'Flip now!' : 'Watch your goal');
}
