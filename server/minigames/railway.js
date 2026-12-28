import { action, aligned, assignment, CROSSING, junctionAt, trainAt } from '../../shared/railway.js';
import { validAction } from './arcade-common.js';
import { playTeam, prepareTeam, teamResult } from './coop.js';
import { GameState, Train, Junction } from './railway-state.js';
import { credit } from './activity.js';

function dispatch(state, round, ids) {
  const trip = ++round.serial, wave = state.team.done;
  const r = state.railway = new GameState({ trip, start: state.roundElapsedMs, duration: 8700 - wave * 700 });
  round.crew = ids;
  round.misaligned = new Set();
  round.brakes = new Map();
  state.gameStage = ids.length < 2 ? 'depot' : 'rolling';
  if (ids.length < 2) return;
  // Two to four operators per line. Rotate the first signal each trip.
  const count = Math.ceil(ids.length / 4);
  for (let line = 0; line < count; line++) {
    const train = new Train({ red: !!round.pick(2), express: wave >= 3,
      crossing: wave > 0 && (wave >= 3 || line === wave % count) });
    r.trains.push(train);
    for (let j = line; j < ids.length; j += count) {
      const id = ids[(j + trip - 1) % ids.length];
      const s = new Junction({ id, down: !!round.pick(2), redBelow: !!round.pick(2) });
      train.switches.push(s);
    }
    // Each seat must participate in the opening route. Keep at least
    // one live decision on later routes, including retries.
    for (let i = 0; i < train.switches.length; i++) {
      if ((!wave || i === wave % train.switches.length) && aligned(train, i)) {
        train.switches[i].down = !train.switches[i].down;
      }
      if (!aligned(train, i)) round.misaligned.add(train.switches[i].id);
    }
  }
}

export function createRound(state) {
  const round = prepareTeam(state, 'Copper Canyon', 60_000, 5, 'routes');
  state.team.lives = 3;
  dispatch(state, round, round.participantIds);
  return round;
}

export function act(state, player, input, round) {
  if (!round || round.outcome || !validAction(state, player, input, 'railway')) return;
  const index = ['switch', 'stop', 'flag'].indexOf(input.action);
  const allowed = action(state, player, index);
  if (!allowed || input.trip !== allowed.trip || input.down !== allowed.down) return;
  const { train, signal, i } = assignment(state.railway, player.id);
  if (index === 0) signal.down = !signal.down;
  if (index === 1) {
    train.brake = Math.max(state.roundElapsedMs, state.railway.start + (CROSSING - .07) * state.railway.duration);
    round.brakes.set(train, player.id);
  }
  if (index === 2) {
    const target = train.switches.findIndex((s, j) => j >= train.cleared && j !== i && !aligned(train, j));
    train.switches[target < 0 ? train.cleared : target].flaggedUntil = state.roundElapsedMs + 1200;
  }
  player.actionAtMs = state.roundElapsedMs;
}

function wreck(state, line) {
  state.team.lives--;
  state.gameStage = 'wreck';
  state.railway.crash = line;
  state.stageEndsMs = Math.min(state.gameEndsMs, state.roundElapsedMs + 1350);
}

function advance(state, round, active) {
  const ids = active.map(p => p.id);
  const r = state.railway, now = state.roundElapsedMs;
  if (state.gameStage === 'wreck' || state.gameStage === 'station') {
    if (now >= state.stageEndsMs) {
      if (!state.team.lives) return teamResult(state, round, 'derailed', 'Three crashes!');
      if (state.team.done === state.team.goal) return teamResult(state, round, 'cleared', 'All aboard!');
      dispatch(state, round, ids);
    }
    return;
  }
  // Keep a prepared route moving. Rebuild on the next trip unless a
  // missing dispatcher left an unresolved fork or a line without a driver.
  if (ids.length !== round.crew.length || ids.some((id, i) => id !== round.crew[i])) {
    const stranded = r.trains.some(train => !train.switches.some(s => ids.includes(s.id)) ||
      train.switches.some((s, i) => !ids.includes(s.id) && i >= train.cleared && !aligned(train, i)));
    if (ids.length < 2 || !r.trains.length || stranded) return dispatch(state, round, ids);
    round.crew = ids;
  }
  if (ids.length < 2) return;
  let arrived = true;
  for (const [line, train] of r.trains.entries()) {
    const at = trainAt(r, train, now);
    if (train.crossing && !train.brake && at >= CROSSING) return wreck(state, line);
    if (at >= CROSSING && round.brakes.has(train)) {
      credit(round, round.brakes.get(train), 'brakes');
      round.brakes.delete(train);
    }
    const i = train.cleared;
    if (i < train.switches.length && at >= junctionAt(i, train.switches.length)) {
      if (!aligned(train, i)) return wreck(state, line);
      const { id } = train.switches[i];
      if (round.misaligned.has(id)) credit(round, id, 'forks');
      train.cleared++;
    }
    if (at < 1) arrived = false;
  }
  if (arrived) {
    state.team.done++;
    state.gameStage = 'station';
    state.stageEndsMs = Math.min(state.gameEndsMs, now + 900);
    if (now >= state.gameEndsMs) return advance(state, round, active);
  }
}

export function updateRound(state, round, frame) {
  return playTeam(state, round, frame, advance);
}
