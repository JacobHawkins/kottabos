import { randomInt } from 'node:crypto';
import { RockState } from '../state.js';
import { credit } from './activity.js';
import { brinkBounds, onBrink, throwingRocks, ROCK_COOLDOWN_MS, ROCK_FLIGHT_MS, ROCK_IMPACT_MS, ROCK_RADIUS } from '../../shared/brink.js';

export function prepareRocks(state) {
  state.rocks?.clear();
  for (const player of state.players.values()) {
    Object.assign(player, { vx: 0, vy: 0, hitAtMs: -10000, actionAtMs: -10000,
      jumpedAtMs: -1, rockReadyMs: 0, rockImmuneUntilMs: 0, immuneUntilMs: 0, stunnedUntilMs: 0 });
  }
}

export function startThrowing(p, now) {
  p.alive = false;
  p.actionAtMs = -10000;
  p.rockReadyMs = Math.floor(now);
}

export function throwRock(state, p, input, round) {
  if (!throwingRocks(state, p) || !p.connected || input?.action !== 'rock' || input.round !== state.round ||
      !round?.participantIds.includes(p.id) || round.outcome ||
      input.ready !== p.rockReadyMs || p.rockReadyMs > state.roundElapsedMs) return;
  const { x, y } = input;
  const { width, height } = round.arena;
  if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || x >= width || y < 0 || y >= height) return;
  if (state.gameId === 'brink' && !onBrink(input, brinkBounds(state.roundElapsedMs).inset)) return;

  // Pick a point on the expanded perimeter. Players choose only the target.
  const edge = randomInt(4), along = randomInt(10000) / 10000;
  const originX = edge === 0 ? -40 : edge === 1 ? width + 40 : along * width;
  const originY = edge === 2 ? -40 : edge === 3 ? height + 40 : along * height;
  p.actionAtMs = state.roundElapsedMs;
  // An integer deadline survives the wire exactly. Echoing it rejects a
  // duplicated throw even if it arrives after the cooldown has finished.
  p.rockReadyMs = Math.ceil(p.actionAtMs + ROCK_COOLDOWN_MS);
  state.rocks.push(new RockState({ owner: p.id, x, y, originX, originY, due: p.actionAtMs + ROCK_FLIGHT_MS }));
}

export function impactRocks(state, round, beforeMs, living) {
  if (!state.rocks?.length) return;
  const now = state.roundElapsedMs;
  for (const rock of state.rocks) {
    if (rock.due <= beforeMs || rock.due > now) continue;
    const dx = rock.x - rock.originX, dy = rock.y - rock.originY;
    const force = 340 / Math.hypot(dx, dy);
    for (const p of living) {
      if (p.rockImmuneUntilMs > now || Math.hypot(rock.x - p.x, rock.y - p.y) > ROCK_RADIUS) continue;
      credit(round, rock.owner, 'rockHits');
      // Only block another rock. Punch protection has its own deadline.
      p.rockImmuneUntilMs = now + 1600;
      p.hitAtMs = now;
      p.vx = dx * force;
      p.vy = dy * force;
    }
  }
  while (state.rocks.length && now >= state.rocks[0].due + ROCK_IMPACT_MS) state.rocks.shift();
}
