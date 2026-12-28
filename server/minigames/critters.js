import { traits } from '../../shared/critters.js';
import { validAction } from './arcade-common.js';
import { playTeam, prepareTeam, teamResult } from './coop.js';
import { GameState, detective } from './critters-state.js';
import { credit } from './activity.js';

function shuffle(list, pick) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = pick(i + 1);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

function nextCase(state, round) {
  const { pick, participantIds } = round;
  const c = state.critters = new GameState({ caseId: ++round.serial, evidence: 0, accused: -1 });
  state.gameStage = 'search';
  const ids = participantIds.filter(id => state.players.has(id));
  // Assemble pairs before choosing a thief. Both detectives in a duo
  // need a partner even when one has two clues. No telltale central suspect.
  const count = 6 + Math.floor(state.team.done / 2);
  const palette = [0, 1, 2].map(() => shuffle([0, 1, 2], pick));
  const axes = shuffle([0, 1, 2], pick);
  const crowd = [];
  for (let i = 0; i < count; i++) {
    const pair = Math.floor(i / 2);
    const mix = [i % 2, pair % 2, Math.floor(pair / 2)];
    if (state.team.done < 2 && pair === 2) mix[1] = 2;
    crowd.push(mix.reduce((code, value, j) => code + palette[axes[j]][value] * 3 ** axes[j], 0));
  }
  const thief = crowd[pick(count - count % 2)];
  const answer = traits(thief);
  const evidence = [];
  const split = shuffle([0, 1, 2], pick).slice(0, Math.max(0, ids.length - 3));
  for (const i of axes) {
    const value = answer[i];
    if (!split.includes(i)) evidence.push(1 << (i * 3 + value));
    else for (const other of [0, 1, 2]) {
      if (other !== value) evidence.push(1 << (9 + i * 3 + other));
    }
  }
  c.suspects.push(...shuffle(crowd, pick));
  round.culprit = c.suspects.indexOf(thief);
  round.clues = new Map();
  for (const id of ids) c.detectives.push(detective(id));
  if (ids.length === 2) {
    // The single-clue witness identifies the correct member of the pair.
    [evidence[0], evidence[1]] = [evidence[1], evidence[0]];
    if (pick(2)) ids.reverse();
  } else shuffle(evidence, pick);
  for (let i = 0; i < Math.max(ids.length, evidence.length); i++) {
    const id = ids[i % ids.length];
    round.clues.set(id, (round.clues.get(id) || 0) | evidence[i % evidence.length]);
  }
  round.dealClues = true;
}

export function createRound(state) {
  const round = prepareTeam(state, 'Acorn Market', 60_000, 5, 'cases');
  state.team.lives = 3;
  nextCase(state, round);
  return round;
}

export function act(state, player, input, round) {
  if (!validAction(state, player, input, 'critters') || !round || round.outcome ||
      state.gameStage !== 'search' || input.caseId !== state.critters.caseId) return;
  const c = state.critters, d = c.detectives.find(d => d.id === player.id);
  const i = input.suspect;
  if (!d || !Number.isInteger(i) || i < 0 || i >= c.suspects.length) return;
  if (input.action === 'share') {
    if (!d.shared) credit(round, player.id, 'clues');
    c.evidence |= round.clues.get(player.id);
    d.shared = true;
  } else if (input.action === 'select') d.cursor = i;
  else {
    // Ordered actions can arrive before a detective sees a cursor patch.
    // Mark or vote for the server's current selection.
    if (input.action === 'mark') d.mark = d.mark === d.cursor ? -1 : d.cursor;
    if (input.action === 'arrest') d.vote = d.vote === d.cursor ? -1 : d.cursor;
  }
}

function advance(state, round) {
  if (state.gameStage !== 'search') {
    if (state.roundElapsedMs >= state.stageEndsMs) {
      if (!state.team.lives) return teamResult(state, round, 'wrong-arrest', 'The thief got away!');
      if (state.team.done === state.team.goal) return teamResult(state, round, 'cleared', 'Case closed!');
      nextCase(state, round);
    }
    return;
  }
  const c = state.critters;
  const active = c.detectives.filter(d => state.players.get(d.id)?.connected);
  if (active.length >= 2) {
    for (const d of c.detectives) {
      if (active.includes(d)) continue;
      d.vote = d.mark = -1;
      if (d.shared) continue;
      // Release missing testimony to a remaining detective, never the public board.
      const backup = active.find(a => !a.shared) || active[0];
      const clue = round.clues.get(d.id);
      if ((c.evidence & clue) !== clue) {
        round.clues.set(backup.id, round.clues.get(backup.id) | clue);
        backup.shared = false;
        round.dealClues = true;
      }
      d.shared = true;
    }
    const choice = active[0].vote;
    if (choice < 0 || !active.every(d => d.shared && d.vote === choice)) return;
    c.accused = choice;
    if (choice === round.culprit) {
      state.team.done++;
      state.gameStage = 'caught';
    } else {
      state.team.lives--;
      state.gameStage = 'escaped';
    }
    state.stageEndsMs = Math.min(state.gameEndsMs, state.roundElapsedMs + 1450);
    if (state.roundElapsedMs >= state.gameEndsMs) return advance(state, round);
  }
}

export function updateRound(state, round, frame) {
  return playTeam(state, round, frame, advance);
}
