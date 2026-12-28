import { STEP_MS } from '../../shared/constants.js';
import { arenaFor } from '../../shared/arena.js';
import {
  COVER, FLASH_MS, HEIST, MIRRORS, RUBY, SWEEP_MS, heistAction, inBeam, inReflection,
  mirrorTime, moveHeist, onDock, sweepAt,
} from '../../shared/heist.js';
import { entity, prepare, rankedResult, validAction } from './arcade-common.js';
import { credit } from './activity.js';

// Paired starting spots and gem routes give both halves of the beach the same
// opportunities. The opening up-and-back run teaches a quick deposit.
const GEMS = [
  [348, 272], [220, 232], [68, 204], [104, 62], [262, 84], [184, 370], [322, 130],
  [56, 408], [286, 300], [208, 44], [192, 170], [26, 252], [356, 36], [116, 194],
];

export function createRound(state) {
  const round = prepare(state, HEIST);
  round.arena = arenaFor(state);
  round.homes = new Map();
  round.participantIds.forEach((id, i) => {
    const offset = 36 + 64 * Math.floor(i / 2);
    Object.assign(state.players.get(id), { x: 384 + (i % 2 ? offset : -offset), y: 344,
      hearts: 3, haul: 0, fieldScore: 0, hitAtMs: -10000 });
  });
  for (const pos of MIRRORS) entity(state, round, { ...pos, kind: 'mirror' });
  const pairs = 6 + Math.ceil(round.participantIds.length * 2 / 3);
  for (const [left, y] of GEMS.slice(0, pairs)) {
    for (const x of [left, round.arena.width - left]) {
      const gem = entity(state, round, { x, y, kind: 'gem', power: 1 });
      round.homes.set(gem.id, { x, y });
    }
  }
  return round;
}

export function act(state, player, input, round) {
  if (input?.action !== 'mirror' || !validAction(state, player, input, 'heist') ||
      !round?.participantIds.includes(player.id) || round.outcome) return;
  // Recompute eligibility and timing. An old tap cannot turn a newly available mirror.
  const turn = heistAction(state, player, input.index);
  if (!turn || turn.sweep !== input.sweep) return;
  const m = state.entities[turn.index];
  Object.assign(m, { owner: player.id, due: mirrorTime(turn.sweep, turn.index), power: turn.sweep % 2 ? -1 : 1 });
}

function restore(gem, round, now) {
  // A fixed pool keeps the beach bounded even if the same loot spills repeatedly.
  const home = round.homes.get(gem.id);
  Object.assign(gem, { ...home, owner: '', due: home ? now + 1200 : HEIST.duration + 1 });
}

function spill(gem, p, round, index) {
  for (let attempt = 0; attempt < 12; attempt++) {
    const angle = index * 2.4 + attempt * Math.PI / 6;
    const x = p.x + Math.cos(angle) * 44, y = p.y + Math.sin(angle) * 44;
    if (x < 16 || y < 16 || x > round.arena.width - 16 || y > round.arena.height - 16 ||
        onDock({ x, y }) || COVER.some(c => Math.hypot(x - c.x, y - c.y) < c.r + 14)) continue;
    Object.assign(gem, { x, y });
    break;
  }
  gem.owner = '';
}

function collect(gem, players, round, now) {
  let best = 23, candidates = [];
  for (const player of players) {
    if (!player.alive || !player.connected || now - player.hitAtMs < 1200 || onDock(player)) continue;
    const distance = Math.hypot(player.x - gem.x, player.y - gem.y);
    if (distance > best) continue;
    if (distance < best) candidates = [];
    best = distance;
    candidates.push(player);
  }
  if (!candidates.length) return;
  // A gem can be stolen only once. Break exact ties without favoring the host.
  const winner = candidates.length === 1 ? candidates[0] : candidates[round.pick(candidates.length)];
  gem.owner = winner.id;
  winner.haul += gem.power;
}

function advance(state, round, players, inputs, dtMs) {
  const now = state.roundElapsedMs;
  const beam = sweepAt(now);
  if (!round.ruby && now >= HEIST.duration - 10000) {
    round.ruby = entity(state, round, { ...RUBY, kind: 'ruby' });
  }
  const mirrors = [];
  for (let i = 0; i < MIRRORS.length; i++) {
    const m = state.entities[i];
    if (!m.owner) continue;
    if (beam.sweep > Math.floor(m.due / SWEEP_MS)) Object.assign(m, { owner: '', due: 0, power: 0 });
    else if (now >= m.due && now < m.due + FLASH_MS) mirrors.push(m);
  }
  for (const p of players) {
    if (!p.alive) continue;
    const input = p.connected && inputs.get(p.id);
    if (input) Object.assign(p, moveHeist(p, input, dtMs, round.arena, state, p));
    if (onDock(p)) {
      if (p.connected && p.haul) {
        if (round.ruby?.owner === p.id) credit(round, p.id, 'rubies');
        p.fieldScore += p.haul;
        p.haul = 0;
        for (const gem of state.entities) {
          if (gem.kind !== 'mirror' && gem.owner === p.id) restore(gem, round, now);
        }
      }
      continue;
    }
    if (now < p.immuneUntilMs || (!inBeam(p, beam) && !mirrors.some(m => inReflection(p, m)))) continue;
    p.hitAtMs = now;
    p.immuneUntilMs = (beam.sweep + 1) * SWEEP_MS;
    p.hearts--;
    p.alive = p.hearts > 0;
    p.haul = 0;
    let index = 0;
    for (const gem of state.entities) {
      if (gem.kind !== 'mirror' && gem.owner === p.id) spill(gem, p, round, index++);
    }
  }
  for (const gem of state.entities) {
    if (gem.kind === 'mirror') continue;
    if (gem.owner && !state.players.has(gem.owner)) restore(gem, round, now);
    if (!gem.owner && gem.due <= now) collect(gem, players, round, now);
  }
}

export function updateRound(state, round, { dtMs, inputs = new Map() }) {
  if (round.outcome) return round.outcome;
  const players = round.participantIds.map(id => state.players.get(id)).filter(Boolean);
  const delta = Number.isFinite(dtMs) ? Math.max(0, dtMs) : 0;
  const end = Math.min(state.gameEndsMs, state.roundElapsedMs + delta);
  // Even a long simulation step must resolve the moving beam along its path.
  do {
    const from = state.roundElapsedMs;
    state.roundElapsedMs = Math.min(from + STEP_MS, end);
    advance(state, round, players, inputs, state.roundElapsedMs - from);
    if (players.every(p => !p.alive) || state.roundElapsedMs >= state.gameEndsMs) {
      return rankedResult(state, round, 'fieldScore', 'banked');
    }
  } while (state.roundElapsedMs < end);
  return null;
}
