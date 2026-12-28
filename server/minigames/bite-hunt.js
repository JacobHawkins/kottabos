import { PLAYER_RADIUS } from '../../shared/constants.js';
import { BITES } from '../../shared/bites.js';
import { prepareField, advanceField } from './field.js';
import { entity, rankedResult, removeEntity } from './arcade-common.js';
import { credit } from './activity.js';

export { punch as act } from './field.js';

function weightedKind(pick) {
  const roll = pick(100);
  return roll < 70 ? 'crumb' : roll < 93 ? 'berry' : 'firefly';
}

function spawnBite(state, round, kind = weightedKind(round.pick)) {
  const { width, height } = round.arena;
  const radius = BITES[kind].radius;
  let x, y;
  // Keep new items clear of players and other bites when the field has space.
  for (let attempt = 0; attempt < 10; attempt++) {
    x = radius + round.pick(width - radius * 2);
    y = radius + round.pick(height - radius * 2);
    if (round.participantIds.every(id => {
      const p = state.players.get(id);
      return !p || Math.hypot(p.x - x, p.y - y) > 40;
    }) && state.entities.every(e => Math.hypot(e.x - x, e.y - y) > 24)) break;
  }
  const bite = entity(state, round, { x, y, kind });
  if (kind === 'firefly') {
    const heading = round.pick(360) * Math.PI / 180;
    const speed = 52 + round.pick(28);
    round.flights.set(bite.id, { x: Math.cos(heading) * speed, y: Math.sin(heading) * speed });
  }
}

export function createRound(state) {
  const round = prepareField(state, { columns: 12, rows: 8, size: 48, name: 'Firefly meadow', duration: 35_000 });
  round.respawns = [];
  round.flights = new Map();
  const count = 6 + round.participantIds.length;
  for (let i = 0; i < count; i++) spawnBite(state, round, i === 0 ? 'firefly' : i === 1 ? 'berry' : undefined);
  return round;
}

function moveFirefly(bite, velocity, step, arena) {
  const radius = BITES.firefly.radius;
  for (const [axis, limit] of [['x', arena.width], ['y', arena.height]]) {
    const next = bite[axis] + velocity[axis] * step / 1000;
    if (next < radius || next > limit - radius) velocity[axis] *= -1;
    bite[axis] = Math.max(radius, Math.min(limit - radius, next));
  }
}

export function updateRound(state, round, { dtMs, inputs = new Map() }) {
  if (round.outcome) return round.outcome;
  const { active, step } = advanceField(state, round, inputs, dtMs);
  while (round.respawns.length && round.respawns[0] <= state.roundElapsedMs) {
    round.respawns.shift();
    spawnBite(state, round);
  }
  for (const bite of [...state.entities]) {
    const flight = round.flights.get(bite.id);
    if (flight) moveFirefly(bite, flight, step, round.arena);
    const { value, radius } = BITES[bite.kind];
    let closest = PLAYER_RADIUS + radius;
    let collectors = [];
    for (const player of active) {
      const distance = Math.hypot(bite.x - player.x, bite.y - player.y);
      if (distance > closest) continue;
      if (distance < closest) collectors = [];
      closest = distance;
      collectors.push(player);
    }
    if (!collectors.length) continue;
    for (const player of collectors) {
      player.fieldScore += value;
      if (flight && !round.atSpawn.has(player.id)) credit(round, player.id, 'fireflies');
    }
    round.flights.delete(bite.id);
    removeEntity(state, bite);
    round.respawns.push(state.roundElapsedMs + 900);
  }
  return state.roundElapsedMs >= state.gameEndsMs ? rankedResult(state, round, 'fieldScore', 'bite points') : null;
}
