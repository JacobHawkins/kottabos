import { STEP_MS } from '../../shared/constants.js';
import {
  ghostTeams, GHOST_ROUND_MS, TRAP_MS, ROYAL_TRAP_MS, OPENING_ESCAPE_MS, WISP_ESCAPE_MS, ROYAL_ESCAPE_MS,
} from '../../shared/ghosts.js';
import { GhostState } from '../state.js';
import { entity, removeEntity } from './arcade-common.js';
import { advanceField, prepareField } from './field.js';
import { credit } from './activity.js';

const MARGIN = 48;

function spawn(state, round, players, escaped) {
  const { width, height } = round.arena;
  const royal = state.gameStage === 'royal';
  // Favor open floor, especially for the finale. Leave room between targets
  // so a hunter can approach one without switching to another.
  let best = -Infinity, spot;
  for (let i = 0; i < 32; i++) {
    const x = MARGIN + round.pick(width - MARGIN * 2);
    const y = MARGIN + round.pick(height - MARGIN * 2);
    let space = Infinity;
    for (const p of players) space = Math.min(space, Math.hypot(x - p.x, y - p.y));
    for (const g of state.entities) space = Math.min(space, Math.hypot(x - g.x, y - g.y) - 40);
    if (space > best) {
      best = space;
      spot = { x, y };
    }
  }
  // An escape moves the same target and wipes the old trap. Only successful
  // catches remove an entity and advance the team toward the crown.
  const ghost = escaped ?? entity(state, round, { kind: royal ? 'royal' : 'wisp' });
  const lifetime = royal ? ROYAL_ESCAPE_MS : state.roundElapsedMs === 0 ? OPENING_ESCAPE_MS : WISP_ESCAPE_MS;
  Object.assign(ghost, spot, { power: 0, due: state.roundElapsedMs + lifetime });
  const angle = round.pick(360) * Math.PI / 180;
  const speed = royal ? 104 : 65 + round.pick(24);
  round.flights.set(ghost.id, { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed });
}

function replenish(state, round, players) {
  const remaining = state.ghosts.total - state.ghosts.caught;
  if (remaining === 1) {
    state.gameStage = 'royal';
    spawn(state, round, players);
  } else {
    const count = Math.min(round.pairs, remaining - 1);
    while (state.entities.length < count) spawn(state, round, players);
  }
}

export function createRound(state) {
  const round = prepareField(state, { columns: 12, rows: 8, size: 48, name: 'Moonveil Manor', duration: GHOST_ROUND_MS });
  round.flights = new Map();
  state.gameStage = 'wisps';
  // An odd player can help anywhere but cannot trap another ghost alone.
  // Each pair adds one concurrent target, six wisps and a shared spare life.
  round.pairs = Math.floor(round.participantIds.length / 2);
  state.ghosts = new GhostState({ caught: 0, total: 6 * round.pairs + 1, required: 2, lives: round.pairs + 1 });
  replenish(state, round, round.participantIds.map(id => state.players.get(id)));
  return round;
}

function roam(state, round, ghost, step) {
  const velocity = round.flights.get(ghost.id);
  const { width, height } = round.arena;
  const x = ghost.x + velocity.x * step / 1000;
  const y = ghost.y + velocity.y * step / 1000;
  for (const other of state.entities) {
    if (other === ghost) continue;
    const distance = Math.hypot(other.x - x, other.y - y);
    if (distance < 88 && distance < Math.hypot(other.x - ghost.x, other.y - ghost.y)) {
      velocity.x *= -1;
      velocity.y *= -1;
      return;
    }
  }
  if (x < MARGIN || x > width - MARGIN) velocity.x *= -1;
  else ghost.x = x;
  if (y < MARGIN || y > height - MARGIN) velocity.y *= -1;
  else ghost.y = y;
}

function finish(state, round, reason) {
  const ids = round.participantIds.filter(id => state.players.has(id));
  const cleared = reason === 'cleared';
  const points = cleared ? 3 : 0;
  const { caught, total } = state.ghosts;
  const label = caught + '/' + total + ' caught';
  const headline = cleared ? 'Manor cleared!' : reason === 'midnight' ? 'Midnight!' : 'Out of lives!';
  const resultText = reason === 'too-few-players' ? 'Hunt canceled. Two players needed.'
    : `${headline} ${label} · ${cleared ? '+3 each' : '0 points'}`;
  round.outcome = {
    reason, resultText, winnerIds: cleared ? ids : [],
    pointsByPlayer: Object.fromEntries(ids.map(id => [id, points])),
    metricsByPlayer: Object.fromEntries(ids.map(id => [id, { value: caught, label }])),
  };
  return round.outcome;
}

function royalTeamSize(players) {
  return Math.max(2, Math.min(4, players.length));
}

export function updateRound(state, round, { dtMs, inputs = new Map() }) {
  if (round.outcome) return round.outcome;
  if (round.participantIds.filter(id => state.players.has(id)).length < 2) {
    return finish(state, round, 'too-few-players');
  }
  const delta = Number.isFinite(dtMs) ? Math.max(0, dtMs) : 0;
  const end = Math.min(state.gameEndsMs, state.roundElapsedMs + delta);
  do {
    // Stop exactly at the first deadline so an on-time catch wins the tie
    // without letting a late trap use the remainder of the simulation tick.
    let until = end;
    for (const ghost of state.entities) until = Math.min(until, ghost.due);
    const dt = Math.max(0, Math.min(STEP_MS, until - state.roundElapsedMs));
    const { active, step } = advanceField(state, round, inputs, dt);
    if (state.gameStage === 'royal') state.ghosts.required = royalTeamSize(active);
    const before = state.ghosts.caught;
    for (const { ghost, frozen, catcher, lights } of ghostTeams(state, active)) {
      if (!frozen) roam(state, round, ghost, step);
      const duration = ghost.kind === 'royal' ? ROYAL_TRAP_MS : TRAP_MS;
      ghost.power = catcher ? ghost.power + step / duration : 0;
      if (ghost.power < 1 - 1e-10) continue;
      for (const p of [catcher, ...lights]) {
        if (!round.atSpawn.has(p.id)) credit(round, p.id, 'ghosts');
      }
      removeEntity(state, ghost);
      round.flights.delete(ghost.id);
      state.ghosts.caught++;
    }
    if (state.ghosts.caught === state.ghosts.total) return finish(state, round, 'cleared');
    if (state.roundElapsedMs >= state.gameEndsMs) return finish(state, round, 'midnight');
    for (const ghost of state.entities) {
      if (state.roundElapsedMs < ghost.due) continue;
      state.ghosts.lastEscapeMs = state.roundElapsedMs;
      state.ghosts.lives--;
      if (!state.ghosts.lives) return finish(state, round, 'escaped');
      spawn(state, round, active, ghost);
    }
    if (state.ghosts.caught !== before) {
      replenish(state, round, active);
      if (state.gameStage === 'royal') state.ghosts.required = royalTeamSize(active);
    }
  } while (state.roundElapsedMs < end);
  return null;
}
