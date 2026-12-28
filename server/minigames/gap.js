import { action, bridged, CROSSINGS, jumping, lanes, TERRAIN } from '../../shared/gap.js';
import { entity } from './arcade-common.js';
import { prepareTeam, playTeam, teamResult } from './coop.js';
import { credit } from './activity.js';

const INTERVALS = [3900, 3600, 3500, 3400, 3300, 3200, 3300, 2300, 3200, 2200, 3100, 2150];

function approach(player, gap, start, retry = false) {
  const i = player.fieldScore;
  // Groups of runners approach the lip slightly out of phase. Reverse the
  // stagger on alternating sections so neither control always goes first.
  const shift = ((player.lane + i) % 3) * 125;
  gap.kind = i === CROSSINGS ? 'finish' : TERRAIN[i];
  gap.due = start + (retry ? 3450 : (INTERVALS[i] ?? 0) + shift);
  gap.power = -1;
  player.jumpedAtMs = -1;
}

export function createRound(state) {
  const round = prepareTeam(state, 'Skybreak Falls', 60_000, CROSSINGS, 'gaps');
  state.team.lives = 2 + 2 * round.participantIds.length;
  round.builders = new Map();
  round.participantIds.forEach((id, i) => {
    const player = state.players.get(id);
    player.lane = i;
    approach(player, entity(state, round, { owner: id }), 0);
  });
  return round;
}

export function act(state, p, input, round) {
  if (!round || round.outcome || !p || state.players.get(p.id) !== p || !round.participantIds.includes(p.id)) return;
  const index = input?.action === 'jump' ? 0 : input?.action === 'bridge' ? 1 : -1;
  const allowed = action(state, p, index);
  if (!allowed || input.target !== allowed.target || allowed.round !== input.round || input.due !== allowed.due) return;
  if (index === 0) p.jumpedAtMs = state.roundElapsedMs;
  else {
    const gap = lanes(state, p).lower;
    gap.power = state.roundElapsedMs;
    // The ring can change before this runner lands.
    round.builders.set(gap.owner, p.id);
  }
}

function advance(state, round, active) {
  const now = state.roundElapsedMs;
  for (const gap of state.entities) {
    const runner = state.players.get(gap.owner);
    if (!runner || gap.kind === 'finish') continue;
    if (gap.kind === 'rescue') {
      if (runner.connected) {
        // Rejoin the tail of the pack instead of attempting every landing
        // missed during a long outage. Keep any lead earned before the drop.
        runner.fieldScore = Math.max(runner.fieldScore, state.team.done);
        approach(runner, gap, now);
      }
      continue;
    }
    if (now < gap.due) continue;
    const landed = jumping(gap, runner) && bridged(gap);
    if (landed) {
      credit(round, runner.id, 'landings');
      credit(round, round.builders.get(gap.owner), 'bridges');
      runner.fieldScore++;
      runner.actionAtMs = now;
    } else {
      runner.dingAtMs = now;
      if (--state.team.lives === 0) return teamResult(state, round, 'out-of-lives', 'All splashed out!');
    }
    round.builders.delete(gap.owner);
    approach(runner, gap, now, !landed);
    // A drop cannot dodge the current hazard. The rescue skiff then carries
    // a reserved runner until they return. Remaining runners close the ring.
    if (!runner.connected && gap.kind !== 'finish') gap.kind = 'rescue';
  }
  if (active.length < 2) return;
  state.team.done = Math.min(...active.map(p => p.fieldScore));
  if (state.team.done === CROSSINGS) return teamResult(state, round, 'cleared', 'Everyone across!');
}

export function updateRound(state, round, frame) {
  return playTeam(state, round, frame, advance);
}
