import { CENTER, FILM, SAFARI, photoValue, safariAction, subjectX } from '../../shared/safari.js';
import { entity, prepare, rankedResult, removeEntity, tick, validAction } from './arcade-common.js';
import { credit } from './activity.js';

const EDGE = CENTER + 70;

function crossing(round, kind, y, speed, due) {
  const power = (round.pick(2) ? 1 : -1) * speed;
  return { kind, y, power, due };
}

function wildlife(state, round) {
  const now = state.roundElapsedMs;
  while (round.schedule.length && round.schedule[0].enter <= now) {
    const { subject } = round.schedule.shift();
    entity(state, round, subject);
  }
  for (const subject of [...state.entities]) {
    subject.x = subjectX(subject, now);
    if (Math.abs(subject.x - CENTER) > EDGE) removeEntity(state, subject);
  }
}

export function createRound(state) {
  const round = prepare(state, SAFARI);
  round.schedule = [];
  // Stagger tracks so there are opportunities to catch more than one subject
  // in the same frame. Each herd clears its own track before the next enters.
  for (const [kind, y, first, speed, gap] of [
    ['zebra', 342, 500, 180, 5200], ['gazelle', 206, 1900, 235, 4000], ['lion', 272, 4100, 165, 6800],
  ]) {
    for (let due = first; due < state.gameEndsMs + 700; due += gap + round.pick(1000)) {
      const subject = crossing(round, kind, y, speed + round.pick(38), due);
      round.schedule.push({ subject, enter: due - EDGE * 1000 / Math.abs(subject.power) });
    }
  }
  round.schedule.sort((a, b) => a.enter - b.enter);
  for (const p of state.players.values()) {
    Object.assign(p, { fieldScore: 0, lastPhoto: 0, film: p.participating ? FILM : 0, hitAtMs: -10000 });
  }
  wildlife(state, round);
  return round;
}

export function act(state, p, input, round) {
  if (!round || round.outcome || !validAction(state, p, input, 'safari') || state.players.get(p.id) !== p) return;
  const allowed = safariAction(state, p, 0);
  if (!allowed || allowed.action !== input.action) return;
  const now = state.roundElapsedMs;
  if (input.action === 'snap') {
    if (input.film !== p.film) return;
    let points = 0, subjects = 0;
    for (const subject of state.entities) {
      const value = photoValue(subject, now);
      points += value;
      if (value) subjects++;
    }
    if (subjects >= 2) credit(round, p.id, 'groupShots');
    p.lastPhoto = points;
    p.fieldScore += points;
    p.film--;
    p.alive = p.film > 0;
    p.hitAtMs = now;
  } else {
    if (input.last !== allowed.last) return;
    const bird = crossing(round, 'bird', 118, 280, now + 1500);
    entity(state, round, { ...bird, x: subjectX(bird, now), owner: p.id });
  }
  p.actionAtMs = now;
}

export function updateRound(state, round, { dtMs }) {
  if (round.outcome) return round.outcome;
  tick(state, dtMs);
  state.roundElapsedMs = Math.min(state.roundElapsedMs, state.gameEndsMs);
  wildlife(state, round);
  if (state.roundElapsedMs >= state.gameEndsMs || !round.participantIds.some(id => state.players.get(id)?.alive)) {
    return rankedResult(state, round, 'fieldScore', 'photo points');
  }
  return null;
}
