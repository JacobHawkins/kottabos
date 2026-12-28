import { within } from '../../shared/coop.js';
import {
  action, move, PENS, GRASS, KEY_RADIUS, WHISTLE_RANGE, GATE_RADIUS, CALL_MS, GRAZING, NAPPING, WINDUP, CHARGE,
} from '../../shared/flock.js';
import { entity, removeEntity } from './arcade-common.js';
import { prepareTeam, playTeam, teamResult } from './coop.js';
import { credit } from './activity.js';

const FLOCKS = [
  ['white', 'white', 'white', 'black'],
  ['black', 'gold', 'white'],
  ['sleepy', 'black', 'gold', 'white'],
  ['ram', 'white', 'sleepy', 'gold'],
  ['gold', 'ram', 'black', 'sleepy', 'white'],
];
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

function release(state, round, count) {
  state.gameStage = round.batch % 2 ? 'right' : 'left';
  const kinds = FLOCKS[round.batch++];
  const columns = Math.ceil(count / 3), rows = Math.min(count, 3);
  // Recount future flocks after a drop without taking away a single delivery.
  state.team.goal = state.team.done + (FLOCKS.length - round.batch + 1) * count;
  for (let i = 0; i < count; i++) {
    const kind = kinds[i % kinds.length];
    const side = state.gameStage === 'left' ? 1 : -1;
    const sheep = entity(state, round, {
      kind, x: 288 + side * (48 + (Math.floor(i / 3) - (columns - 1) / 2) * 62),
      y: 196 + (i % 3 - (rows - 1) / 2) * 76,
      power: kind === 'sleepy' ? NAPPING : GRAZING,
    });
    round.drift.set(sheep.id, { patch: round.pick(GRASS.length), next: 0, ramReady: state.roundElapsedMs + 900 });
  }
}

export function createRound(state) {
  const round = prepareTeam(state, 'Butterbell Farm', 60_000, 0, 'sheep');
  round.move = move;
  round.drift = new Map();
  round.batch = 0;
  round.participantIds.forEach((id, i) => {
    Object.assign(state.players.get(id), { x: 124 + Math.floor(i / 4) * 54, y: 100 + i % 4 * 68 });
  });
  release(state, round, round.participantIds.length);
  return round;
}

export function act(state, me, input, round) {
  if (!round || round.outcome || input?.action !== 'whistle' || input.round !== state.round ||
      input.previous !== Math.round(me?.actionAtMs) || input.side !== state.gameStage ||
      !action(state, me, 0) || state.players.get(me.id) !== me || !round.participantIds.includes(me.id)) return;
  me.actionAtMs = state.roundElapsedMs;
  // A whistle wakes sleepers and interrupts a ram's windup. A second shepherd
  // can gather strays without stealing sheep out of a teammate's train.
  const followers = state.entities.filter(s => s.owner === me.id);
  const loose = state.entities.filter(s => !s.owner && s.power !== CHARGE && within(s, me, WHISTLE_RANGE))
    .sort((a, b) => distance(me, a) - distance(me, b));
  for (const sheep of [...followers, ...loose.slice(0, 2 - followers.length)]) {
    if (!within(sheep, me, WHISTLE_RANGE)) continue;
    Object.assign(sheep, { owner: me.id, power: GRAZING, due: me.actionAtMs + CALL_MS });
  }
}

function bolt(state, sheep, drift, dt) {
  if (sheep.power === WINDUP) {
    if (state.roundElapsedMs >= sheep.due) {
      sheep.power = CHARGE;
      sheep.due = state.roundElapsedMs + 440;
    }
    return;
  }
  sheep.x = clamp(sheep.x + drift.dx * dt * 315, 90, 486);
  sheep.y = clamp(sheep.y + drift.dy * dt * 315, 20, 364);
  for (const p of state.players.values()) {
    if (!p.participating || p.stunnedUntilMs > state.roundElapsedMs || !within(p, sheep, 32)) continue;
    p.stunnedUntilMs = state.roundElapsedMs + 740;
    p.hitAtMs = state.roundElapsedMs;
    p.x = clamp(p.x + drift.dx * 58, 12, 564);
    p.y = clamp(p.y + drift.dy * 58, 12, 372);
  }
  if (state.roundElapsedMs >= sheep.due) {
    sheep.power = GRAZING;
    drift.ramReady = state.roundElapsedMs + 2500;
  }
}

function steer(state, sheep, drift, active, leader, dt) {
  const now = state.roundElapsedMs;
  if (sheep.power === NAPPING) return;
  if (sheep.power !== GRAZING) return bolt(state, sheep, drift, dt);
  let vx = 0, vy = 0;
  function nudge(target, strength) {
    const divisor = Math.max(1, distance(sheep, target));
    vx += (target.x - sheep.x) / divisor * strength;
    vy += (target.y - sheep.y) / divisor * strength;
  }
  if (leader) {
    const gap = distance(sheep, leader);
    nudge(leader, Math.min(sheep.kind === 'gold' ? 204 : 111, Math.max(0, gap - 28) * 5));
  } else {
    if (now >= drift.next || within(sheep, GRASS[drift.patch], 14)) {
      drift.patch = (drift.patch + 1 + Math.floor(Number(sheep.id) % 2)) % GRASS.length;
      drift.next = now + (sheep.kind === 'black' ? 1250 : 3500);
    }
    nudge(GRASS[drift.patch], sheep.kind === 'gold' ? 69 : sheep.kind === 'black' ? 41 : 14);
    for (const person of active) {
      const gap = distance(sheep, person);
      if (sheep.kind === 'ram' && gap < 100 && now >= drift.ramReady) {
        sheep.power = WINDUP;
        sheep.due = now + 740;
        drift.dx = (person.x - sheep.x) / Math.max(1, gap);
        drift.dy = (person.y - sheep.y) / Math.max(1, gap);
        return;
      }
      if (gap < 70) nudge(person, -(70 - gap) * 2.6);
    }
  }
  for (const other of state.entities) {
    if (other === sheep) continue;
    const gap = distance(sheep, other);
    if (gap < 41) nudge(other, -(41 - gap) * 2.7);
    else if (sheep.kind === 'white' && !leader && gap < 135) nudge(other, 11);
  }
  const speed = Math.max(1, Math.hypot(vx, vy) / 205);
  sheep.x = clamp(sheep.x + vx * dt / speed, 90, 486);
  sheep.y = clamp(sheep.y + vy * dt / speed, 20, 364);
}

function advance(state, round, active, step) {
  const now = state.roundElapsedMs;
  if (state.entities.length) {
    const pen = PENS[state.gameStage];
    const keepers = active.filter(p => within(p, pen.key, KEY_RADIUS));
    state.team.ready = keepers.length;
    for (const sheep of [...state.entities]) {
      const leader = sheep.owner && now < sheep.due && active.find(p => p.id === sheep.owner && !keepers.includes(p));
      if (!leader) sheep.owner = '';
      steer(state, sheep, round.drift.get(sheep.id), active, leader, step / 1000);
      if (!leader || !keepers.length || !within(sheep, pen, GATE_RADIUS)) continue;
      credit(round, leader.id, 'sheep');
      for (const p of keepers) credit(round, p.id, 'gates');
      state.team.done++;
      removeEntity(state, sheep);
      round.drift.delete(sheep.id);
    }
    if (state.entities.length) return;
    state.stageEndsMs = Math.min(state.gameEndsMs, now + 950);
  }
  // Let the last jump play out, without penalizing a last-tick delivery.
  if (now < state.stageEndsMs) return;
  if (round.batch === FLOCKS.length) return teamResult(state, round, 'cleared', 'Everyone fleeced and fed!');
  const connected = round.participantIds.filter(id => state.players.get(id)?.connected);
  state.team.ready = 0;
  release(state, round, Math.max(2, connected.length));
}

export function updateRound(state, round, frame) {
  return playTeam(state, round, frame, advance);
}
