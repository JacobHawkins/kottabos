import { action, atExit, BELLS, burning, CAGE, FLAME, HOARDS, move, trapped, WINDUP } from '../../shared/pantry.js';
import { validAction } from './arcade-common.js';
import { GameState } from './pantry-state.js';
import { prepareTeam, playTeam, teamResult } from './coop.js';
import { credit } from './activity.js';

function quota(count) {
  return 5 * (Math.max(2, count) - 1) + 1;
}

export function createRound(state) {
  const round = prepareTeam(state, 'Embervault', 58_000, 0, 'treasure');
  round.move = move;
  round.staff = round.participantIds.length;
  state.team.goal = quota(round.staff);
  state.pantry = new GameState();
  round.participantIds.forEach((id, i) => {
    const p = state.players.get(id);
    // A bell and the opposite hoard are already covered at the first whistle.
    const start = i === 0 ? BELLS[0] : HOARDS[1];
    Object.assign(p, { x: start.x + ((i + 1) % 5 - 2) * (i > 1 ? 48 : 0),
      y: start.y + 42 * Math.floor((i + 1) / 5), haul: 0, charge: -1 });
  });
  return round;
}

export function act(state, p, input, round) {
  if (!round || round.outcome || !validAction(state, p, input, 'pantry') ||
      state.players.get(p.id) !== p || !round.participantIds.includes(p.id)) return;
  const request = action(state, p, 0);
  if (!request || request.action !== input.action || request.ringAt !== input.ringAt ||
      request.bell !== input.bell) return;
  const game = state.pantry;
  p.actionAtMs = state.roundElapsedMs;
  if (request.action === 'ring') {
    Object.assign(game, { ringer: p.id, side: request.bell, ringAt: state.roundElapsedMs });
  } else if (request.action === 'loot') {
    credit(round, game.ringer, 'distractions');
    p.haul = 1;
    p.charge = game.ringAt;
    // The first two thieves in one distraction can lift the crown together.
    // A separation or cage drops only the bonus, not the partner's share.
    if (!game.second) {
      const other = state.players.get(game.first);
      if (other?.connected && other.haul && other.charge === game.ringAt) {
        game.second = p.id;
        p.haul = other.haul = 2;
      } else game.first = p.id;
    }
  } else {
    for (const friend of state.players.values()) {
      if (friend.participating && trapped(state, friend)) {
        credit(round, p.id, 'rescues');
        friend.stunnedUntilMs = 0;
        friend.jumpedAtMs = state.roundElapsedMs;
      }
    }
  }
}

function advance(state, round) {
  const now = state.roundElapsedMs, game = state.pantry;
  const age = now - game.ringAt;
  const players = round.participantIds.map(id => state.players.get(id)).filter(Boolean);
  const team = players.filter(p => p.connected);

  if (Math.max(2, team.length) < round.staff && state.team.done < state.team.goal) {
    round.shortSince ??= now;
    if (now - round.shortSince >= 5500) {
      const missing = round.staff - Math.max(2, team.length);
      state.team.goal = Math.max(state.team.done + 1, state.team.goal - missing * 5);
      round.staff -= missing;
      round.shortSince = null;
    }
  } else round.shortSince = null;

  // A reserved character can be caught too. Rescue works even while that
  // character is offline, and disconnected seats do not block the exit.
  if (age >= WINDUP && age < WINDUP + FLAME) {
    for (const p of players) {
      if (!trapped(state, p) && burning(p, game.side)) {
        Object.assign(p, CAGE, { haul: 0, stunnedUntilMs: state.gameEndsMs + 1, hitAtMs: now });
      }
    }
  }
  if (players.every(p => trapped(state, p))) return teamResult(state, round, 'captured', 'Dragon dinner!');
  if (game.second) {
    const a = state.players.get(game.first), b = state.players.get(game.second);
    if (a?.connected && b?.connected && a.haul && b.haul && Math.hypot(a.x - b.x, a.y - b.y) < 160) {
      if (atExit(a) && atExit(b)) {
        credit(round, a.id, 'crowns');
        credit(round, b.id, 'crowns');
        a.haul = b.haul = 0;
        a.jumpedAtMs = b.jumpedAtMs = now;
        state.team.done += 3;
        game.second = game.first = '';
      }
    } else {
      for (const p of [a, b]) if (p?.haul === 2) p.haul = 1;
      game.second = game.first = '';
    }
  }
  for (const p of team) {
    if (p.haul === 1 && atExit(p)) {
      credit(round, p.id, 'loot');
      p.haul = 0;
      p.jumpedAtMs = now;
      state.team.done++;
    }
  }
  state.team.done = Math.min(state.team.done, state.team.goal);
  if (state.team.done === state.team.goal) {
    state.gameStage = 'escape';
    if (team.length >= 2 && team.every(atExit)) return teamResult(state, round, 'cleared', 'Clean getaway!');
  }
}

export function updateRound(state, round, frame) {
  return playTeam(state, round, frame, advance);
}
