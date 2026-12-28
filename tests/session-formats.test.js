import test from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import { Client } from '@colyseus/sdk';
import { createAppServer } from '../server/app.js';
import { GAME_CHOICES, SESSION_FORMATS, isCoop, isLastRound } from '../shared/party.js';

async function until(check, message) {
  const end = Date.now() + 5000;
  while (!check() && Date.now() < end) await delay(10);
  assert.ok(check(), message);
}

async function party(t, size = 2) {
  const server = await createAppServer({ port: 0, log: false });
  await server.listen();
  const client = new Client('http://127.0.0.1:' + server.httpServer.address().port);
  const peers = [];
  t.after(async () => {
    await Promise.allSettled(peers.filter(p => p.connection.isOpen).map(p => p.leave()));
    await server.close();
  });
  function observe(peer) {
    peers.push(peer);
    peer.records = [];
    for (const type of ['welcome', 'notice', 'testimony']) peer.onMessage(type, () => {});
    peer.onMessage('roundRecord', record => peer.records.push(record));
    peer.onMessage('pong', ({ sentAt }) => { peer.ack = sentAt; });
    peer.onMessage('disbanded', () => { peer.disbanded = true; });
    return peer;
  }
  const host = observe(await client.create('party', { name: 'Host' }));
  const room = server.rooms.get(host.roomId);
  // Only pause automatic simulation. SDK traffic and schema patches stay live.
  room.setTimestep();
  const join = async name => observe(await client.joinById(room.roomId, { name }));
  const reconnect = async token => observe(await client.reconnect(token));
  for (let i = 1; i < size; i++) await join('Guest ' + i);
  await until(() => peers.every(p => p.state.players?.size === size), 'party sees all seats');
  return { room, state: room.state, host, guest: peers[1], peers, join, reconnect };
}

// The ordered pong confirms even ignored commands have reached the server.
async function flush(peer) {
  const sentAt = (peer.ack ?? 0) + 1;
  peer.send('ping', { sentAt });
  await until(() => peer.ack === sentAt, 'server processed earlier messages');
}

function settings({ session: { sessionFormat, gamePool }, gameSelection, skipIntros }) {
  return { sessionFormat, gamePool, gameSelection, skipIntros };
}

function configure(peer, options) {
  for (const [key, value] of Object.entries(options)) peer.send(key, value);
}

async function start(host, options) {
  configure(host, options);
  host.send('start');
  await flush(host);
}

function expire(room, phase) {
  assert.equal(room.state.phase, phase);
  assert.ok(room.state.phaseEndsAt > 0, phase + ' has a deadline');
  room.state.phaseEndsAt = Date.now();
  room.step();
}

async function vote(room, peer, choice) {
  const { phase, round } = room.state;
  assert.equal(phase, 'gameVote');
  peer.send('vote', { phase, round, choice });
  await flush(peer);
  expire(room, phase);
  assert.equal(room.state.gameId, choice);
  expire(room, 'countdown');
}

function finish(room, onTick) {
  const { state } = room;
  assert.equal(state.phase, 'playing');
  for (let i = 0; state.phase === 'playing' && i < 3000; i++) {
    onTick?.(state);
    room.step();
  }
  assert.equal(state.phase, 'results', state.gameId + ' finished');
}

test('only the lobby host can change valid options and excluded games cannot win even an empty ballot', async t => {
  const { room, state, host, guest } = await party(t);
  const defaults = { sessionFormat: 'endless', gamePool: 'all', gameSelection: 'vote', skipIntros: false };
  assert.deepEqual(settings(guest.state), defaults);
  const options = { sessionFormat: 'quick', gamePool: 'competitive', gameSelection: 'sequential', skipIntros: true };
  configure(guest, options);
  guest.send('start');
  await flush(guest);
  assert.equal(state.phase, 'lobby');
  assert.deepEqual(settings(state), defaults);
  for (const value of ['unknown', 'constructor', 5, { rounds: 5 }]) {
    configure(host, { sessionFormat: value, gamePool: value, gameSelection: value });
  }
  configure(host, { sessionFormat: ['quick'], gamePool: ['coop'], gameSelection: ['random'], skipIntros: 'true' });
  await flush(host);
  assert.deepEqual(settings(state), defaults);

  configure(host, options);
  await until(() => guest.state.skipIntros, 'lobby preferences replicated');
  assert.deepEqual(settings(guest.state), options);
  host.send('gameSelection', 'vote');
  host.send('start');
  configure(host, { sessionFormat: 'party', gamePool: 'all', gameSelection: 'random' });
  await flush(host);
  assert.deepEqual(settings(state), { ...options, gameSelection: 'vote' });
  const ballot = { phase: 'gameVote', round: 0, choice: 'switches' };
  guest.send('vote', ballot);
  guest.send('vote', { ...ballot, round: 1, choice: 'platform' });
  await flush(guest);
  expire(room, 'gameVote');
  assert.equal(state.phaseEndsAt, 0);
  guest.send('vote', ballot);
  await flush(guest);
  assert.equal(state.phase, 'gameVote');
  guest.send('vote', { ...ballot, choice: 'platform' });
  await flush(guest);
  room.step();
  assert.equal(state.phase, 'countdown');
  assert.equal(state.gameId, 'platform');
  guest.send('stop');
  await flush(guest);
  assert.equal(state.phase, 'countdown');
  host.send('stop');
  await until(() => guest.state.phase === 'final', 'unscored game goes straight to review');
  assert.equal(guest.state.session.completedRounds, 0);
  assert.equal(guest.state.session.ceremonyStep, -1);
  assert.equal(guest.state.session.ceremonyStartedAt, 0);
  assert.equal(guest.state.phaseEndsAt, 0);
  assert.equal(guest.state.session.awards.length, 0);
  assert.deepEqual(guest.records, []);
  guest.send('disband');
  guest.send('returnLobby');
  await flush(guest);
  assert.equal(state.phase, 'final');
  host.send('disband');
  await until(() => host.disbanded && guest.disbanded && !guest.connection.isOpen, 'party disbanded');
});

for (const [sessionFormat, limit, gamePool, gameSelection] of [
  ['party', 10, 'competitive', 'sequential'],
  ['championship', 15, 'coop', 'random'],
  ['endless', 0, 'coop', 'sequential'],
]) {
  test(sessionFormat + ' counts scored games and pauses only between five-round blocks', async t => {
    const { room, state, host, guest } = await party(t);
    assert.equal(SESSION_FORMATS[sessionFormat].rounds, limit);
    const options = { sessionFormat, gamePool, gameSelection, skipIntros: true };
    await start(host, options);
    room.step();
    const choices = GAME_CHOICES.filter(id => isCoop(id) === (gamePool === 'coop'));
    const played = [], totals = new Map(), previous = new Map();
    const rounds = limit || 15;
    for (let n = 1; n <= rounds; n++) {
      assert.equal(state.round, n);
      assert.equal(state.sessionRound, n);
      assert.equal(state.session.completedRounds, n - 1);
      assert.equal(isLastRound(state), n === limit);
      if (gameSelection === 'sequential') assert.equal(state.gameId, choices[(n - 1) % choices.length]);
      else {
        assert.ok(choices.includes(state.gameId));
        assert.notEqual(state.gameId, played.at(-1), 'no repeat at shuffle boundary');
        if (played.length === choices.length) played.length = 0;
        assert.ok(!played.includes(state.gameId), 'each game appears once per shuffle');
        played.push(state.gameId);
      }
      expire(room, 'countdown');
      finish(room);
      for (const p of state.players.values()) {
        totals.set(p.id, (totals.get(p.id) ?? 0) + p.roundPoints);
        assert.equal(p.sessionPoints, totals.get(p.id));
      }
      room.step();
      await until(() => guest.state.phase === 'results' && guest.state.round === n, 'results for round ' + n);
      assert.equal(guest.state.session.completedRounds, n);
      assert.equal(guest.state.sessionRound, n);
      assert.equal(guest.records.length, n);
      assert.equal(guest.records.at(-1).round, n);
      expire(room, 'results');
      if (n % 5 !== 0) continue;
      const phase = n === limit ? 'final' : 'leaderboard';
      assert.equal(state.phase, phase);
      await until(() => guest.state.phase === phase, phase + ' after round ' + n);
      assert.deepEqual(settings(guest.state), options);
      assert.equal(guest.state.standings.length, 2);
      for (const row of guest.state.standings) {
        assert.equal(row.points, totals.get(row.id));
        assert.equal(row.gained, row.points - (previous.get(row.id) ?? 0));
        previous.set(row.id, row.points);
        if (gamePool === 'coop') assert.equal(row.place, 0);
        else assert.ok(row.place > 0);
      }
      if (phase === 'leaderboard') {
        if (n === 5) {
          guest.send('continue', n);
          host.send('continue', n - 1);
          await Promise.all([flush(host), flush(guest)]);
          assert.equal(state.phase, 'leaderboard');
          host.send('continue', n);
          host.send('continue', n);
          await flush(host);
          room.step();
        } else expire(room, 'leaderboard');
      }
    }
    if (!limit) {
      assert.equal(state.sessionRound, 16);
      expire(room, 'countdown');
      assert.equal(state.phase, 'playing');
      host.send('stop');
      await until(() => guest.state.phase === 'final', 'host ends endless during play');
    }
    assert.equal(guest.state.session.ceremonyStep, 0);
    assert.equal(guest.state.session.completedRounds, rounds);
    assert.equal(guest.state.sessionRound, rounds);
    assert.equal(guest.records.length, rounds);
    for (const row of guest.state.standings) assert.equal(row.points, totals.get(row.id));
  });
}

test('Quick Blast shows signed movement, excludes a late spectator and times every ceremony step once', async t => {
  const { room, state, host, guest, peers, join } = await party(t, 3);
  assert.equal(SESSION_FORMATS.quick.rounds, 5);
  await start(host, { sessionFormat: 'quick', gamePool: 'competitive', skipIntros: true });
  const players = [...state.players.keys()];
  // Three tied rounds. Two racers then share first before the third overtakes both.
  for (let n = 1; n <= 4; n++) {
    await vote(room, guest, n <= 3 ? 'platform' : 'windup');
    assert.equal(isLastRound(state), false);
    if (n === 4) {
      for (const peer of [host, guest]) peer.send('action', { round: n, action: 'wind' });
      await Promise.all([flush(host), flush(guest)]);
    }
    finish(room);
    expire(room, 'results');
  }
  await vote(room, guest, 'windup');
  assert.equal(isLastRound(state), true);
  const watcher = await join('Watcher');
  await until(() => watcher.state.phase === 'playing', 'spectator sees the final game');
  assert.equal(isLastRound(watcher.state), true);
  assert.equal([...watcher.state.players.values()].find(p => p.name === 'Watcher').participating, false);
  peers[2].send('action', { round: 5, action: 'wind' });
  await flush(peers[2]);
  finish(room);
  assert.equal(state.session.completedRounds, 5);
  expire(room, 'results');
  assert.equal(state.phase, 'final');
  await until(() => watcher.state.phase === 'final', 'spectator sees the ceremony');
  const standings = watcher.state.standings.toJSON(), awards = watcher.state.session.awards.toJSON();
  assert.equal(standings.length, 3);
  assert.deepEqual(players.map(id => {
    const { place, points, gained, movement } = standings.find(row => row.id === id);
    return [place, points, gained, movement];
  }), [[2, 6, 6, -1], [2, 6, 6, -1], [1, 7, 7, 2]]);
  assert.ok(awards.length > 0);
  assert.equal(new Set(awards.map(a => a.id)).size, awards.length);
  for (const { id, title, detail, icon, recipientIds } of awards) {
    for (const field of [id, title, detail, icon]) assert.ok(field.trim());
    assert.ok(recipientIds.length && recipientIds.every(id => players.includes(id)));
    assert.equal(new Set(recipientIds).size, recipientIds.length);
  }
  for (let step = 0; step <= awards.length + 1; step++) {
    assert.equal(state.session.ceremonyStep, step);
    await until(() => watcher.state.session.ceremonyStep === step, 'ceremony step ' + step);
    assert.ok(watcher.state.session.ceremonyStartedAt > 0);
    assert.ok(watcher.state.phaseEndsAt > watcher.state.session.ceremonyStartedAt);
    assert.equal(watcher.state.phaseEndsAt, state.phaseEndsAt);
    if (step === 1) {
      const late = await join('Late');
      await until(() => late.state.phase === 'final', 'new arrival joins mid-ceremony');
      assert.equal(late.state.session.ceremonyStep, step);
      assert.equal(late.state.phaseEndsAt, state.phaseEndsAt);
      assert.deepEqual(late.state.standings.toJSON(), standings);
      assert.deepEqual(late.state.session.awards.toJSON(), awards);
      assert.deepEqual(late.records, []);
    }
    expire(room, 'final');
  }
  await until(() => watcher.state.session.ceremonyStep === -1, 'final review');
  assert.equal(watcher.state.phase, 'final');
  assert.equal(watcher.state.session.ceremonyStartedAt, 0);
  assert.equal(watcher.state.phaseEndsAt, 0);
  assert.deepEqual(watcher.state.standings.toJSON(), standings);
  assert.deepEqual(watcher.state.session.awards.toJSON(), awards);
  assert.deepEqual(watcher.records, []);
  assert.deepEqual(guest.records.map(r => r.round), [1, 2, 3, 4, 5]);
  assert.equal(guest.records[3].tied, true);
});

test('canceling the fifth co-op game consumes neither a result nor the last slot', async t => {
  const { room, state, host, guest, join } = await party(t);
  await start(host, { sessionFormat: 'quick', gamePool: 'coop', skipIntros: true });
  host.send('vote', { phase: 'gameVote', round: 0, choice: 'platform' });
  await flush(host);
  assert.equal(state.players.get(state.hostId).vote, '');
  for (let n = 1; n <= 4; n++) {
    await vote(room, host, 'ghosts');
    finish(room);
    assert.equal(state.session.completedRounds, n, 'zero-point losses still count');
    expire(room, 'results');
  }
  await vote(room, host, 'switches');
  const replacement = await join('Reserve');
  await guest.leave();
  await until(() => state.players.size === 2, 'one participant and one spectator remain');
  finish(room);
  assert.equal(state.session.completedRounds, 4);
  assert.equal(state.session.teamWins, 0);
  expire(room, 'results');
  assert.equal(state.phase, 'gameVote');
  await vote(room, replacement, 'switches');
  assert.equal(state.round, 6);
  assert.equal(state.sessionRound, 5);
  finish(room, coverSwitches);
  expire(room, 'results');
  await until(() => replacement.state.phase === 'final' && host.state.phase === 'final', 'team finishes the retry');
  assert.equal(replacement.state.session.completedRounds, 5);
  assert.equal(replacement.state.session.teamWins, 1);
  assert.deepEqual(host.records.map(r => r.round), [1, 2, 3, 4, 6]);
  assert.deepEqual(replacement.records.map(r => [r.round, r.sessionRound, r.points, r.won, r.tied]),
    [[6, 5, 3, true, false]]);
  const rows = replacement.state.standings;
  assert.equal(rows.length, 3);
  assert.ok(rows.every(row => row.place === 0 && row.movement === 0));
  for (const row of rows) assert.equal(row.points, row.name === 'Guest 1' ? 0 : 3);
});

// Occupy the current pads. The normal hold timers and round rules settle each circuit.
function coverSwitches(state) {
  const team = [...state.players.values()];
  state.entities.forEach(({ x, y }, i) => Object.assign(team[i], { x, y }));
}

test('the host can stop before play or end a mixed session at its first leaderboard', async t => {
  const { room, state, host, guest } = await party(t);
  for (const phase of ['gameVote', 'waiting', 'intro']) {
    await start(host, { gameSelection: phase === 'gameVote' ? 'vote' : 'sequential' });
    if (phase === 'intro') room.step();
    assert.equal(state.phase, phase);
    host.send('stop');
    await until(() => guest.state.phase === 'final', 'stop during ' + phase);
    assert.equal(guest.state.session.ceremonyStep, -1);
    assert.equal(guest.state.session.completedRounds, 0);
    assert.equal(guest.state.sessionRound, 0);
    assert.deepEqual(guest.records, []);
    host.send('returnLobby');
    await until(() => guest.state.phase === 'lobby', 'party returns after ' + phase);
  }
  await start(host, { gameSelection: 'vote', skipIntros: true });
  for (let n = 1; n <= 5; n++) {
    await vote(room, guest, n === 5 ? 'switches' : 'platform');
    finish(room, n === 5 ? coverSwitches : undefined);
    expire(room, 'results');
  }
  assert.equal(state.phase, 'leaderboard');
  host.send('stop');
  host.send('continue', state.round);
  await until(() => guest.state.phase === 'final', 'stop supersedes the break');
  assert.equal(guest.state.session.ceremonyStep, 0);
  assert.equal(guest.state.session.teamWins, 1);
  assert.equal(guest.state.session.completedRounds, 5);
  assert.equal(guest.state.round, 6, 'the abandoned intro consumed one room round');
  assert.deepEqual(guest.state.standings.map(r => [r.place, r.points]), [[1, 7], [1, 7]]);
  assert.deepEqual(guest.records.map(r => r.round), [2, 3, 4, 5, 6]);
});

test('twelve tied players share first and an early stop during results freezes one score each', async t => {
  const { room, state, host, peers } = await party(t, 12);
  await start(host, { gameSelection: 'sequential', sessionFormat: 'championship' });
  room.step();
  expire(room, 'intro');
  expire(room, 'countdown');
  finish(room);
  assert.equal(state.winnerIds.length, 12);
  host.send('stop');
  host.send('stop');
  await until(() => peers.every(p => p.state.phase === 'final'), 'everyone sees the shortened session');
  const standings = state.standings.toJSON();
  assert.equal(standings.length, 12);
  assert.ok(standings.every(row => row.place === 1 && row.points === 1 && row.gained === 1));
  for (const peer of peers) {
    assert.equal(peer.state.session.completedRounds, 1);
    assert.deepEqual(peer.state.standings.toJSON(), standings);
    assert.deepEqual(peer.records.map(r => [r.round, r.won, r.tied, r.points]), [[1, true, true, 1]]);
  }
  host.send('returnLobby');
  await until(() => peers.every(p => p.state.phase === 'lobby'), 'host returns everyone to the village');
  assert.equal(state.players.size, 12);
  assert.equal(state.standings.length, 0);
  assert.equal(state.session.awards.length, 0);
  assert.equal(state.session.completedRounds, 0);
  assert.equal(state.sessionRound, 0);
  assert.ok([...state.players.values()].every(p => p.score === 1 && p.sessionPoints === 0));
  host.send('sessionFormat', 'party');
  await until(() => peers.at(-1).state.session.sessionFormat === 'party', 'settings can change after returning');
});

test('a refresh restores the current ceremony, transfers controls and leaves replay to the new host', async t => {
  const { room, state, host, guest, reconnect } = await party(t);
  const options = { sessionFormat: 'party', gamePool: 'coop', gameSelection: 'sequential', skipIntros: true };
  await start(host, options);
  room.step();
  expire(room, 'countdown');
  finish(room);
  expire(room, 'results');
  expire(room, 'countdown');
  assert.equal(state.gameId, 'switches');
  finish(room, coverSwitches);
  host.send('stop');
  await until(() => guest.state.phase === 'final', 'early team celebration');
  const [first, second] = state.players.keys();
  const { round } = state;
  const awards = guest.state.session.awards.toJSON(), standings = guest.state.standings.toJSON();
  assert.ok(awards.length > 0);
  assert.equal(guest.state.session.teamWins, 1);
  assert.equal(standings.length, 2);
  assert.ok(standings.every(row => row.place === 0 && row.points === 3));

  const next = { round, step: 0, action: 'next' };
  guest.send('ceremony', next);
  host.send('ceremony', { ...next, round: round - 1 });
  host.send('ceremony', { ...next, step: 1 });
  host.send('ceremony', { ...next, action: 'replay' });
  host.send('replay', round);
  await Promise.all([flush(host), flush(guest)]);
  assert.equal(state.phase, 'final');
  assert.equal(state.session.ceremonyStep, 0);
  host.send('ceremony', next);
  host.send('ceremony', next);
  host.send('stop');
  await flush(host);
  assert.equal(state.session.ceremonyStep, 1);
  await until(() => guest.state.session.ceremonyStep === 1, 'first award');

  const token = host.reconnectionToken;
  host.reconnection.enabled = false;
  host.connection.close(4010, 'refresh during award');
  await until(() => guest.state.hostId === second && !guest.state.players.get(first).connected, 'host transfers');
  guest.send('ceremony', { ...next, step: 1 });
  await until(() => guest.state.session.ceremonyStep === 2, 'new host advances while first seat is reserved');
  const deadline = guest.state.phaseEndsAt;
  const back = await reconnect(token);
  await until(() => back.state.players?.get(first)?.connected, 'original seat restored');
  assert.ok(back.reconnectionToken !== token);
  assert.equal(back.state.hostId, second);
  assert.equal(back.state.players.size, 2);
  assert.equal(back.state.phase, 'final');
  assert.deepEqual(back.state.session.toJSON(), guest.state.session.toJSON());
  assert.equal(back.state.phaseEndsAt, deadline);
  assert.deepEqual(settings(back.state), options);
  assert.deepEqual(back.state.session.awards.toJSON(), awards);
  assert.deepEqual(back.state.standings.toJSON(), standings);

  const skip = { round, step: 2, action: 'skip' };
  back.send('ceremony', skip);
  guest.send('ceremony', { ...skip, step: 1 });
  await Promise.all([flush(back), flush(guest)]);
  assert.equal(state.session.ceremonyStep, 2);
  guest.send('ceremony', skip);
  guest.send('ceremony', skip);
  await until(() => back.state.session.ceremonyStep === -1, 'skip reaches review');
  back.send('replay', round);
  guest.send('replay', round - 1);
  guest.send('ceremony', { ...next, step: -1 });
  await Promise.all([flush(back), flush(guest)]);
  assert.equal(state.phase, 'final');
  assert.equal(state.session.ceremonyStep, -1);
  assert.equal(state.phaseEndsAt, 0);
  assert.deepEqual(state.session.awards.toJSON(), awards);
  assert.deepEqual(state.standings.toJSON(), standings);
  assert.deepEqual(guest.records.map(r => r.round), [1, 2]);

  guest.send('replay', round);
  guest.send('replay', round);
  await flush(guest);
  room.step();
  await until(() => back.state.phase === 'countdown', 'same party replays without a new ballot');
  assert.deepEqual(settings(back.state), options);
  assert.equal(back.state.hostId, second);
  assert.equal(back.state.gameId, 'ghosts');
  assert.equal(back.state.round, round + 1);
  assert.equal(back.state.sessionRound, 1);
  assert.equal(back.state.session.completedRounds, 0);
  assert.equal(back.state.session.teamWins, 0);
  assert.equal(back.state.session.ceremonyStep, -1);
  assert.equal(back.state.session.ceremonyStartedAt, 0);
  assert.equal(back.state.standings.length, 0);
  assert.equal(back.state.session.awards.length, 0);
  for (const { id, name, color } of standings) {
    const p = back.state.players.get(id);
    assert.deepEqual([p.name, p.color, p.score, p.sessionPoints, p.roundPoints], [name, color, 3, 0, 0]);
  }
  expire(room, 'countdown');
  finish(room);
  guest.send('stop');
  await until(() => back.state.phase === 'final' && guest.state.phase === 'final', 'second session ends independently');
  assert.equal(back.state.session.completedRounds, 1);
  assert.equal(back.state.session.teamWins, 0);
  assert.equal(back.state.session.awards.length, 0, 'idle round cannot inherit earlier contributions');
  assert.equal(back.state.standings.length, 2);
  assert.ok(back.state.standings.every(row => row.points === 0 && row.gained === 0));
  assert.deepEqual(guest.records.map(r => [r.round, r.sessionRound]), [[1, 1], [2, 2], [3, 1]]);
  guest.send('ceremony', next);
  await flush(guest);
  assert.equal(state.session.ceremonyStep, 0, 'old command cannot advance a later ceremony');
  expire(room, 'final');
  assert.equal(state.session.ceremonyStep, 1, 'winner follows opening with no awards');
  expire(room, 'final');
  assert.equal(state.session.ceremonyStep, -1);
  await back.leave();
  await until(() => state.players.size === 1, 'one seat remains');
  guest.send('replay', state.round);
  await flush(guest);
  assert.equal(state.phase, 'final', 'one player cannot restart alone');
  assert.equal(state.session.completedRounds, 1);
});
