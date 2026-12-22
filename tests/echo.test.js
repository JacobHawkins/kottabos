import assert from 'node:assert/strict';
import test from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { Client } from '@colyseus/sdk';
import { createAppServer } from '../server/app.js';
import { PartyState, PlayerState } from '../server/state.js';
import { act, createRound, privateAnswer, updateRound } from '../server/minigames/echo.js';
import { echoAction, echoCue, echoOptions, echoStatus, echoTarget } from '../shared/echo.js';
import { STEP_MS } from '../shared/constants.js';

function start(count = 4) {
  const state = new PartyState({ gameId: 'echo', phase: 'playing', round: 9 });
  const players = Array.from({ length: count }, (_, i) => new PlayerState({ id: String(i), name: 'P' + i }));
  for (const p of players) state.players.set(p.id, p);
  const round = createRound(state);
  const answer = p => privateAnswer(state, p, round);
  const step = (dtMs = STEP_MS) => updateRound(state, round, { dtMs });
  const advance = () => step(state.stageEndsMs - state.roundElapsedMs);
  const send = (p, index, fields) => act(state, p, { action: 'echo', round: 9, verse: state.echo.verse,
    position: answer(p).length, index, ...fields }, round);
  const repeat = (p, notes) => { for (const note of notes) assert.ok(send(p, note)); };
  // Obtain the melody exactly as a player with muted audio would.
  function watch() {
    const seen = new Map();
    while (state.gameStage === 'listen') {
      const cue = echoCue(state);
      if (cue) seen.set(cue.id, cue);
      step(Math.min(STEP_MS, state.stageEndsMs - state.roundElapsedMs));
    }
    const cues = [...seen.values()];
    const notes = cues.filter(cue => !cue.ghost).map(cue => cue.index);
    assert.equal(notes.length, state.echo.length);
    return { notes, ghosts: cues.filter(cue => cue.ghost) };
  }
  return { state, round, players, answer, step, advance, send, repeat, watch };
}

test('only the current cue is visible and each recall stays private through a disconnect until all answers appear together', () => {
  const { state, players: [a, b, c], answer, advance, send, repeat, watch } = start(3);
  assert.equal(state.echo.length, 3);
  assert.equal(state.echo.tune.length, 0);
  assert.equal(echoCue(state), null);
  assert.equal(send(a, 1), false);
  const { notes } = watch();
  assert.equal(state.gameStage, 'recall');
  assert.equal(state.echo.note, -1);
  assert.equal(state.echo.tune.length, 0);
  const before = state.toJSON();
  assert.ok(send(a, notes[0]));
  assert.deepEqual(state.toJSON(), before);
  assert.deepEqual(answer(b), []);
  answer(a).push(99);
  a.connected = false;
  assert.equal(send(a, notes[1]), false);
  a.connected = true;
  assert.deepEqual(answer(a), [notes[0]]);
  repeat(a, notes.slice(1));
  repeat(b, notes.slice(0, 2));
  assert.deepEqual(state.toJSON(), before);
  assert.equal(send(a, 0), false);
  c.connected = false;
  advance();
  assert.equal(state.gameStage, 'reveal');
  assert.deepEqual([...state.echo.tune], notes);
  assert.deepEqual([...a.echoNotes], notes);
  assert.deepEqual([...b.echoNotes], notes.slice(0, 2));
  assert.deepEqual([...c.echoNotes], []);
  assert.deepEqual([a.hearts, b.hearts, c.hearts], [2, 1, 1]);
  advance();
  assert.equal(state.echo.length, 4);
  assert.equal(a.echoNotes.length, 0);
  assert.equal(state.echo.tune.length, 0);
  assert.deepEqual(watch().notes.slice(0, 3), notes);
});

test('recall rejects spectators, forged roles, bad indexes, duplicates, gaps, stale verses and stale rounds', () => {
  const { state, players: [a], send, watch, advance, answer } = start();
  const late = new PlayerState({ id: 'late' });
  state.players.set(late.id, late);
  const { notes } = watch();
  assert.equal(send(late, 0), false);
  for (const index of [-1, 4, 1.5, Infinity, null, '1']) assert.equal(send(a, index), false);
  for (const fields of [{ round: 8 }, { verse: 2 }, { position: 1 }, { action: 'ghost' }]) assert.equal(send(a, 0, fields), false);
  assert.ok(send(a, 0));
  assert.equal(send(a, 0, { position: 0 }), false);
  assert.deepEqual(answer(a), [0]);
  advance();
  advance();
  assert.equal(state.echo.verse, 2);
  assert.deepEqual(watch().notes, notes, 'an unsuccessful verse repeats at the same length');
  assert.equal(send(a, 2, { verse: 1 }), false);
  assert.deepEqual(answer(a), []);
});

test('one rotating ghost keeper may insert a hollow cue without changing what survivors must repeat', () => {
  const { state, players: [a,b,c,d], watch, repeat, send, advance } = start();
  for (let verse = 1; verse <= 2; verse++) {
    const { notes } = watch();
    for (const p of [c,d]) repeat(p, notes);
    advance();
    if (verse === 1) advance();
  }
  assert.ok(!a.alive && !b.alive);
  assert.equal(state.echo.keeperId, a.id);
  assert.equal(echoOptions(state, b).length, 0);
  assert.equal(echoOptions(state, a).length, 4);
  assert.match(echoStatus(state, a), /ghost fruit/);
  const ghost = { action: 'ghost' };
  assert.equal(send(b, 0, ghost), false);
  assert.equal(send(c, 0, ghost), false);
  const before = state.toJSON();
  assert.ok(send(a, 2, ghost));
  assert.deepEqual(state.toJSON(), { ...before, echo: { ...before.echo, ghostPlaced: true } });
  assert.equal(send(a, 0, ghost), false);
  advance();
  const { notes, ghosts } = watch();
  assert.equal(notes.length, 5);
  assert.deepEqual(ghosts.map(g => g.index), [2]);
  assert.equal(send(a, 2), false);
  repeat(c, notes); repeat(d, notes);
  advance();
  assert.equal(c.hearts, 2);
  assert.equal(state.echo.keeperId, b.id);
  assert.equal(send(b, 1, { ...ghost, verse: 2 }), false);
  assert.ok(send(b, 1, ghost));
  advance();
  assert.equal(watch().ghosts[0].index, 1);
});

test('survival takes priority, with correct positions on the last attempt breaking simultaneous exits', () => {
  const { players: [a,b,c,d], watch, repeat, advance, step } = start();
  const first = watch().notes;
  repeat(a, first);
  advance(); advance();
  const next = watch().notes;
  const miss = [(next[0] + 1) % 4, ...next.slice(1)];
  repeat(b, miss);
  repeat(c, next.slice(0, 1));
  repeat(d, next.slice(0, 1));
  assert.equal(advance(), null, 'the last reveal is visible before results');
  const result = advance();
  assert.deepEqual(result.winnerIds, [a.id]);
  assert.equal(b.echoCorrect, 3);
  assert.deepEqual(result.pointsByPlayer, { [a.id]: 4, [b.id]: 3, [c.id]: 1, [d.id]: 1 });
  assert.equal(step(), result);
});

test('a full twelve-player game with ghosts runs eight verses in under 90 seconds', () => {
  const { state, players, watch, repeat, send, advance } = start(12);
  const [keeper, ...survivors] = players;
  let result;
  for (let i = 1; i <= 8; i++) {
    const { notes, ghosts } = watch();
    assert.equal(notes.length, i + 2);
    assert.equal(ghosts.length, Number(i >= 3));
    for (const p of survivors) repeat(p, notes);
    advance();
    if (i >= 2 && i < 8) assert.ok(send(keeper, 0, { action: 'ghost' }));
    result = advance();
  }
  assert.ok(state.roundElapsedMs < 90_000);
  assert.equal(state.echo.verse, 8);
  assert.equal(result.winnerIds.length, 11);
  assert.equal(result.pointsByPlayer[keeper.id], 1);
  assert.equal(result.pointsByPlayer[survivors[0].id], 2);
});

test('tree taps and number keys use the same four fruit indexes', () => {
  const { state, players: [a], watch } = start();
  assert.equal(echoAction(state, a, 1, []), null);
  watch();
  for (let i = 0; i < 4; i++) {
    const index = echoTarget(state, 96 + i * 192, 240);
    assert.equal(index, i);
    assert.deepEqual(echoAction(state, a, index, [0]), { action: 'echo', round: 9, verse: 1, index, position: 1 });
  }
  for (const [x, y] of [[-1,100],[768,240],[50,40],[50,450],[NaN,240]]) assert.equal(echoTarget(state, x, y), null);
});

test('only the answering socket can recover partial notes, both clients see them at the reveal', async t => {
  const server = await createAppServer({ port: 0, voteMs: 400, introMs: 80, countdownMs: 80, log: false });
  await server.listen();
  const client = new Client('http://127.0.0.1:' + server.httpServer.address().port);
  const sockets = [];
  t.after(async () => {
    await Promise.allSettled(sockets.filter(r => r.connection.isOpen).map(r => r.leave()));
    await server.close();
  });
  const watch = (room, inbox) => {
    sockets.push(room);
    for (const name of ['notice', 'welcome', 'pong']) room.onMessage(name, () => {});
    room.onMessage('echoAnswer', reply => inbox.push(reply));
    return room;
  };
  async function until(predicate) {
    const deadline = Date.now() + 4000;
    while (!predicate() && Date.now() < deadline) await delay(10);
    assert.ok(predicate());
  }
  const publicInbox = [], privateInbox = [], restored = [];
  const host = watch(await client.create('party', { name: 'Host' }), publicInbox);
  let guest = watch(await client.joinById(host.roomId, { name: 'Guest' }), privateInbox);
  const room = server.rooms.get(host.roomId), state = room.state;
  const id = [...state.players.values()].find(p => p.name === 'Guest').id;
  host.send('start');
  await until(() => state.phase === 'gameVote');
  host.send('vote', { phase: 'gameVote', round: state.round, choice: 'echo' });
  await until(() => guest.state.phase === 'playing');
  assert.equal(guest.state.echo.length, 3);
  for (let n = 0; state.gameStage === 'listen' && n < 90; n++) room.step();
  await until(() => guest.state.gameStage === 'recall');
  const verse = guest.state.echo.verse, round = guest.state.round;
  for (const [position, index] of [1, 3].entries()) guest.send('action', { action: 'echo', round, verse, index, position });
  await until(() => privateInbox.length === 2);
  assert.deepEqual(privateInbox.at(-1), { round, verse, answer: [1, 3] });
  const token = guest.reconnectionToken;
  guest.reconnection.enabled = false;
  guest.connection.close(4010, 'recovery test');
  await until(() => !state.players.get(id).connected);
  guest = watch(await client.reconnect(token), restored);
  guest.send('identify');
  await until(() => restored.length && guest.state.players?.get(id)?.connected && host.state.players.get(id)?.connected);
  assert.deepEqual(restored.at(-1), { round, verse, answer: [1, 3] });
  assert.equal(host.state.players.get(id).echoNotes.length, 0);
  assert.equal(guest.state.players.get(id).echoNotes.length, 0);
  assert.equal(host.state.echo.tune.length, 0);
  guest.send('action', { action: 'echo', round, verse, index: 2, position: 2 });
  await until(() => restored.at(-1).answer.length === 3);
  for (let n = 0; state.gameStage === 'recall' && n < 100; n++) room.step();
  await until(() => host.state.gameStage === 'reveal' && guest.state.gameStage === 'reveal');
  for (const seat of [host, guest]) {
    assert.deepEqual([...seat.state.players.get(id).echoNotes], [1, 3, 2]);
    assert.equal(seat.state.echo.tune.length, 3);
  }
  assert.deepEqual(publicInbox, []);
});
