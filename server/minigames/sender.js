import {
  GUARDIAN, WAVE_MS, REVIVE_MS, REVIVE_RANGE, IMPACT_MS, waveY, action, required, move,
} from '../../shared/sender.js';
import { within } from '../../shared/coop.js';
import { entity, removeEntity } from './arcade-common.js';
import { prepareTeam, playTeam, teamResult } from './coop.js';
import { credit } from './activity.js';

const HITS = 8;

function stage(state, name, ms) {
  state.gameStage = name;
  state.stageEndsMs = Math.min(state.gameEndsMs, state.roundElapsedMs + ms);
}

function flight(state, from, target, ms) {
  const orb = state.entities[0];
  Object.assign(orb, {
    x: from.x, y: from.y, owner: target?.id ?? '',
    power: state.roundElapsedMs, due: state.roundElapsedMs + ms,
  });
  stage(state, target ? 'pass' : 'return', ms);
}

// Cycle through the seats in order. If a defender falls mid-pass, choose
// someone else and give them a full flight's warning. With nobody left to
// receive it, keep the charge while the last defender goes for a revive.
function route(state, round, active, from) {
  const { done, ready } = state.team;
  if (ready >= required(state, active.length)) return flight(state, from, null, 850);
  const n = round.participantIds.length;
  let recipient;
  for (let i = 0; i < n; i++) {
    const id = round.participantIds[(round.next + i) % n];
    const candidate = state.players.get(id);
    if (candidate?.connected && candidate.alive && !candidate.charge) {
      recipient = candidate;
      break;
    }
  }
  if (!recipient) {
    Object.assign(state.entities[0], { x: from.x, y: from.y, owner: '' });
    stage(state, 'hold', state.gameEndsMs);
    return;
  }
  round.next = (recipient.lane + 1) % n;
  const flightMs = done < 2 ? 2400 : done < 5 ? 1850 : 1550;
  flight(state, from, recipient, flightMs + (ready ? 0 : 600));
}

function launch(state, round, active) {
  state.team.ready = 0;
  for (const id of round.participantIds) {
    const p = state.players.get(id);
    if (p) p.charge = 0;
  }
  route(state, round, active, GUARDIAN);
}

export function createRound(state) {
  const round = prepareTeam(state, 'The Sunken Colossus', 90_000, HITS, 'hits');
  round.move = move;
  round.next = 0;
  round.slamAt = Infinity;
  round.slamIndex = 0;
  const count = round.participantIds.length;
  const columns = Math.ceil(count / Math.ceil(count / 5));
  const active = round.participantIds.map((id, i) => {
    const row = Math.floor(i / columns);
    const span = Math.min(columns, count - row * columns);
    return Object.assign(state.players.get(id), {
      x: 288 + ((i % columns) - (span - 1) / 2) * Math.min(220, 540 / span),
      y: count <= 5 ? 252 : 176 + row * 94, hearts: 2, lane: i,
    });
  });
  for (const { id, x, y } of active) round.atSpawn.set(id, { x, y });
  entity(state, round, { kind: 'orb' });
  launch(state, round, active);
  return round;
}

export function act(state, me, input, round) {
  if (!round || round.outcome || input?.action !== 'shield' || input.round !== state.round ||
      !action(state, me, 0) || state.players.get(me.id) !== me || !round.participantIds.includes(me.id) ||
      input.shot !== Math.round(state.entities[0].due)) return;
  me.actionAtMs = state.roundElapsedMs;
}

function hurt(p, now) {
  if (!p.alive || p.immuneUntilMs > now) return;
  p.hitAtMs = now;
  p.immuneUntilMs = now + 1350;
  if (--p.hearts === 0) p.alive = false;
}

function recover(round, active, now, step) {
  for (const p of active) {
    if (p.alive) continue;
    const help = active.some(other => other.alive && within(p, other, REVIVE_RANGE));
    p.distance = help ? p.distance + step : 0;
    if (p.distance + 1e-6 < REVIVE_MS) continue;
    for (const other of active) {
      if (other.alive && !round.atSpawn.has(other.id) && within(p, other, REVIVE_RANGE)) {
        credit(round, other.id, 'rescues');
      }
    }
    Object.assign(p, { alive: true, hearts: 2, distance: 0, immuneUntilMs: now + 1600 });
  }
}

function fists(state, round, active) {
  const now = state.roundElapsedMs;
  const slam = state.entities[1];
  if (slam) {
    if (now < slam.due) return;
    const y = waveY(slam, now);
    // Reserved characters still take the shockwave where they were standing.
    for (const id of round.participantIds) {
      const p = state.players.get(id);
      if (p && Math.abs(p.x - slam.x) <= slam.power && Math.abs(p.y - y) <= 18) hurt(p, now);
    }
    if (now >= slam.due + WAVE_MS) removeEntity(state, slam);
  } else if (now >= round.slamAt) {
    const living = active.filter(p => p.alive);
    if (!living.length) return;
    const fast = state.team.done >= 5;
    const target = living[round.slamIndex++ % living.length];
    entity(state, round, {
      kind: 'slam', x: target.x, power: fast ? 86 : 70, due: now + (fast ? 1520 : 1920),
    });
    round.slamAt = now + (fast ? 4300 : 5600);
  }
}

function advance(state, round, active, step) {
  const now = state.roundElapsedMs;
  if (state.gameStage === 'rubble') {
    if (now >= state.stageEndsMs) return teamResult(state, round, 'cleared', 'The colossus crumbles!');
    return;
  }
  if (state.gameStage === 'defeat') {
    if (now >= state.stageEndsMs) return teamResult(state, round, 'fallen', 'Everyone fell!');
    return;
  }
  recover(round, active, now, step);
  fists(state, round, active);
  const orb = state.entities[0];
  if (state.gameStage === 'pass') {
    const target = state.players.get(orb.owner);
    if (!target?.alive || !target.connected) {
      route(state, round, active, target ?? orb);
    } else if (now >= orb.due) {
      if (target.actionAtMs >= orb.power) {
        credit(round, target.id, 'volleys');
        target.charge = 1;
        state.team.ready++;
        route(state, round, active, target);
      } else {
        hurt(target, now);
        stage(state, 'miss', 1080);
      }
    }
  } else if (state.gameStage === 'hold') {
    route(state, round, active, orb);
  } else if (state.gameStage === 'return' && now >= orb.due) {
    if (++state.team.done === 2) round.slamAt = now + 400;
    if (state.team.done === HITS) {
      if (now >= state.gameEndsMs) return teamResult(state, round, 'cleared', 'The colossus crumbles!');
      stage(state, 'rubble', 1600);
    } else stage(state, 'impact', IMPACT_MS);
  } else if (now >= state.stageEndsMs) launch(state, round, active);
  if (state.gameStage !== 'rubble' && round.participantIds.every(id => !state.players.get(id)?.alive)) {
    stage(state, 'defeat', 1200);
  }
}

export function updateRound(state, round, frame) {
  return playTeam(state, round, frame, advance);
}
