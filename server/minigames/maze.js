import { randomInt } from 'node:crypto';
import { prepare } from './arcade-common.js';
import { movePlayer } from '../../shared/movement.js';
import { STEP_MS } from '../../shared/constants.js';
import { arenaFor } from '../../shared/arena.js';
import {
  MAZE_SIZE, MAZE_COLUMNS, MAZE_ROWS, MAZE_MS, FALL_MS, RETURN_MS,
  MAZE_COURSES, bridgeAt, bridgeCenter, mazeProgress,
} from '../../shared/maze.js';

export function createRound(state, _map, pick = randomInt) {
  const course = MAZE_COURSES[pick(MAZE_COURSES.length)];
  const round = prepare(state, {
    columns: MAZE_COLUMNS, rows: MAZE_ROWS, size: MAZE_SIZE, name: course.name, duration: MAZE_MS,
  });
  round.course = course;
  round.arena = arenaFor(state);
  round.safeTiles = new Map();
  const start = bridgeCenter(course.start);
  round.participantIds.forEach((id, i) => {
    const p = state.players.get(id);
    // One starting line. Every player can run straight to the fork.
    const offset = (i - (round.participantIds.length - 1) / 2) * (MAZE_SIZE * .8 / round.participantIds.length);
    Object.assign(p, { x: start.x, y: start.y + offset, finishedAtMs: -1 });
    round.safeTiles.set(id, course.start);
  });
  return round;
}

// Each substep is shorter than one tile. For diagonal motion across a corner,
// check the tile crossed between the horizontal and vertical grid lines too.
function crossesGap(from, to, course) {
  const x0 = Math.floor(from.x / MAZE_SIZE), x1 = Math.floor(to.x / MAZE_SIZE);
  const y0 = Math.floor(from.y / MAZE_SIZE), y1 = Math.floor(to.y / MAZE_SIZE);
  if (bridgeAt(x1, y1, course) < 0) return true;
  if (x0 === x1 || y0 === y1) return false;
  const tx = (Math.max(x0, x1) * MAZE_SIZE - from.x) / (to.x - from.x);
  const ty = (Math.max(y0, y1) * MAZE_SIZE - from.y) / (to.y - from.y);
  if (tx < ty) return bridgeAt(x1, y0, course) < 0;
  if (ty < tx) return bridgeAt(x0, y1, course) < 0;
  return bridgeAt(x0, y1, course) < 0 && bridgeAt(x1, y0, course) < 0;
}

function moveRacer(p, round, input, fromMs, endMs) {
  if (p.finishedAtMs >= 0) return;
  if (p.stunnedUntilMs > fromMs) {
    if (endMs >= p.stunnedUntilMs - FALL_MS + RETURN_MS) Object.assign(p, bridgeCenter(round.safeTiles.get(p.id)));
    fromMs = Math.max(fromMs, p.stunnedUntilMs);
  }
  if (!p.connected || !input || (!input.x && !input.y)) return;
  while (fromMs < endMs) {
    const nextMs = Math.min(fromMs + STEP_MS, endMs);
    const next = movePlayer(p, input, (nextMs - fromMs) / 1000, round.arena);
    const fell = crossesGap(p, next, round.course);
    Object.assign(p, next);
    if (fell) {
      p.stunnedUntilMs = nextMs + FALL_MS;
      return;
    }
    const tile = bridgeAt(Math.floor(p.x / MAZE_SIZE), Math.floor(p.y / MAZE_SIZE), round.course);
    round.safeTiles.set(p.id, tile);
    p.distance = Math.max(p.distance, mazeProgress(tile, round.course));
    if (tile === round.course.finish) {
      p.finishedAtMs = Math.round(nextMs);
      return;
    }
    fromMs = nextMs;
  }
}

function raceResult(round, players) {
  const metricsByPlayer = Object.fromEntries(players.map(p => [p.id, p.finishedAtMs >= 0
    ? { value: 101 + MAZE_MS - p.finishedAtMs, label: (p.finishedAtMs / 1000).toFixed(2) + ' s' }
    : { value: p.distance, label: p.distance + '% reached' }]));
  const best = Math.max(0, ...players.map(p => metricsByPlayer[p.id].value));
  const winners = players.filter(p => best > 0 && metricsByPlayer[p.id].value === best);
  const points = winners.length === 1 ? 3 : 1;
  const names = winners.length > 3 ? winners.length + ' players' : winners.map(p => p.name).join(' & ');
  const resultText = winners.length
    ? names + (winners.length > 1 ? ' tie! ' : ' wins! ') + metricsByPlayer[winners[0].id].label + ' · +' + points + (points === 1 ? ' point each' : ' points')
    : 'Nobody advanced along the course. No points awarded.';
  return { winnerIds: winners.map(p => p.id), pointsByPlayer: Object.fromEntries(winners.map(p => [p.id, points])),
    metricsByPlayer, reason: 'ranked', resultText };
}

export function updateRound(state, round, { dtMs, inputs = new Map() }) {
  if (round.outcome) return round.outcome;
  const fromMs = state.roundElapsedMs;
  const step = Number.isFinite(dtMs) ? Math.max(0, dtMs) : 0;
  state.roundElapsedMs = Math.min(state.gameEndsMs, fromMs + step);
  const players = round.participantIds.map(id => state.players.get(id)).filter(Boolean);
  for (const p of players) moveRacer(p, round, inputs.get(p.id), fromMs, state.roundElapsedMs);
  if (state.roundElapsedMs >= state.gameEndsMs || players.every(p => p.finishedAtMs >= 0)) {
    round.outcome = raceResult(round, players);
  }
  return round.outcome;
}
