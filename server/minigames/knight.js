import { LEFT, RIGHT, SHIELD, SWORD, BRIDGE, PIT, GATE, action } from '../../shared/knight.js';
import { prepareTeam, playTeam, teamResult } from './coop.js';
import { GameState, Knight } from './knight-state.js';
import { credit } from './activity.js';

const PILOTS = {
  2: [LEFT | SHIELD, RIGHT | SWORD],
  3: [LEFT | SHIELD, RIGHT, SWORD],
  4: [LEFT, RIGHT, SHIELD, SWORD],
};

function course(pick) {
  // Obstacles use the opposite arm from the stepping foot. No pilot ever
  // has to press two buttons at once, even when only two are driving.
  const chop = LEFT | SWORD, block = RIGHT | SHIELD;
  const crossing = [BRIDGE | LEFT, BRIDGE | RIGHT];
  const bend = () => pick(2) ? [chop, block, PIT] : [PIT, chop, block];
  return [
    LEFT, RIGHT, chop, block, PIT, chop, block, GATE,
    ...bend(), ...crossing, chop, block, GATE,
    ...bend(), ...crossing, ...crossing, PIT, chop, block, GATE,
  ];
}

function pose(unit, phase, now, duration) {
  unit.phase = phase;
  unit.start = now;
  unit.due = now + duration;
}

function nextCall(state, unit) {
  unit.pressed = 0;
  const now = state.roundElapsedMs;
  if (unit.stride >= state.team.goal) return pose(unit, 'home', now, 0);
  const task = state.knight.route[unit.stride];
  pose(unit, 'call', now, task & BRIDGE ? 1600 : unit.stride < 4 ? 2900 : 2250);
}

// Keep existing giants whenever each can have at least two pilots. If a
// whole pair is lost, the remaining crew takes over at the rear knight's
// position. Returning players can split a crew again without skipping steps.
function assignPilots(state, round, active) {
  if (active.length === round.pilots?.length && active.every((p, i) => round.pilots[i] === p.id)) return;
  round.pilots = active.map(p => p.id);
  const { units } = state.knight;
  const count = Math.max(1, Math.ceil(active.length / 4), Math.min(units.length, Math.floor(active.length / 2)));
  while (units.length > count) {
    const last = units.pop();
    units[0].stride = Math.min(last.stride, units[0].stride);
    nextCall(state, units[0]);
  }
  while (units.length < count) units.push(new Knight({ stride: state.team.done }));
  for (const p of state.players.values()) {
    if (!p.connected || active.length < 2) p.charge = 0;
  }
  if (active.length < 2) {
    round.crews = [];
    return;
  }

  // Keep the original seat order and move volunteers only when a knight is
  // short of pilots. Unaffected crews keep their timing and accepted inputs.
  const crews = Array.from({ length: count }, () => []);
  for (const p of active) crews[round.participantIds.indexOf(p.id) % count].push(p);
  const bySize = [...crews].sort((a, b) => a.length - b.length);
  while (bySize[0].length < 2 || bySize.at(-1).length > 4) {
    bySize[0].push(bySize.at(-1).pop());
    bySize.sort((a, b) => a.length - b.length);
  }
  round.crews = crews.map((crew, lane) => {
    const ids = crew.map(p => p.id);
    const previous = round.crews?.[lane];
    if (previous?.length === crew.length && ids.every((id, i) => previous[i] === id)) return ids;
    nextCall(state, units[lane]);
    const jobs = crew.length === 3 && crew.some(p => p.charge === LEFT) && crew.some(p => p.charge === SHIELD)
      ? [LEFT, RIGHT | SWORD, SHIELD] : [...PILOTS[crew.length]];
    // Keep a pilot's existing role when possible, then share out vacancies.
    const staying = crew.filter(p => jobs.includes(p.charge));
    for (const p of [...staying, ...crew.filter(p => !staying.includes(p))]) {
      const index = jobs.indexOf(p.charge);
      p.lane = lane;
      p.charge = jobs.splice(Math.max(index, 0), 1)[0];
    }
    return ids;
  });
}

export function createRound(state) {
  const round = prepareTeam(state, 'Tumblekeep', 60_000, 0, 'steps');
  state.knight = new GameState();
  state.knight.route.push(...course(round.pick));
  state.team.goal = state.knight.route.length;
  assignPilots(state, round, round.participantIds.map(id => state.players.get(id)));
  return round;
}

export function act(state, p, input, round) {
  if (!round || round.outcome || !p || state.players.get(p.id) !== p ||
      !round.participantIds.includes(p.id) || input?.action !== 'limb') return;
  const allowed = action(state, p, input.index);
  if (!allowed || allowed.limb !== input.limb || allowed.lane !== input.lane ||
      allowed.due !== input.due || allowed.round !== input.round) return;
  const unit = state.knight.units[p.lane];
  const task = state.knight.route[unit.stride];
  if (!(task & input.limb)) pose(unit, 'fall', state.roundElapsedMs, 1050);
  else {
    unit.pressed |= input.limb;
    credit(round, p.id, 'limbs');
  }
}

function advance(state, round, active) {
  assignPilots(state, round, active);
  if (active.length < 2) return;
  const { units, route } = state.knight;
  const now = state.roundElapsedMs;
  for (const unit of units) {
    if (unit.phase === 'home') continue;
    if (unit.phase === 'call') {
      const task = route[unit.stride];
      // The first knight to hoist a portcullis holds it for every follower.
      if (task === GATE && units.some(other => other.stride > unit.stride)) unit.pressed = GATE;
      if (unit.pressed === (task & ~BRIDGE) && now - unit.start >= 540) pose(unit, 'stride', now, 560);
      else if (now >= unit.due) pose(unit, 'fall', now, 1050);
    } else if (now >= unit.due) {
      if (unit.phase === 'stride') unit.stride++;
      nextCall(state, unit);
    }
  }
  state.team.done = Math.min(...units.map(unit => unit.stride));
  if (state.team.done === state.team.goal) return teamResult(state, round, 'cleared', 'Castle reached!');
}

export function updateRound(state, round, frame) {
  return playTeam(state, round, frame, advance);
}
