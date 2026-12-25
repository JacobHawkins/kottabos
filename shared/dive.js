export const TIDE_MS = 7200;
export const TIDES = 6;
// Even from row five (1060 ms up), there is time to react to the shark.
export const WARNING_MS = 1700;
export const LUNGE_MS = 360;

export const diveTime = state => state.roundElapsedMs - (state.dive.wave - 1) * TIDE_MS;
export const swimTime = elapsed => Math.round(180 + Math.min(elapsed, 5000) * .176);

// Depth is measured in rows of pearls. An ascending diver keeps the value
// they had at release, even if they pass more pearls on their way up.
export function diveDepth(state, p, now) {
  if (p.diveStatus === 'banked') return 0;
  const start = (state.dive.wave - 1) * TIDE_MS;
  // Freeze a spill at the point of impact, including mid-ascent.
  const time = state.dive.biteAt < 0 ? now : Math.min(now, state.dive.biteAt);
  const returning = p.actionAtMs >= start;
  const down = (returning ? p.actionAtMs : time) - start;
  const depth = Math.max(0, Math.min(5, down / 1000));
  if (!returning) return depth;
  return depth * Math.max(0, 1 - (time - p.actionAtMs) / swimTime(down));
}

export function diveAction(state, me, index) {
  if (state?.gameId !== 'dive' || state.phase !== 'playing' || !me?.participating || !me.connected ||
      index !== 0 || !me.haul || me.diveStatus !== 'diving') return null;
  return { round: state.round, wave: state.dive.wave, action: 'surface' };
}

export function diveOptions(state, me) {
  if (!me?.participating) return [];
  if (me.diveStatus === 'rising') return ['Surfacing'];
  if (me.diveStatus === 'banked') return ['Banked'];
  if (me.diveStatus === 'bitten') return ['Haul lost'];
  return ['Surface' + (me.haul ? ' +' + me.haul : '')];
}

export function diveStatus(state, me) {
  const tide = 'Dive ' + state.dive.wave + '/' + TIDES;
  const bank = 'Banked ' + me.fieldScore;
  const hint = me.diveStatus === 'bitten' ? 'Bitten! Haul lost'
    : me.diveStatus === 'banked' ? 'Safe!' : me.diveStatus === 'rising' ? 'Swimming up'
      : state.gameStage === 'danger' ? 'Shark! Surface now' : 'Collecting pearls';
  return [tide, bank, hint].join(' · ');
}
