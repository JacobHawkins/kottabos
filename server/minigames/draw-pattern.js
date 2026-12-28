import { randomInt } from 'node:crypto';
import { prepare, validAction } from './arcade-common.js';
import { rankedOutcome } from './scoring.js';
import { arenaFor } from '../../shared/arena.js';
import { PatternAttempt } from '../state.js';
import { PATTERNS, SHAPE_MS, GALLERY_MS, SHAPES_PER_ROUND, packPoint, unpackPoint } from '../../shared/pattern.js';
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
const covered = drawing => drawing.coverage / drawing.best.length >= .90;

function startShape(state, p, drawing) {
  const shape = state.patterns[state.patternIndex];
  p.traceIndex = state.patternIndex;
  p.traceDone = false;
  p.finishedAtMs = -1;
  Object.assign(p, PATTERNS[shape][0]);
  p.trail.clear();
  p.trail.push(packPoint(p.x, p.y));
  drawing.best = new Float32Array(samples[shape].length);
  drawing.coverage = 0;
  drawing.goodInk = 0;
  drawing.totalInk = 0;
}

export function createRound(state) {
  const round = prepare(state, { columns: 7, rows: 7, size: 64, name: 'Drawing board',
    duration: (SHAPE_MS + GALLERY_MS) * SHAPES_PER_ROUND });
  state.patternIndex = 0;
  state.gameStage = 'drawing';
  state.stageEndsMs = SHAPE_MS;
  state.patternGallery.clear();
  const pool = Object.keys(PATTERNS);
  state.patterns.clear();
  while (state.patterns.length < SHAPES_PER_ROUND) state.patterns.push(pool.splice(randomInt(pool.length), 1)[0]);
  round.drawings = new Map();
  for (const id of round.participantIds) {
    const p = state.players.get(id);
    p.traceAccuracy = 0;
    // Retain the current pen through the gallery even if its owner leaves the room.
    const drawing = { player: p, totalAccuracy: 0, creativity: 0, speedBonus: 0, latestAttempt: null };
    round.drawings.set(id, drawing);
    startShape(state, p, drawing);
  }
  return round;
}

function currentAccuracy(drawing) {
  if (!drawing.totalInk) return 0;
  return drawing.coverage / drawing.best.length * drawing.goodInk / drawing.totalInk;
}

function finishShape(state, p) {
  if (p.traceDone) return;
  p.traceDone = true;
  p.finishedAtMs = state.roundElapsedMs;
}

export function act(state, p, input) {
  if (validAction(state, p, input, 'pattern') && state.gameStage === 'drawing' &&
      input.action === 'finish' && input.stroke === p.traceIndex) finishShape(state, p);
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
  const next = movePlayer(p, input, dtMs / 1000, arenaFor(state));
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
  if (covered(drawing) && Math.hypot(p.x - origin.x, p.y - origin.y) <= 13) finishShape(state, p);
}

// Reward a deliberate alternate outline. A loop must enclose appreciable
// space for the amount of ink used, ruling out retraced lines and scribbles.
function creativeLoop(attempt, length) {
  if (attempt.accuracy >= 70 || length < 200) return false;
  const points = attempt.trail.map(unpackPoint);
  const start = points[0], end = points.at(-1);
  const gap = Math.hypot(end.x - start.x, end.y - start.y);
  if (gap > 32) return false;
  let twiceArea = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    twiceArea += (a.x - start.x) * (b.y - start.y) - (b.x - start.x) * (a.y - start.y);
  }
  const area = Math.abs(twiceArea) / 2;
  return area >= 2500 && 4 * Math.PI * area >= .15 * (length + gap) ** 2;
}

function showGallery(state, round) {
  const deadline = state.stageEndsMs;
  state.gameStage = 'gallery';
  state.stageEndsMs = state.roundElapsedMs + GALLERY_MS;
  for (const drawing of round.drawings.values()) {
    const p = drawing.player;
    p.traceDone = true;
    const accuracy = currentAccuracy(drawing);
    drawing.totalAccuracy += accuracy;
    p.traceAccuracy = Math.round(100 * drawing.totalAccuracy / (state.patternIndex + 1));
    const attempt = new PatternAttempt({ id: p.id, name: p.name, color: p.color,
      shape: state.patterns[state.patternIndex], accuracy: Math.round(100 * accuracy) });
    // Each pen stops its own clock. Waiting for the party costs no points.
    if (p.finishedAtMs >= 0 && covered(drawing) && attempt.accuracy >= 70) {
      attempt.speedBonus = Math.floor(Math.round(deadline - p.finishedAtMs) / 2000);
      drawing.speedBonus += attempt.speedBonus;
    }
    if (drawing.totalInk > 0) {
      attempt.trail.push(...p.trail);
      const tip = packPoint(p.x, p.y);
      if (attempt.trail.at(-1) !== tip) attempt.trail.push(tip);
      attempt.creative = creativeLoop(attempt, drawing.totalInk);
      if (attempt.creative) drawing.creativity++;
      drawing.latestAttempt = attempt;
    }
    state.patternGallery.push(attempt);
  }
}

function finishRound(state, round) {
  const metrics = {};
  for (const [id, { player, creativity, speedBonus }] of round.drawings) {
    if (!state.players.has(id)) continue;
    metrics[id] = {
      value: player.traceAccuracy + creativity + speedBonus,
      label: player.traceAccuracy + '%' + (speedBonus ? ' + ' + speedBonus + ' speed' : '')
        + (creativity ? ' + ' + creativity + ' creativity' : ''),
    };
  }
  const scored = Object.values(metrics).some(metric => metric.value > 0);
  const result = rankedOutcome(state, round, metrics, {
    noWinnerText: scored ? undefined : 'No scored drawings. Everyone ties for 1 point.',
  });
  for (const id of result.winnerIds) state.patternGallery.push(round.drawings.get(id).latestAttempt);
  return result;
}

export function updateRound(state, round, { dtMs, inputs = new Map() }) {
  if (round.outcome) return round.outcome;
  const step = Math.min(dtMs, state.stageEndsMs - state.roundElapsedMs);
  state.roundElapsedMs += step;
  if (state.gameStage === 'gallery') {
    if (state.roundElapsedMs < state.stageEndsMs) return null;
    state.patternGallery.clear();
    if (state.patternIndex + 1 === state.patterns.length) return finishRound(state, round);
    state.patternIndex++;
    state.gameStage = 'drawing';
    state.stageEndsMs = state.roundElapsedMs + SHAPE_MS;
    for (const drawing of round.drawings.values()) startShape(state, drawing.player, drawing);
    return null;
  }
  let waiting = false;
  for (const drawing of round.drawings.values()) {
    const p = drawing.player;
    if (!state.players.has(p.id) || p.traceDone) continue;
    draw(state, p, drawing, inputs.get(p.id), step);
    if (!p.traceDone) waiting = true;
  }
  if (!waiting || state.roundElapsedMs >= state.stageEndsMs) showGallery(state, round);
  return null;
}
