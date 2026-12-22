export const SAFARI = { columns: 24, rows: 15, size: 32, name: 'Amber Plains', duration: 40000 };
export const FILM = 8;
export const CENTER = SAFARI.columns * SAFARI.size / 2;
export const FRAME = 166;
export const FOCUS = 50;
export const SUBJECTS = { zebra: 2, gazelle: 3, lion: 5, bird: 7 };
export const SHUTTER_MS = 650;
const WHISTLE_MS = 5000;

// due is the exact time the subject crosses the gold center line. The server
// and camera use the same trajectory, including between network snapshots.
export function subjectX(subject, now) {
  return CENTER + (now - subject.due) * subject.power / 1000;
}

export function photoValue(subject, now) {
  const distance = Math.abs(subjectX(subject, now) - CENTER);
  return distance > FRAME ? 0 : SUBJECTS[subject.kind] * (distance <= FOCUS ? 2 : 1);
}

function waitMs(state, p) {
  const delay = p.alive || p.actionAtMs === p.hitAtMs ? SHUTTER_MS : WHISTLE_MS;
  return p.actionAtMs + delay - state.roundElapsedMs;
}

export function safariOptions(state, me) {
  return state?.gameId === 'safari' && me?.participating ? [me.alive ? 'Snap' : 'Whistle'] : [];
}

export function safariAction(state, me, index) {
  if (state?.gameId !== 'safari' || state.phase !== 'playing' || !me?.connected || !me.participating ||
      index !== 0 || state.roundElapsedMs >= state.gameEndsMs || waitMs(state, me) > 0) return null;
  if (me.alive && me.film) return { action: 'snap', round: state.round, film: me.film };
  if (me.alive || state.entities.some(e => e.kind === 'bird')) return null;
  return { action: 'whistle', round: state.round, last: Math.round(me.actionAtMs) };
}

export function safariStatus(state, me) {
  if (!me?.participating) return 'Spectating';
  const score = me.fieldScore + ' pts';
  if (state.roundElapsedMs - me.hitAtMs < SHUTTER_MS) return score + ' · Photo +' + me.lastPhoto + ' · ' + me.film + ' shots left';
  if (me.alive) return score + ' · ' + me.film + ' shots · Gold strip doubles points';
  if (state.entities.some(e => e.kind === 'bird')) return score + ' · Rare bird in flight!';
  const left = waitMs(state, me);
  return score + (left > 0 ? ' · Whistle in ' + Math.ceil(left / 1000) + 's' : ' · Whistle to call a rare bird');
}
