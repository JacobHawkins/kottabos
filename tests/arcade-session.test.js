import test from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import { Client } from '@colyseus/sdk';
import { createAppServer } from '../server/app.js';
import { GAME_CHOICES } from '../shared/party.js';

async function until(check, timeout = 4000) {
  const end = Date.now() + timeout;
  while (!check() && Date.now() < end) await delay(15);
  assert.ok(check());
}
function observe(room) {
  for (const type of ['welcome', 'notice', 'pong']) room.onMessage(type, () => {});
  room.records = [];
  room.onMessage('roundRecord', record => room.records.push(record));
  return room;
}

test('Last Ferry sends tickets only to their owner and restores the latest pick before the bell', async t => {
  const server = await createAppServer({ port: 0, voteMs: 300, introMs: 50, countdownMs: 50, log: false });
  await server.listen();
  const client = new Client('http://127.0.0.1:' + server.httpServer.address().port);
  const host = observe(await client.create('party', { name: 'Host' }));
  let guest = observe(await client.joinById(host.roomId, { name: 'Guest' }));
  t.after(async () => {
    await Promise.allSettled([guest, host].filter(r => r.connection.isOpen).map(r => r.leave()));
    await server.close();
  });
  const room = server.rooms.get(host.roomId), state = room.state;
  const fromHost = [], fromGuest = [];
  host.onMessage('ferryChoice', data => fromHost.push(data));
  guest.onMessage('ferryChoice', data => fromGuest.push(data));
  host.send('start');
  await until(() => state.phase === 'gameVote');
  guest.send('vote', { phase: 'gameVote', round: state.round, choice: 'ferry' });
  await until(() => guest.state.phase === 'playing');
  const ticket = { round: state.round, bell: state.ferryBell };
  const id = [...state.players.values()].find(p => p.name === 'Guest').id;
  for (const boat of [1, 0]) guest.send('action', { ...ticket, action: 'board', boat });
  await until(() => fromGuest.length === 2);
  assert.deepEqual(fromGuest.at(-1), { ...ticket, boat: 0 });
  const token = guest.reconnectionToken;
  guest.reconnection.enabled = false;
  guest.connection.close(4010, 'recovery test');
  await until(() => !state.players.get(id).connected);
  guest = observe(await client.reconnect(token));
  guest.onMessage('ferryChoice', data => fromGuest.push(data));
  guest.send('identify');
  await until(() => fromGuest.length > 2 && host.state.players.get(id)?.connected && guest.state.players?.get(id)?.connected);
  assert.deepEqual(fromGuest.at(-1), { ...ticket, boat: 0 });
  assert.deepEqual(fromHost, []);
  assert.equal(host.state.players.get(id).ferryBoat, -1);
  assert.equal(guest.state.players.get(id).ferryBoat, -1);
  for (let i = 0; state.gameStage === 'boarding' && i < 150; i++) room.step();
  await until(() => host.state.gameStage === 'reveal');
  assert.equal(host.state.players.get(id).ferryBoat, 0);
  assert.equal(guest.state.players.get(id).connected, true);
  assert.deepEqual(fromHost, []);
});

test('voting pauses after rounds five and ten, with personal records and an early restart only for the host', async t => {
  const server = await createAppServer({ port: 0, countdownMs: 100, voteMs: 240, introMs: 140, resultsMs: 240, log: false });
  await server.listen();
  const client = new Client(`http://127.0.0.1:${server.httpServer.address().port}`);
  const members = [];
  t.after(async () => { await Promise.allSettled(members.filter(r => r.connection.isOpen).map(r => r.leave())); await server.close(); });
  const host = observe(await client.create('party', { name: 'Host' })); members.push(host);
  let guest = observe(await client.joinById(host.roomId, { name: 'Guest' })); members.push(guest);
  const room = server.rooms.get(host.roomId), state = room.state;
  const guestId = [...state.players.values()].find(p => p.name === 'Guest').id;
  const selection = ['windup', 'runner'];
  host.send('start');
  const totals = new Map([...state.players.keys()].map(id => [id, 0]));
  const previous = new Map();
  for (let n = 1; n <= 11; n++) {
    await until(() => state.phase === 'gameVote');
    guest.send('vote', { phase: 'gameVote', round: state.round, choice: selection[(n - 1) % 2] });
    await until(() => state.phase === 'playing' && state.sessionRound === n);
    assert.equal(state.gameId, selection[(n - 1) % selection.length]);
    await until(() => guest.state.round === n && guest.state.phase === 'playing');
    assert.equal(guest.state.columns, state.columns);
    assert.equal(guest.state.players.get(guestId).hits, 0);
    if (n === 1) {
      host.send('action', { round: n, action: 'wind' });
      await until(() => [...state.players.values()].some(p => p.charge === 1));
      const token = guest.reconnectionToken;
      guest.reconnection.enabled = false; guest.connection.close(4010, 'recovery test');
      await until(() => !state.players.get(guestId).connected);
      guest = observe(await client.reconnect(token)); members.push(guest);
      await until(() => guest.state.players?.get(guestId)?.connected);
      assert.notEqual(guest.reconnectionToken, token);
      assert.equal(state.players.size, 2);
      assert.equal(guest.state.gameStage, 'winding');
    }
    // Advance the real fixed-step simulation without waiting 60–75 wall seconds.
    // Outcomes, hazards, phase transitions and awards still use production code.
    for (let ticks = 0; ticks < 2500 && state.phase === 'playing'; ticks++) room.step();
    assert.equal(state.phase, 'results');
    assert.equal(state.standings.length, 2);
    for (const p of state.players.values()) {
      totals.set(p.id, totals.get(p.id) + p.roundPoints);
      assert.equal(p.score, totals.get(p.id)); assert.equal(p.sessionPoints, p.score);
    }
    await until(() => host.records.length === n && guest.records.length === n);
    assert.equal(host.records.at(-1).playerId, state.hostId);
    assert.equal(guest.records.at(-1).playerId, guestId);
    assert.equal(guest.records.at(-1).round, n);
    assert.equal(host.records.at(-1).points, state.players.get(state.hostId).roundPoints);
    if (n === 5 || n === 10) {
      await until(() => host.state.phase === 'leaderboard' && guest.state.phase === 'leaderboard');
      assert.ok(state.phaseEndsAt - Date.now() > 118_000 && state.phaseEndsAt - Date.now() <= 120_000);
      assert.deepEqual(host.state.standings.toJSON(), guest.state.standings.toJSON());
      for (const row of guest.state.standings) {
        assert.equal(row.points, totals.get(row.id));
        assert.equal(row.gained, row.points - (previous.get(row.id) ?? 0));
        previous.set(row.id, row.points);
      }
      guest.send('continue', n);
      host.send('continue', n - 1);
      guest.send('vote', { phase: 'leaderboard', round: n, choice: 'platform' });
      await delay(100);
      assert.equal(state.phase, 'leaderboard');
      host.send('continue', n);
      host.send('continue', n);
    }
  }
  await until(() => host.state.phase === 'results' && guest.state.phase === 'results');
  assert.deepEqual(host.state.toJSON(), guest.state.toJSON());
  const before = [...state.players.values()].map(p => p.score);
  room.step(); room.step(); assert.deepEqual([...state.players.values()].map(p => p.score), before);
  host.send('stop');
  await until(() => host.state.phase === 'final');
  host.send('returnLobby');
  await until(() => guest.state.phase === 'lobby');
  assert.deepEqual([...state.players.values()].map(p => p.score), before);
  assert.equal(state.cellSize, 48); assert.equal(state.players.size, 2);
});

test('a late vote cannot change a timed winner and the first valid pick breaks an empty intermission', async t => {
  const server = await createAppServer({ port: 0, countdownMs: 50, voteMs: 500, introMs: 150, resultsMs: 100, log: false });
  await server.listen();
  const client = new Client('http://127.0.0.1:' + server.httpServer.address().port);
  const host = observe(await client.create('party', { name: 'Host' }));
  const guest = observe(await client.joinById(host.roomId, { name: 'Guest' }));
  t.after(async () => {
    await Promise.allSettled([host, guest].filter(r => r.connection.isOpen).map(r => r.leave()));
    await server.close();
  });
  const room = server.rooms.get(host.roomId), state = room.state;
  const ballot = choice => ({ phase: 'gameVote', round: state.round, choice });
  host.send('start');
  await until(() => state.phase === 'gameVote');
  host.send('vote', ballot('platform'));
  await until(() => state.players.get(state.hostId).vote === 'platform');
  // Deliver a change at the deadline, before the next fixed simulation step.
  state.phaseEndsAt = Date.now();
  room.vote(room.clients.find(c => c.userData.playerId === state.hostId), ballot('rope'));
  await until(() => state.phase === 'playing');
  assert.equal(state.gameId, 'platform');
  for (let i = 0; i < 80 && state.phase === 'playing'; i++) room.step();
  await until(() => guest.state.phase === 'gameVote' && guest.state.phaseEndsAt === 0);
  assert.equal(guest.state.sessionRound, 1);
  assert.equal(guest.state.players.get(state.hostId).sessionPoints, 1);
  for (let i = 0; i < 90; i++) room.step();
  assert.equal(state.phase, 'gameVote');
  guest.send('vote', { ...ballot('brink'), round: 0 });
  guest.send('vote', ballot('invalid'));
  guest.send('vote', ballot('dive'));
  guest.send('vote', ballot('echo'));
  await until(() => host.state.sessionRound === 2 && guest.state.sessionRound === 2);
  assert.equal(host.state.gameId, 'dive');
  assert.equal(guest.state.gameId, 'dive');
  assert.equal(host.state.players.get(state.hostId).sessionPoints, 1);
});

test('only the lobby host sets game selection; sequential wraps, replays restart, and random skips the game ballot', async t => {
  const server = await createAppServer({ port: 0, countdownMs: 50, voteMs: 100, introMs: 100, resultsMs: 100, leaderboardMs: 180, log: false });
  await server.listen();
  const client = new Client('http://127.0.0.1:' + server.httpServer.address().port);
  const host = observe(await client.create('party', { name: 'Host' }));
  const guest = observe(await client.joinById(host.roomId, { name: 'Guest' }));
  t.after(async () => {
    await Promise.allSettled([host, guest].filter(r => r.connection.isOpen).map(r => r.leave()));
    await server.close();
  });
  const room = server.rooms.get(host.roomId), state = room.state;
  guest.send('gameSelection', 'random');
  host.send('gameSelection', 'unknown');
  await delay(100);
  assert.equal(state.gameSelection, 'vote');
  host.send('gameSelection', 'sequential');
  await until(() => guest.state.gameSelection === 'sequential');
  host.send('start');
  await until(() => !['lobby', 'waiting'].includes(state.phase));
  assert.equal(state.phase, 'intro', 'sequential selection goes straight to instructions');
  host.send('gameSelection', 'random');
  const order = [...GAME_CHOICES, GAME_CHOICES[0]];
  for (const [index, gameId] of order.entries()) {
    await until(() => state.phase === 'playing' && state.sessionRound === index + 1);
    assert.equal(state.gameSelection, 'sequential');
    assert.equal(state.gameId, gameId);
    if (gameId === 'platform') {
      assert.deepEqual([state.columns, state.rows, state.cellSize, state.tiles.length], [16, 10, 64, 160]);
    }
    for (let tick = 0; state.phase === 'playing' && tick < 2700; tick++) room.step();
    assert.equal(state.phase, 'results');
    if ((index + 1) % 5 === 0) {
      await until(() => guest.state.phase === 'leaderboard');
      assert.equal(guest.state.sessionRound, index + 1);
      assert.equal(guest.state.standings.length, 2);
    }
  }
  host.send('stop');
  await until(() => state.phase === 'final');
  host.send('returnLobby');
  await until(() => state.phase === 'lobby');
  host.send('start');
  await until(() => state.phase === 'intro');
  assert.equal(state.sessionRound, 1);
  assert.equal(state.gameId, 'platform');
  await host.leave();
  await until(() => guest.state.hostId === [...state.players.keys()][0] && state.players.size === 1);
  guest.send('stop');
  await until(() => state.phase === 'final');
  guest.send('returnLobby');
  await until(() => state.phase === 'lobby');
  assert.equal(state.gameSelection, 'sequential');
  const peer = observe(await client.joinById(guest.roomId, { name: 'Next guest' }));
  try {
    guest.send('gameSelection', 'random');
    await until(() => peer.state.gameSelection === 'random');
    guest.send('start');
    await until(() => !['lobby', 'waiting'].includes(state.phase));
    assert.equal(state.phase, 'intro', 'random selection goes straight to instructions');
    for (let n = 1; n <= 6; n++) {
      await until(() => state.phase === 'playing' && state.sessionRound === n);
      assert.ok(order.includes(state.gameId));
      for (let tick = 0; state.phase === 'playing' && tick < 2700; tick++) room.step();
      assert.equal(state.phase, 'results');
      if (n === 5) await until(() => peer.state.phase === 'leaderboard');
    }
  } finally { await peer.leave(); }
});
