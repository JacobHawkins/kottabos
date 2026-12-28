export const CROSSING = .51, HOLD_MS = 1200;
const routes = { 2: [.26, .74], 3: [.23, .38, .74], 4: [.22, .37, .62, .78] };
export const junctionAt = (i, count) => routes[count][i];
export const redAt = (train, at) => train.express && at > CROSSING ? !train.red : train.red;
export function aligned(train, i) {
  const s = train.switches[i];
  return s.down === (s.redBelow === redAt(train, junctionAt(i, train.switches.length)));
}

export function trainAt(railway, train, now) {
  const { duration, start } = railway;
  const elapsed = now - start;
  const wait = train.brake ? Math.max(0, Math.min(HOLD_MS, now - train.brake)) : 0;
  return Math.max(0, Math.min(1, (elapsed - wait) / duration));
}

export function approaching(railway, train, now) {
  const eta = railway.start + railway.duration * CROSSING - now;
  return train.crossing && !train.brake && eta > 0 && eta < 2700;
}

export function assignment(railway, id) {
  for (const t of railway.trains) {
    const i = t.switches.findIndex(s => s.id === id);
    if (i >= 0) return { train: t, i, signal: t.switches[i] };
  }
}

export function options() {
  return ['Switch', 'Stop', 'Flag'];
}

export function action(state, me, index) {
  if (!me?.participating || !me.connected || state.phase !== 'playing' || state.gameStage !== 'rolling') return null;
  const r = state.railway, mine = assignment(r, me.id);
  if (!mine || state.roundElapsedMs - me.actionAtMs < 140) return null;
  const { train, i, signal } = mine;
  const kind = ['switch', 'stop', 'flag'][index];
  if (!kind || (kind === 'switch' && train.cleared > i) ||
      (kind === 'stop' && !approaching(r, train, state.roundElapsedMs)) ||
      (kind === 'flag' && train.cleared === train.switches.length)) return null;
  return { round: state.round, trip: r.trip, action: kind, down: signal.down };
}

export function status(state, me, pad) {
  const progress = state.team.done + '/' + state.team.goal + ' · ';
  if (!me?.participating) return progress + 'Spectating';
  if (state.gameStage === 'wreck') return progress + 'Derailment! Try again';
  if (state.gameStage === 'station') return progress + 'Spot on!';
  const r = state.railway, mine = assignment(r, me.id);
  if (state.gameStage === 'depot') return progress + 'Waiting for a dispatcher';
  if (!mine) return progress + 'Back on duty next route';
  const { train, i, signal } = mine;
  const beforeCrossing = junctionAt(i, train.switches.length) < CROSSING && train.cleared <= i;
  if (approaching(r, train, state.roundElapsedMs) && !(beforeCrossing && !aligned(train, i))) {
    return progress + 'Crossing! ' + (pad ? 'B' : 'Stop') + ' now!';
  }
  if (train.cleared > i) return progress + 'Clear · Flag a missed switch';
  const red = redAt(train, junctionAt(i, train.switches.length));
  const target = red ? 'Red heart' : 'Blue gem';
  return progress + target + (aligned(train, i) ? ' · Ready' : ' · Switch ' + (signal.down ? 'up' : 'down'));
}
