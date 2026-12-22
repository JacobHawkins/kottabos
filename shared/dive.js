export const TIDE_MS = 7200;
export const TIDES = 6;
export const WARNING_MS = 920;
export const BONUS_LOCK = 2600;
export const DEPTHS = [3, 4, 5];

export const diveTime = state => state.roundElapsedMs - (state.dive.wave - 1) * TIDE_MS;
export const swimTime = elapsed => Math.round(180 + Math.min(elapsed, 5000) * .176);

// Depth is measured in rows of pearls. An ascending diver keeps the value
// they had at release, even if they pass more pearls on their way up.
export function diveDepth(state, p, now) {
  if (!p.alive || p.diveStatus === 'banked') return 0;
  const start = (state.dive.wave - 1) * TIDE_MS;
  const down = p.diveStatus === 'rising' ? p.actionAtMs - start : now - start;
  const depth = Math.max(0, Math.min(5, down / 1000));
  if (p.diveStatus !== 'rising') return depth;
  return depth * Math.max(0, 1 - (now - p.actionAtMs) / swimTime(down));
}

export function diveAction(state, me, index) {
  if (state?.gameId !== 'dive' || state.phase !== 'playing' || !me?.participating || !me.connected ||
      !Number.isInteger(index) || index < 0 || index >= DEPTHS.length) return null;
  const turn = { round: state.round, wave: state.dive.wave };
  if (me.alive) {
    if (index || !me.haul || me.diveStatus !== 'diving') return null;
    return { ...turn, action: 'surface' };
  }
  if (diveTime(state) >= BONUS_LOCK || me.diveVote === DEPTHS[index]) return null;
  return { ...turn, action: 'pearl', depth: DEPTHS[index] };
}

export function diveOptions(state, me) {
  if (!me?.participating) return [];
  if (!me.alive) return DEPTHS.map(d => 'Row ' + d);
  if (me.diveStatus === 'rising') return ['Surfacing'];
  if (me.diveStatus === 'banked') return ['Banked'];
  if (me.diveStatus === 'bitten') return ['Caught'];
  return ['Surface' + (me.haul ? ' +' + me.haul : '')];
}

export function diveStatus(state, me) {
  const tide = 'Dive ' + state.dive.wave + '/' + TIDES;
  const bank = 'Banked ' + me.fieldScore;
  if (!me.alive) {
    const hint = diveTime(state) < BONUS_LOCK ? 'Place a +2 pearl'
      : me.diveVote ? 'Gold on row ' + me.diveVote : 'Next dive, place a pearl';
    return bank + ' · ' + hint;
  }
  const hint = me.diveStatus === 'bitten' ? 'Shark! Lost haul'
    : me.diveStatus === 'banked' ? 'Safe!' : me.diveStatus === 'rising' ? 'Swimming up'
      : state.gameStage === 'danger' ? 'Shark! Surface now' : 'Collecting pearls';
  return [tide, bank, me.hearts + ' ♥', hint].join(' · ');
}
