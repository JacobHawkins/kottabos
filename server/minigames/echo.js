import { echoAction, FRUITS, VERSES } from '../../shared/echo.js';
import { EchoState } from '../state.js';
import { prepare, tick, validAction } from './arcade-common.js';
import { livingIds } from './last-standing.js';
import { rankedOutcome } from './scoring.js';
import { credit } from './activity.js';

const LEAD_MS = 500;
const BEAT_MS = 500;
const LIGHT_MS = 375;
const REVEAL_MS = 2500;
const recallMs = length => 1800 + length * 380;
const maxDuration = Array.from({ length: VERSES }, (_, i) => {
  const notes = 3 + i, ghost = i >= 2 ? 1 : 0;
  return LEAD_MS + (notes + ghost) * BEAT_MS + recallMs(notes) + REVEAL_MS;
}).reduce((a, b) => a + b, 0);

function listen(state, round, start) {
  round.answers.clear();
  round.playback = round.tune.map(index => ({ index, ghost: false }));
  if (state.echo.ghostPlaced) {
    const slot = 1 + round.pick(round.tune.length - 1);
    round.playback.splice(slot, 0, { index: round.ghost, ghost: true });
  }
  round.listenAt = start + LEAD_MS;
  state.echo.tune.clear();
  for (const p of state.players.values()) {
    p.echoNotes.clear();
    p.dingAtMs = -1;
  }
  state.gameStage = 'listen';
  state.stageEndsMs = round.listenAt + round.playback.length * BEAT_MS;
  Object.assign(state.echo, { verse: state.echo.verse + 1, length: round.tune.length, ghostPlaced: false,
    keeperId: '', note: -1, ghost: false, beat: 0, noteEndsMs: 0 });
}

export function createRound(state) {
  const round = prepare(state, { name: 'Echo Orchard', columns: 24, rows: 15, duration: maxDuration });
  state.echo = new EchoState();
  for (const p of state.players.values()) {
    Object.assign(p, { hearts: p.participating ? 2 : 0, echoSurvived: 0, echoCorrect: 0 });
  }
  round.answers = new Map();
  round.tune = Array.from({ length: 3 }, () => round.pick(FRUITS.length));
  round.nextKeeper = 0;
  listen(state, round, 0);
  return round;
}

// Only the owning socket receives this copy, including after a reconnect.
export function privateAnswer(state, p, round) {
  if (state.gameId !== 'echo' || state.gameStage !== 'recall' || !p?.alive || !round?.answers) return [];
  return round.answers.get(p.id)?.slice() ?? [];
}

export function act(state, p, input, round) {
  if (!round || round.outcome || !validAction(state, p, input, 'echo') ||
      input.verse !== state.echo.verse || state.players.get(p.id) !== p) return false;
  const answer = round.answers.get(p.id) ?? [];
  const allowed = echoAction(state, p, input.index, answer);
  if (!allowed || input.action !== allowed.action) return false;
  if (allowed.action === 'ghost') {
    round.ghost = input.index;
    state.echo.ghostPlaced = true;
  } else {
    // A replay cannot count twice, even when two adjacent notes are equal.
    if (input.position !== allowed.position) return false;
    answer.push(input.index);
    round.answers.set(p.id, answer);
  }
  return true;
}

function chooseKeeper(state, round) {
  for (let i = 0; i < round.participantIds.length; i++) {
    const p = state.players.get(round.participantIds[round.nextKeeper]);
    round.nextKeeper = (round.nextKeeper + 1) % round.participantIds.length;
    if (p?.connected && !p.alive) return p.id;
  }
  return '';
}

function reveal(state, round) {
  let perfect = false;
  state.echo.tune.push(...round.tune);
  for (const id of livingIds(state, round)) {
    const p = state.players.get(id), answer = round.answers.get(id) ?? [];
    if (answer.length) p.echoNotes.push(...answer);
    p.echoCorrect = answer.filter((index, i) => index === round.tune[i]).length;
    if (p.echoCorrect === state.echo.length) {
      credit(round, id, 'verses');
      perfect = true;
    } else {
      p.hearts--;
      p.dingAtMs = state.stageEndsMs;
      p.alive = p.hearts > 0;
    }
    if (p.alive) p.echoSurvived++;
  }
  if (state.echo.verse < VERSES && livingIds(state, round).length > 1) {
    if (perfect) round.tune.push(round.pick(FRUITS.length));
    state.echo.keeperId = chooseKeeper(state, round);
  }
  state.gameStage = 'reveal';
  state.stageEndsMs += REVEAL_MS;
}

function finish(state, round) {
  // A survivor must always outrank another player's final note count.
  const metrics = {};
  for (const id of round.participantIds) {
    const p = state.players.get(id);
    if (!p) continue;
    const verses = p.echoSurvived + (p.echoSurvived === 1 ? ' verse' : ' verses');
    metrics[id] = { value: p.echoSurvived * (VERSES + 3) + p.echoCorrect,
      label: verses + ' · ' + p.echoCorrect + ' correct on last try' };
  }
  return rankedOutcome(state, round, metrics);
}

export function updateRound(state, round, { dtMs }) {
  if (round.outcome) return round.outcome;
  if (state.gameStage !== 'reveal' && livingIds(state, round).length < 2) return finish(state, round);
  tick(state, dtMs);
  while (state.roundElapsedMs >= state.stageEndsMs) {
    if (state.gameStage === 'listen') {
      state.gameStage = 'recall';
      state.stageEndsMs += recallMs(state.echo.length);
      Object.assign(state.echo, { note: -1, noteEndsMs: 0, ghost: false });
    } else if (state.gameStage === 'recall') reveal(state, round);
    else {
      if (state.echo.verse >= VERSES || livingIds(state, round).length < 2) return finish(state, round);
      listen(state, round, state.stageEndsMs);
    }
  }
  if (state.gameStage === 'listen' && state.roundElapsedMs >= round.listenAt) {
    // Publish just the current beat. The gaps separate repeated fruit even
    // with the sound muted, and a reconnect cannot reveal the next fruit.
    const beat = Math.floor((state.roundElapsedMs - round.listenAt) / BEAT_MS);
    const note = round.playback[beat];
    state.echo.beat = beat + 1;
    state.echo.noteEndsMs = round.listenAt + beat * BEAT_MS + LIGHT_MS;
    const lit = state.roundElapsedMs < state.echo.noteEndsMs;
    state.echo.note = lit ? note.index : -1;
    state.echo.ghost = lit && note.ghost;
  }
  return null;
}
