import { CRYSTAL, CORE_RADIUS, SHIELD_RADIUS, WAVES, WAVE_MS, within } from '../../shared/coop.js';
import { entity, removeEntity } from './arcade-common.js';
import { prepareTeam, playTeam, teamResult } from './coop.js';
import { credit } from './activity.js';

function launch(state, round, count) {
  const wave = state.team.done;
  const shots = Math.ceil(count / 2) + Number(wave % 3 === 2);
  const offset = round.pick(360) * Math.PI / 180;
  // The approach shortens from 3.1 to 1.9 seconds. A whole wave reaches
  // the crystal at once, including shots starting near the short edges.
  const due = wave * WAVE_MS + 3100 - wave * 150;
  for (let i = 0; i < shots; i++) {
    const angle = offset + i * Math.PI * 2 / shots;
    const dx = Math.cos(angle), dy = Math.sin(angle);
    const radius = Math.min((CRYSTAL.x - 8) / Math.abs(dx), (CRYSTAL.y - 8) / Math.abs(dy));
    entity(state, round, {
      kind: 'meteor', x: CRYSTAL.x + dx * radius, y: CRYSTAL.y + dy * radius,
      power: angle, due,
    });
  }
  state.gameStage = 'incoming';
}

export function createRound(state) {
  const round = prepareTeam(state, 'Starfall Keep', WAVES * WAVE_MS, WAVES, 'waves');
  const count = round.participantIds.length;
  state.team.lives = 2 + Math.floor(count / 2);
  launch(state, round, count);
  return round;
}

function advance(state, round, active, step) {
  if (state.gameStage === 'clear') {
    if (state.roundElapsedMs >= state.team.done * WAVE_MS) launch(state, round, Math.max(2, active.length));
    return;
  }
  for (const meteor of [...state.entities]) {
    const { power: angle, due } = meteor;
    const fraction = Math.min(1, step / (due - state.roundElapsedMs + step));
    meteor.x += (CRYSTAL.x + Math.cos(angle) * CORE_RADIUS - meteor.x) * fraction;
    meteor.y += (CRYSTAL.y + Math.sin(angle) * CORE_RADIUS - meteor.y) * fraction;
    if (active.some(p => within(p, meteor, SHIELD_RADIUS))) {
      for (const p of active) {
        if (!round.atSpawn.has(p.id) && within(p, meteor, SHIELD_RADIUS)) credit(round, p.id, 'blocks');
      }
      removeEntity(state, meteor);
    } else if (state.roundElapsedMs >= due) {
      removeEntity(state, meteor);
      if (--state.team.lives === 0) return teamResult(state, round, 'shattered', 'Crystal shattered!');
    }
  }
  if (!state.entities.length) {
    if (++state.team.done === WAVES) return teamResult(state, round, 'cleared', 'Crystal safe!');
    state.gameStage = 'clear';
  }
}

export function updateRound(state, round, frame) {
  return playTeam(state, round, frame, advance);
}
