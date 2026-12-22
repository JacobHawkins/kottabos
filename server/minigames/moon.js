import { STEP_MS } from '../../shared/constants.js';
import {
  MOON, ORBITS, PLANET, canAim, flyShip, inRing, moonAction, outsideBody,
} from '../../shared/moon.js';
import { entity, prepare, removeEntity, validAction } from './arcade-common.js';
import { rankedOutcome } from './scoring.js';

function radial(angle, distance) {
  return { x: PLANET.x + Math.sin(angle) * distance, y: PLANET.y + Math.cos(angle) * distance };
}

function stars(state, round, ships) {
  state.entities.clear();
  // Two belts, with a changing trail of bonus stars between them. Keep every
  // pickup clear of all three possible orbits before the pilot makes a choice.
  const add = point => {
    const near = other => Math.hypot(point.x - other.x, point.y - other.y) < 33;
    if (ORBITS.some(near) || ships.some(near) || state.entities.some(near)) return;
    entity(state, round, { ...point, kind: 'star' });
  };
  const shift = (state.moonLaunch - 1) * .34;
  const count = Math.max(12, ships.length * 2);
  for (let i = 0; i < count; i++) add(radial(shift + i * 2 * Math.PI / count, 210));
  for (let i = 0; i < 12; i++) add(radial(.26 - shift + i * Math.PI / 6, 87));
  for (let i = 0; i < 8; i++) add(radial(.38 + shift + i * Math.PI / 4, 145));
}

function aim(state, round, ships) {
  state.moonPilotId = '';
  state.gameStage = 'aim';
  state.stageEndsMs = state.roundElapsedMs + MOON.aimMs;
  round.actions.clear();
  for (const p of ships) outsideBody(p, ORBITS[state.moonOrbit]);
}

function pilot(state, round, players) {
  const eligible = players.filter(p => !p.alive && p.connected);
  const previous = p => round.piloted.get(p.id) || 0;
  const next = eligible.sort((a, b) => previous(a) - previous(b))[0];
  if (!next) return false;
  state.moonPilotId = next.id;
  round.piloted.set(next.id, state.moonLaunch);
  return true;
}

function nextLaunch(state, round, players) {
  const ships = players.filter(p => p.alive);
  state.moonLaunch++;
  stars(state, round, ships);
  round.actions.clear();
  if (!pilot(state, round, players)) return aim(state, round, ships);
  state.gameStage = 'orbit';
  state.stageEndsMs = state.roundElapsedMs + MOON.orbitMs;
}

export function createRound(state) {
  const duration = MOON.launches * (MOON.aimMs + MOON.flightMs) + (MOON.launches - 2) * MOON.orbitMs;
  const round = prepare(state, { ...MOON, duration });
  round.starts = new Map();
  round.piloted = new Map();
  round.actions = new Map();
  const players = round.participantIds.map(id => state.players.get(id));
  players.forEach((p, i) => {
    const start = radial(i * Math.PI * 2 / players.length, 170);
    round.starts.set(p.id, start);
    Object.assign(p, { ...start, hearts: 2, fieldScore: 0, aimX: 0, aimY: 0, vx: 0, vy: 0 });
  });
  Object.assign(state, { moonLaunch: 0, moonOrbit: 1, moonPilotId: '' });
  nextLaunch(state, round, players);
  return round;
}

export function act(state, p, input, round) {
  if (!round || round.outcome || !validAction(state, p, input, 'moon') || state.players.get(p.id) !== p ||
      !round.starts.has(p.id) || input.launch !== state.moonLaunch) return false;
  const count = round.actions.get(p.id) || 0;
  if (count >= 32) return false;
  if (input.action === 'orbit' && moonAction(state, p, input.orbit)) {
    state.moonOrbit = input.orbit;
  } else if (input.action === 'aim' && canAim(state, p)) {
    const { x, y } = input;
    if (!Number.isFinite(x) || !Number.isFinite(y) || Math.hypot(x, y) > 1.000001) return false;
    p.aimX = x;
    p.aimY = y;
  } else return false;
  round.actions.set(p.id, count + 1);
  return true;
}

function advance(state, ships, step) {
  for (const p of ships) flyShip(p, state.moonOrbit, step);
  // Resolve every ship before awarding a star so a simultaneous capture
  // never depends on the order in which the players joined.
  for (let i = state.entities.length - 1; i >= 0; i--) {
    const star = state.entities[i];
    let captured = false;
    for (const p of ships) {
      if (Math.hypot(star.x - p.x, star.y - p.y) > 19) continue;
      p.fieldScore++;
      captured = true;
    }
    if (captured) removeEntity(state, star);
  }
}

function land(state, round, ships) {
  for (const p of ships) {
    p.aimX = p.aimY = p.vx = p.vy = 0;
    if (inRing(p)) continue;
    p.hearts--;
    p.alive = p.hearts > 0;
    p.dingAtMs = state.roundElapsedMs;
    Object.assign(p, round.starts.get(p.id));
  }
}

export function updateRound(state, round, { dtMs }) {
  if (round.outcome) return round.outcome;
  const players = round.participantIds.map(id => state.players.get(id)).filter(Boolean);
  const end = Math.min(state.gameEndsMs, state.roundElapsedMs + (Number.isFinite(dtMs) ? Math.max(0, dtMs) : 0));
  const result = () => rankedOutcome(state, round, Object.fromEntries(players.map(p => [p.id, {
    value: p.fieldScore, label: p.fieldScore + (p.fieldScore === 1 ? ' star' : ' stars'),
  }])));
  while (true) {
    const ships = players.filter(p => p.alive);
    if (!ships.length) return result();
    if (state.gameStage === 'orbit' && !state.players.has(state.moonPilotId) && !pilot(state, round, players)) {
      aim(state, round, ships);
    }
    const until = Math.min(end, state.stageEndsMs);
    if (state.gameStage === 'flight') {
      while (state.roundElapsedMs < until) {
        const next = Math.min(state.roundElapsedMs + STEP_MS, until);
        advance(state, ships, next - state.roundElapsedMs);
        state.roundElapsedMs = next;
      }
    } else state.roundElapsedMs = until;
    if (state.roundElapsedMs < state.stageEndsMs) return null;
    if (state.gameStage === 'orbit') aim(state, round, ships);
    else if (state.gameStage === 'aim') {
      state.gameStage = 'flight';
      state.stageEndsMs = state.roundElapsedMs + MOON.flightMs;
      for (const p of ships) {
        p.vx = p.aimX * MOON.speed;
        p.vy = p.aimY * MOON.speed;
      }
    } else {
      land(state, round, ships);
      if (state.moonLaunch >= MOON.launches || ships.every(p => !p.alive)) return result();
      nextLaunch(state, round, players);
    }
    if (state.roundElapsedMs >= end) return null;
  }
}
