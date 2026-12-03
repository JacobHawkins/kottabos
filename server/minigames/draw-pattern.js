import { randomInt } from 'node:crypto';
import { prepare, rankedResult, validAction } from './arcade-common.js';
import { PATTERNS, TRACE_MS, SHAPES_PER_ROUND, packPoint, unpackPoint } from '../../shared/pattern.js';
import { movePlayer } from '../../shared/movement.js';

// Even spacing gives short and long edges equal weight per pixel of outline.
function sampleOutline(points) {
  const lengths = points.slice(1).map((p, i) => Math.hypot(p.x - points[i].x, p.y - points[i].y));
  const perimeter = lengths.reduce((a, b) => a + b, 0);
  let edge = 0, start = 0;
  return Array.from({ length: 128 }, (_, i) => {
    const at = perimeter * i / 128;
    while (at > start + lengths[edge]) start += lengths[edge++];
    const t = (at - start) / lengths[edge], a = points[edge], b = points[edge + 1];
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  });
}
const samples = Object.fromEntries(Object.entries(PATTERNS).map(([id, outline]) => [id, sampleOutline(outline)]));
const quality = distance => Math.max(0, Math.min(1, (26 - distance) / 18));

function startShape(state, p, drawing) {
  const shape = state.patterns[p.traceIndex];
  Object.assign(p, PATTERNS[shape][0]);
  p.trail.clear();
  p.trail.push(packPoint(p.x, p.y));
  drawing.best = new Float32Array(samples[shape].length);
  drawing.coverage = 0;
  drawing.goodInk = 0;
  drawing.totalInk = 0;
}

export function createRound(state) {
  const round = prepare(state, { columns: 7, rows: 7, size: 64, name: 'Drawing board', duration: TRACE_MS });
  const pool = Object.keys(PATTERNS);
  state.patterns.clear();
  while (state.patterns.length < SHAPES_PER_ROUND) state.patterns.push(pool.splice(randomInt(pool.length), 1)[0]);
  round.drawings = new Map();
  for (const id of round.participantIds) {
    const p = state.players.get(id);
    Object.assign(p, { traceIndex: 0, traceDone: false, traceAccuracy: 0 });
    const drawing = { submitted: 0 };
    round.drawings.set(id, drawing);
    startShape(state, p, drawing);
  }
  return round;
}

function currentAccuracy(drawing) {
  if (!drawing.totalInk) return 0;
  return drawing.coverage / drawing.best.length * drawing.goodInk / drawing.totalInk;
}

function finishShape(state, p, drawing) {
  drawing.submitted += currentAccuracy(drawing);
  p.traceAccuracy = Math.round(100 * drawing.submitted / state.patterns.length);
  if (p.traceIndex + 1 === state.patterns.length) p.traceDone = true;
  else {
    p.traceIndex++;
    startShape(state, p, drawing);
  }
}

export function act(state, p, input, round) {
  if (validAction(state, p, input, 'pattern') && !p.traceDone &&
      input.action === 'finish' && input.stroke === p.traceIndex) finishShape(state, p, round.drawings.get(p.id));
}

// Preserve turns and reversals while keeping straight runs compact on reconnect.
function recordTrail(p) {
  const end = p.trail.length - 1;
  const last = unpackPoint(p.trail[end]);
  const dx = p.x - last.x, dy = p.y - last.y;
  if (Math.hypot(dx, dy) < 5) return;
  const point = packPoint(p.x, p.y);
  if (end > 0) {
    const prev = unpackPoint(p.trail[end - 1]);
    const ax = last.x - prev.x, ay = last.y - prev.y;
    if (ax * dx + ay * dy > 0 && Math.abs(ax * dy - ay * dx) <= .55 * Math.hypot(ax, ay)) {
      p.trail[end] = point;
      return;
    }
  }
  p.trail.push(point);
}

function draw(state, p, drawing, input, dtMs) {
  if (!p.connected || !input || input.stroke !== p.traceIndex) return;
  const next = movePlayer(p, input, dtMs / 1000);
  const distance = Math.hypot(next.x - p.x, next.y - p.y);
  if (!distance) return;
  const marks = samples[state.patterns[p.traceIndex]];
  const mx = (next.x + p.x) / 2, my = (next.y + p.y) / 2;
  let nearestSquared = Infinity;
  for (let i = 0; i < marks.length; i++) {
    const d2 = (mx - marks[i].x) ** 2 + (my - marks[i].y) ** 2;
    nearestSquared = Math.min(nearestSquared, d2);
    if (d2 >= 26 ** 2) continue;
    const q = quality(Math.sqrt(d2));
    if (q > drawing.best[i]) {
      drawing.coverage += q - drawing.best[i];
      drawing.best[i] = q;
    }
  }
  drawing.totalInk += distance;
  drawing.goodInk += distance * quality(Math.sqrt(nearestSquared));
  Object.assign(p, next);
  recordTrail(p);
  const origin = marks[0];
  if (drawing.coverage / marks.length >= .90 && Math.hypot(p.x - origin.x, p.y - origin.y) <= 13) finishShape(state, p, drawing);
}

export function updateRound(state, round, { dtMs, inputs = new Map() }) {
  if (round.outcome) return round.outcome;
  const step = Math.min(dtMs, TRACE_MS - state.roundElapsedMs);
  state.roundElapsedMs += step;
  const players = round.participantIds.map(id => state.players.get(id)).filter(Boolean);
  for (const p of players) {
    if (!p.traceDone) draw(state, p, round.drawings.get(p.id), inputs.get(p.id), step);
  }
  if (state.roundElapsedMs < TRACE_MS && players.some(p => !p.traceDone)) return null;
  for (const p of players) {
    if (p.traceDone) continue;
    const drawing = round.drawings.get(p.id);
    p.traceAccuracy = Math.round(100 * (drawing.submitted + currentAccuracy(drawing)) / state.patterns.length);
  }
  if (players.some(p => p.traceAccuracy > 0)) return rankedResult(state, round, 'traceAccuracy', '% accuracy');
  round.outcome = { reason: 'ranked', winnerIds: [], pointsByPlayer: {}, resultText: 'No scored traces this round.' };
  return round.outcome;
}
