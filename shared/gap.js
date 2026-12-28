export const TERRAIN = ['stone', 'stone', 'stone', 'crumble', 'stone', 'lift',
  'crumble', 'stone', 'lift', 'crumble', 'lift', 'crumble'];
export const CROSSINGS = TERRAIN.length;
export const JUMP_CLOSE = 470;
export const JUMP_OPEN = 1570;
export const BRIDGE_MS = 1320;

export function jumpWindow(gap) {
  return gap.kind === 'lift' ? 1390 : JUMP_OPEN;
}

export function bridgeLife(gap) {
  return gap.kind === 'crumble' ? 970 : BRIDGE_MS;
}

// Each gap belongs to one runner. The owner jumps, their predecessor in
// the connected ring builds the far half. Keep the same order on rejoin.
export function lanes(state, me) {
  const ring = Array.from(state.players.values?.() ?? Object.values(state.players))
    .filter(p => p.participating && p.connected).sort((a, b) => a.lane - b.lane);
  const index = Math.max(0, ring.findIndex(p => p.id === me?.id));
  const lead = ring[index];
  const next = ring.length > 1 ? ring[(index + 1) % ring.length] : null;
  const gap = p => state.entities.find(e => e.owner === p?.id);
  return { lead, next, upper: gap(lead), lower: gap(next) };
}

export function jumping(gap, player) {
  return player.jumpedAtMs >= gap.due - jumpWindow(gap) && player.jumpedAtMs <= gap.due - JUMP_CLOSE;
}

export function bridged(gap) {
  return gap.power >= gap.due - bridgeLife(gap) && gap.power <= gap.due;
}

// Leave a little network travel and reaction time at both ends of each
// displayed cue. Server contact still uses the full range above.
export function cue(gap, player, jump, now) {
  if (!gap || gap.kind === 'finish') return 'finish';
  const left = gap.due - now;
  if (jump ? jumping(gap, player) : bridged(gap)) return 'set';
  if (left < (jump ? JUMP_CLOSE : 0)) return 'late';
  if (left > (jump ? jumpWindow(gap) : bridgeLife(gap)) - 60) return 'wait';
  if (jump ? now - player.jumpedAtMs < 800 && player.jumpedAtMs >= 0
    : now - gap.power < bridgeLife(gap) + 260 && gap.power >= 0) return 'early';
  return 'now';
}

export function options() {
  return ['Jump', 'Bridge'];
}

export function action(state, me, index) {
  if (state.gameId !== 'gap' || state.phase !== 'playing' || !me?.participating ||
      !me.connected || (index !== 0 && index !== 1)) return null;
  const { upper, lower } = lanes(state, me);
  const jump = index === 0, gap = jump ? upper : lower;
  const now = state.roundElapsedMs;
  if (!gap || gap.kind === 'finish' || now > gap.due || now < gap.due - 2450) return null;
  if (jump) {
    if (now > gap.due - JUMP_CLOSE || jumping(gap, me) || (me.jumpedAtMs >= 0 && now - me.jumpedAtMs < 800)) return null;
  } else if (gap.power >= 0 && now - gap.power < bridgeLife(gap) + 260) return null;
  return { action: jump ? 'jump' : 'bridge', target: gap.owner, round: state.round, due: Math.round(gap.due) };
}

export function status(state, me) {
  if (!me?.participating) return 'Spectating';
  const { upper, next, lower } = lanes(state, me);
  if (!next || !upper || !lower) return 'Waiting for a teammate';
  const now = state.roundElapsedMs;
  const jump = cue(upper, me, true, now), bridge = cue(lower, next, false, now);
  const progress = me.fieldScore + '/' + CROSSINGS + ' · ';
  const calls = [];
  if (jump === 'now') calls.push('Jump!');
  if (bridge === 'now') calls.push('Bridge!');
  if (calls.length) return progress + calls.join(' ');
  if (me.dingAtMs >= 0 && now - me.dingAtMs < 1100) return progress + 'Splash! Retry';
  if (next.dingAtMs >= 0 && now - next.dingAtMs < 1100) return progress + 'Friend fell! Retry';
  if (jump === 'finish') return progress + (bridge === 'finish' ? 'Home!' : 'Home! Help the next runner');
  if (jump === 'set' && bridge === 'set') return progress + 'Jump and bridge set!';
  if (bridge === 'finish') return progress + 'Watch your jump';
  if (bridge === 'set') return progress + 'Bridge set!';
  return progress + 'Bridge for ' + [...next.name].slice(0, 9).join('');
}
