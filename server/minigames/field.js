import { arenaFor } from '../../shared/arena.js';
import { PUNCH_IMMUNITY_MS, PUNCH_RANGE, STUN_MS, punchAction } from '../../shared/field.js';
import { movePlayer } from '../../shared/movement.js';
import { prepare } from './arcade-common.js';
import { credit } from './activity.js';

// Place each additional seat on the tile farthest from the nearest player.
function fieldSpawns({ columns, rows, tileSize }, count) {
  const floor = Array.from({ length: columns * rows }, (_, i) => ({
    x: (i % columns + .5) * tileSize,
    y: (Math.floor(i / columns) + .5) * tileSize,
  }));
  const chosen = [floor.shift()];
  while (chosen.length < count && floor.length) {
    const distances = floor.map(p => Math.min(...chosen.map(s => (s.x - p.x) ** 2 + (s.y - p.y) ** 2)));
    chosen.push(floor.splice(distances.indexOf(Math.max(...distances)), 1)[0]);
  }
  return chosen;
}

export function prepareField(state, options) {
  const round = prepare(state, options);
  round.arena = arenaFor(state);
  for (let i = 0; i < state.rows * state.columns; i++) state.tiles.push(0);
  const starts = fieldSpawns(round.arena, round.participantIds.length);
  // Automatic contacts (e.g. a meteor crossing a spawn) need evidence
  // that the player has actually left their starting position.
  round.atSpawn = new Map();
  round.participantIds.forEach((id, i) => {
    round.atSpawn.set(id, starts[i]);
    Object.assign(state.players.get(id), starts[i], { fieldScore: 0, hitAtMs: -10000 });
  });
  return round;
}

export function punch(state, player, input, round) {
  if (!round || round.outcome || input?.action !== 'punch' || input.round !== state.round ||
      !round.participantIds.includes(player?.id) || state.players.get(player.id) !== player) return;
  const allowed = punchAction(state, player);
  if (!allowed || input.previous !== allowed.previous) return;

  // A miss spends the swing too. Choose one nearest rival from server positions,
  // breaking exact ties without favoring earlier seats.
  const now = state.roundElapsedMs;
  player.actionAtMs = now;
  const targets = [];
  let closest = PUNCH_RANGE;
  for (const id of round.participantIds) {
    const rival = state.players.get(id);
    if (!rival?.alive || rival === player || rival.immuneUntilMs > now) continue;
    const gap = Math.hypot(rival.x - player.x, rival.y - player.y);
    if (gap > closest) continue;
    if (gap < closest) targets.length = 0;
    closest = gap;
    targets.push(rival);
  }
  if (!targets.length) return;
  const target = targets.length === 1 ? targets[0] : targets[round.pick(targets.length)];
  target.hitAtMs = now;
  target.stunnedUntilMs = now + STUN_MS;
  target.immuneUntilMs = target.stunnedUntilMs + PUNCH_IMMUNITY_MS;
  credit(round, player.id, 'punches');
}

export function advanceField(state, round, inputs, dtMs) {
  const delta = Number.isFinite(dtMs) ? Math.max(0, dtMs) : 0;
  const step = Math.min(delta, state.gameEndsMs - state.roundElapsedMs);
  state.roundElapsedMs += step;
  const active = [];
  for (const id of round.participantIds) {
    const player = state.players.get(id);
    // The same active list drives tile claims and pickup collection.
    if (!player?.connected || player.stunnedUntilMs > state.roundElapsedMs) continue;
    const input = inputs.get(id);
    const moveMs = Math.min(step, state.roundElapsedMs - player.stunnedUntilMs);
    if (input && moveMs > 0) {
      const position = round.move ? round.move(state, player, input, moveMs / 1000, round.arena)
        : movePlayer(player, input, moveMs / 1000, round.arena, round.speed);
      Object.assign(player, position);
    }
    const spawn = round.atSpawn.get(id);
    if (spawn && (player.x !== spawn.x || player.y !== spawn.y)) round.atSpawn.delete(id);
    active.push(player);
  }
  return { active, step };
}
