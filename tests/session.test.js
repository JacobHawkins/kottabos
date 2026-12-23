import test from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import { Client } from '@colyseus/sdk';
import { createAppServer } from '../server/app.js';
import { MAX_PLAYERS, STEP_MS, PLAYER_SPEED, TILE_WARNING } from '../shared/constants.js';
import { act as wheelAction } from '../server/minigames/jump-rope.js';
import { tileIndexAt } from '../shared/movement.js';

async function until(predicate, message, timeout = 3000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    if (predicate()) return;
    await delay(15);
  }
  assert.ok(predicate(), message);
}

function observe(room) {
  room.onMessage('welcome', () => {});
  room.onMessage('roundRecord', () => {});
  room.onMessage('notice', () => {});
  room.onMessage('pong', () => {});
  room.onError(() => {});
  room.onLeave(() => {});
  return room;
}

async function drop(room, serverRoom, id) {
  const token = room.reconnectionToken;
  room.reconnection.enabled = false;
  room.connection.close(4005, 'test interruption');
  await until(() => serverRoom.state.players.get(id)?.connected === false, 'server reserves dropped player');
  return token;
}

test('late joins and recovery restore village objects, flying rocks, elimination and cooldown', async t => {
  const server = await createAppServer({ port: 0, countdownMs: 50, introMs: 100,
    voteMs: 250, reconnectionSeconds: 3, log: false });
  await server.listen();
  const client = new Client('http://127.0.0.1:' + server.httpServer.address().port);
  const host = observe(await client.create('party', { name: 'Host' }));
  const members = [host];
  t.after(async () => {
    await Promise.allSettled(members.filter(r => r.connection.isOpen).map(r => r.leave()));
    await server.close();
  });
  const room = server.rooms.get(host.roomId), state = room.state;
  const guest = observe(await client.joinById(host.roomId, { name: 'Guest' }));
  members.push(guest);
  const [a, b] = [...state.players.values()];
  Object.assign(a, { x: 96, y: 264 });
  Object.assign(b, { x: 672, y: 264 });
  Object.assign(state.ball, { x: 410, y: 110 });
  await until(() => guest.state.gateOpen && guest.state.plates === 3, 'shared switches activate');
  const other = observe(await client.joinById(host.roomId, { name: 'Third' }));
  members.push(other);
  await until(() => other.state.gateOpen && other.state.ball?.x === 410, 'late arrival sees the open gate and ball');
  const early = observe(await client.reconnect(await drop(guest, room, b.id)));
  members.push(early);
  await until(() => early.state.gateOpen && early.state.ball?.x === 410, 'recovered guest sees village objects');

  host.send('start');
  await until(() => state.phase === 'gameVote', 'game ballot');
  host.send('vote', { phase: 'gameVote', round: state.round, choice: 'brink' });
  await until(() => state.phase === 'playing' && state.gameId === 'brink', 'Brink begins');
  // Advance the fixed-step simulation manually so the throw stays in flight
  // throughout the WebSocket handshakes, even on a loaded runner.
  room.setTimestep();
  b.x = -1;
  room.step();
  await until(() => early.state.players.get(b.id).alive === false && early.state.phase === 'playing', 'guest falls');
  const action = { round: state.round, action: 'rock', ready: early.state.players.get(b.id).rockReadyMs, x: a.x, y: a.y };
  early.send('action', action);
  await until(() => state.rocks.length === 1 && host.state.rocks.length === 1, 'everyone sees one throw');
  const late = observe(await client.joinById(host.roomId, { name: 'Observer' }));
  members.push(late);
  await until(() => late.state.rocks?.length === 1, 'spectator sees flight');
  late.send('action', action);
  const back = observe(await client.reconnect(await drop(early, room, b.id)));
  members.push(back);
  await until(() => back.state.rocks?.length === 1 && back.state.players.get(b.id)?.connected, 'thrower recovers');
  assert.equal(back.state.players.get(b.id).alive, false);
  assert.ok(back.state.players.get(b.id).rockReadyMs > back.state.rocks[0].due);
  assert.deepEqual(back.state.rocks.toJSON(), host.state.rocks.toJSON());
  let acknowledged = false;
  back.onMessage('pong', () => { acknowledged = true; });
  back.send('action', action);
  back.send('ping', { sentAt: 1 });
  await until(() => acknowledged, 'the server processed the retry');
  assert.equal(state.rocks.length, 1, 'reconnecting cannot reset cooldown and spectators cannot throw');
  for (let tick = 0; tick < 36; tick++) room.step();
  await until(() => back.state.rocks.length === 0 && back.state.players.get(a.id).hitAtMs > 0,
    'impact and projectile expiry are synchronized');
});

test('reserved colors and majority skips survive a wait for the second player', async t => {
  const server = await createAppServer({ port: 0, countdownMs: 125, voteMs: 200, log: false });
  await server.listen();
  const client = new Client(`http://127.0.0.1:${server.httpServer.address().port}`);
  const members = [];
  t.after(async () => {
    await Promise.allSettled(members.filter(m => m.connection.isOpen).map(m => m.leave()));
    await server.close();
  });
  const host = observe(await client.create('party', { name: 'Host' }));
  members.push(host);
  const guest = observe(await client.joinById(host.roomId, { name: 'Guest' }));
  members.push(guest);
  const state = server.rooms.get(host.roomId).state;
  const [h, g] = [...state.players.values()];
  host.send('color', '#fb7185');
  guest.send('color', '#fb7185');
  await until(() => [h, g].some(p => p.color === '#fb7185'), 'one color claim accepted');
  await delay(50);
  assert.notEqual(h.color, g.color);
  host.send('start');
  await until(() => state.phase === 'gameVote', 'game ballot opens');
  host.send('vote', { phase: 'gameVote', round: 0, choice: 'rope' });
  await guest.leave();
  await until(() => state.phase === 'waiting', 'waits for two players');
  const arrival = observe(await client.joinById(host.roomId, { name: 'Arrival' }));
  members.push(arrival);
  await until(() => state.phase === 'intro', 'instruction screen opens');
  assert.equal(state.gameId, 'rope');
  arrival.send('stop');
  const skip = { phase: 'intro', round: state.round, choice: 'skip' };
  host.send('vote', skip);
  host.send('vote', skip);
  await delay(110);
  assert.equal(state.phase, 'intro', 'one of two votes cannot skip');
  arrival.send('vote', skip);
  await until(() => state.phase === 'playing', 'strict majority starts countdown');
  host.send('stop');
  await until(() => host.state.phase === 'final', 'host ends the session');
  host.send('returnLobby');
  await until(() => state.phase === 'lobby', 'host can stop during active play');
  assert.ok([...state.players.values()].every(p => p.score === 0));
});

test('round standings keep departures, simultaneous eliminations and their places through recovery', async t => {
  // This test disbands with a reserved seat. Keep its outstanding reservation
  // timer short, as the full two-minute expiry is covered in test:expiry.
  const server = await createAppServer({ port: 0, countdownMs: 50, introMs: 100, voteMs: 250, reconnectionSeconds: 5, log: false });
  await server.listen();
  const client = new Client(`http://127.0.0.1:${server.httpServer.address().port}`);
  const host = observe(await client.create('party', { name: 'Winner' }));
  const members = [host];
  t.after(async () => {
    await Promise.allSettled(members.filter(r => r.connection.isOpen).map(r => r.leave()));
    await server.close();
  });
  for (const name of ['Second', 'Also second', 'Fourth', 'Departed']) {
    members.push(observe(await client.joinById(host.roomId, { name })));
  }
  const room = server.rooms.get(host.roomId), state = room.state;
  host.send('start');
  await until(() => state.phase === 'gameVote', 'first game ballot');
  host.send('vote', { phase: 'gameVote', round: 0, choice: 'rope' });
  await until(() => state.phase === 'playing', 'wheel begins');
  await members.at(-1).leave();
  await until(() => state.players.size === 4, 'forfeit is recorded');
  const late = observe(await client.joinById(host.roomId, { name: 'Spectator' }));
  members.push(late);
  const players = [...state.players.values()];
  for (let point = 1; point <= 4; point++) {
    while (state.roundElapsedMs < state.ropeHitMs - 200) room.step();
    // Only the winner clears all four points. The two runners-up clear the first.
    for (const p of players.slice(0, point === 1 ? 3 : 1)) {
      wheelAction(state, p,
        { round: state.round, swing: state.ropeSwing, action: 'jump' });
    }
    while (state.phase === 'playing' && state.ropeSwing === point) room.step();
  }
  await until(() => host.state.standings.length === 5, 'everyone sees a frozen table');
  const expected = [['Winner', 1, 4], ['Second', 2, 2], ['Also second', 2, 2], ['Fourth', 4, 1], ['Departed', 5, 0]];
  assert.deepEqual(host.state.standings.map(r => [r.name, r.place, r.points]), expected);
  assert.equal(host.state.standings.at(-1).outcome, 'Left round');
  const token = await drop(late, room, players.at(-1).id);
  const recovered = observe(await client.reconnect(token));
  members.push(recovered);
  await until(() => recovered.state.standings?.length === 5, 'results restore for a spectator');
  assert.deepEqual(recovered.state.standings.map(r => [r.name, r.place, r.points]), expected);
  // The winner can leave before the host ends the game and still lead the session.
  await host.leave();
  const newHost = members[1];
  await until(() => newHost.state.hostId === players[1].id, 'remaining player receives host controls');
  newHost.send('stop');
  await until(() => recovered.state.phase === 'final', 'final leaderboard shared');
  const leaderboard = recovered.state.standings.map(r => [r.name, r.place, r.points]);
  assert.deepEqual(leaderboard, expected);
  recovered.send('returnLobby'); recovered.send('disband'); recovered.send('skipIntros', true);
  const reserved = await drop(recovered, room, players.at(-1).id);
  assert.equal(state.skipIntros, false);
  assert.equal(state.phase, 'final');
  assert.deepEqual(state.standings.map(r => [r.name, r.place, r.points]), leaderboard);
  const online = members.filter(r => r.connection.isOpen);
  const notified = new Set();
  for (const player of online) player.onMessage('disbanded', () => notified.add(player));
  newHost.send('disband');
  await until(() => notified.size === online.length, 'all connected players receive the explicit disband notification');
  await until(() => !server.rooms.has(host.roomId), 'disband removes the room and reserved seats');
  await assert.rejects(client.reconnect(reserved));
});

// Serial because the Colyseus matchmaker is process-global; the protocol clients
// below are independent real WebSocket sessions, not room method mocks.
test('party lifecycle and recovery over real HTTP/WebSocket connections', { timeout: 45_000 }, async (t) => {
  let server = await createAppServer({ port: 0, reconnectionSeconds: 3, countdownMs: 100, introMs: 200, voteMs: 150, log: false });
  await server.listen();
  let endpoint = `http://127.0.0.1:${server.httpServer.address().port}`;
  let client = new Client(endpoint);
  const clients = new Set();
  const track = (room) => { clients.add(room); return observe(room); };
  t.after(async () => {
    await Promise.allSettled(Array.from(clients, (room) => room.connection?.isOpen ? room.leave() : Promise.resolve()));
    await server.close();
  });

  let first;
  let second;
  let authoritative;
  let firstId;
  let secondId;

  await t.test('foundation: private code, distinct identities, nickname validation, permission checks', async () => {
    await assert.rejects(client.create('party', { name: '   ' }), /nickname/);
    first = track(await client.create('party', { name: 'Amber' }));
    second = track(await client.joinById(first.roomId, { name: 'Basil' }));
    authoritative = server.rooms.get(first.roomId);
    await until(() => first.state.players?.size === 2 && second.state.players?.size === 2, 'both clients see two players');
    [firstId, secondId] = Array.from(authoritative.state.players.keys());
    assert.match(first.roomId, /^[A-Z]{6}$/);
    assert.notEqual(firstId, secondId);
    assert.notEqual(firstId, first.sessionId);
    assert.equal(first.state.hostId, firstId);
    assert.notEqual(first.state.players.get(firstId).color, first.state.players.get(secondId).color);
    second.send('start');
    await delay(100);
    assert.equal(authoritative.state.phase, 'lobby');
    const status = await (await fetch(`${endpoint}/api/parties/${first.roomId}`)).json();
    assert.deepEqual([status.exists, status.players, status.connected], [true, 2, 2]);
    assert.equal(status.instanceId, server.instanceId);
    assert.ok(!JSON.stringify(status).includes('Token'));
  });

  await t.test('concurrent party creation respects the shared four-room pilot limit', async () => {
    const attempts = await Promise.allSettled(Array.from({ length: 6 }, (_, index) =>
      client.create('party', { name: `Pilot ${index}` }).then(track)));
    const created = attempts.filter((attempt) => attempt.status === 'fulfilled').map((attempt) => attempt.value);
    const rejected = attempts.filter((attempt) => attempt.status === 'rejected');
    try {
      assert.equal(created.length, 3, 'one existing party leaves exactly three free rooms');
      assert.equal(server.rooms.size, 4);
      assert.equal(rejected.length, 3);
      assert.ok(rejected.every(({ reason }) => reason.code === 503 && /server is full/i.test(reason.message)));
      const status = await (await fetch(`${endpoint}/api/parties/${first.roomId}`)).json();
      assert.equal(status.exists, true, 'existing parties stay available at capacity');
    } finally {
      await Promise.all(created.map((room) => room.leave()));
    }
    await until(() => server.rooms.size === 1, 'leaving frees pilot room capacity');
  });

  await t.test('only the host can release a connected or reserved seat, including its credential', async () => {
    for (const reserved of [false, true]) {
      const guest = track(await client.joinById(first.roomId, { name: 'Kick test' }));
      const id = [...authoritative.state.players.keys()].at(-1);
      second.send('kick', id);
      first.send('kick', firstId);
      await delay(80);
      assert.equal(authoritative.state.players.size, 3);
      const token = reserved ? await drop(guest, authoritative, id) : guest.reconnectionToken;
      first.send('kick', id);
      await until(() => !authoritative.state.players.has(id), 'target leaves immediately');
      await assert.rejects(new Client(endpoint).reconnect(token));
      assert.equal(authoritative.state.hostId, firstId);
    }
  });

  await t.test('later joins keep the creator host; guests cannot start', async () => {
    const third = track(await client.joinById(first.roomId, { name: 'Cedar' }));
    await until(() => third.state.players?.size === 3 && first.state.players?.size === 3, 'third player arrives');
    assert.equal(authoritative.state.hostId, firstId);
    const fourth = track(await client.joinById(first.roomId, { name: 'Dahlia' }));
    await until(() => [first, second, third, fourth].every((room) => room.state.players?.size === 4), 'four clients see the roster');
    for (const room of [first, second, third, fourth]) {
      assert.equal(room.state.hostId, firstId, 'every client agrees the creator keeps host controls');
      assert.equal(room.state.players.get(firstId).ready, undefined, 'readiness is absent from synchronized players');
    }
    fourth.send('start');
    third.send('start');
    second.send('start');
    await delay(100);
    assert.equal(authoritative.state.phase, 'lobby', 'guests have no start permission');
    await fourth.leave();
    await third.leave();
    await until(() => authoritative.state.players.size === 2, 'temporary players release their seats');
    assert.equal(authoritative.state.hostId, firstId, 'guest departures do not change host');
  });

  await t.test('lobby reload/reopen restores identity repeatedly and rejects concurrent takeover', async () => {
    for (let retry = 0; retry < 3; retry += 1) {
      const token = await drop(first, authoritative, firstId);
      assert.equal(authoritative.state.hostId, secondId);
      if (retry === 0) {
        second.send('start');
        await delay(100);
        assert.equal(authoritative.state.phase, 'lobby', 'reserved seats do not satisfy the two connected player minimum');
      }
      first = track(await new Client(endpoint).reconnect(token));
      await until(() => first.state.players?.get(firstId)?.connected, 'reload receives authoritative identity');
      assert.equal(authoritative.state.players.size, 2);
      assert.equal(authoritative.state.hostId, secondId, 'returning creator does not take host back');
      assert.equal(first.state.hostId, secondId, 'recovered client sees transferred host');
      assert.notEqual(first.reconnectionToken, token);
    }
    const lateGuest = track(await client.joinById(first.roomId, { name: 'Juniper' }));
    await until(() => lateGuest.state.players?.size === 3, 'new guest arrives after host transfer');
    assert.equal(lateGuest.state.hostId, secondId, 'joining after recovery preserves the replacement host');
    await lateGuest.leave();
    await until(() => authoritative.state.players.size === 2, 'late guest releases seat');
    await assert.rejects(new Client(endpoint).reconnect(first.reconnectionToken));
    assert.equal(authoritative.state.players.size, 2);
    assert.equal(authoritative.state.players.get(firstId).connected, true);
  });

  await t.test('fixed-step inputs cannot move twice for duplicate sequence or unbounded commands', async () => {
    second.send('start');
    await until(() => authoritative.state.phase === 'gameVote', 'game selection opens');
    second.send('vote', { phase: 'gameVote', round: authoritative.state.round, choice: 'platform' });
    await until(() => authoritative.state.phase !== 'gameVote', 'game selection completes');
    assert.equal(authoritative.state.phase, 'intro', 'one platform vote opens the instructions');
    await until(() => authoritative.state.phase === 'playing' && authoritative.state.sessionRound === 1, 'the selected platform round starts', 10000);
    assert.equal(authoritative.state.gameId, 'platform');
    assert.equal(authoritative.state.phaseEndsAt, 0, 'playing has no global round deadline');
    const player = authoritative.state.players.get(firstId);
    const original = { x: player.x, y: player.y };
    first.send('input', { seq: 1, x: 1, y: 0 });
    first.send('input', { seq: 1, x: 1, y: 0 });
    first.send('input', { seq: 2, x: 5000, y: 0 });
    first.send('input', { seq: 3, x: null, y: 0 });
    await until(() => player.lastInputSeq === 1, 'one input acknowledged');
    await delay(80);
    assert.ok(Math.abs(player.x - original.x - PLAYER_SPEED * STEP_MS / 1000) < 0.001);
    assert.equal(player.y, original.y);
    assert.equal(player.lastInputSeq, 1);
  });

  await t.test('round reload, dropped hazards, eliminated recovery, shared results and replay', async () => {
    let token = await drop(first, authoritative, firstId);
    first = track(await new Client(endpoint).reconnect(token));
    await until(() => first.state.phase === 'playing' && first.state.players?.get(firstId)?.connected, 'round reload receives playing state');
    assert.equal(first.state.players.get(firstId).alive, true);
    assert.deepEqual([first.state.columns, first.state.rows, first.state.cellSize], [16, 10, 64]);
    assert.equal(first.state.tiles.length, 160);
    assert.equal(first.state.tileGoneAtMs.length, 160);
    // The survivor walks off its spawn, while the dropped player stays on its
    // naturally armed tile. No private hazard state is injected.
    const survivor = authoritative.state.players.get(secondId);
    const survivorSpawn = tileIndexAt(survivor);
    for (let seq = 1; seq <= 8; seq += 1) {
      second.send('input', { seq, x: -1, y: 0 });
      await delay(STEP_MS);
    }
    await until(() => tileIndexAt(survivor) !== survivorSpawn, 'survivor moves onto another tile');
    token = await drop(first, authoritative, firstId);
    const player = authoritative.state.players.get(firstId);
    const index = tileIndexAt(player);
    assert.equal(authoritative.state.tiles[index], TILE_WARNING);
    await until(() => authoritative.state.phase === 'results', 'hazard produces results');
    first = track(await new Client(endpoint).reconnect(token));
    await until(() => first.state.phase === 'results' && second.state.phase === 'results', 'both clients agree results');
    assert.equal(first.state.players.get(firstId).alive, false);
    assert.equal(first.state.players.get(firstId).score, 1);
    assert.equal(second.state.players.get(secondId).score, 2);
    assert.deepEqual(Array.from(first.state.winnerIds), Array.from(second.state.winnerIds));
    const score = authoritative.state.players.get(secondId).score;
    await delay(100);
    assert.equal(authoritative.state.players.get(secondId).score, score, 'results award only once');
    second.send('stop');
    await until(() => second.state.phase === 'final', 'host ends the session');
    second.send('returnLobby');
    await until(() => first.state.phase === 'lobby', 'replay returns same party to lobby');
    assert.equal(first.state.players.get(secondId).score, score);
    assert.equal(first.state.mapName, 'Village');
    assert.equal(first.state.tiles.length, 0, 'replay clears round terrain');
    assert.equal(first.state.tileGoneAtMs.length, 0, 'replay clears activated tile timers');
    assert.deepEqual(first.state.ball.toJSON(), { x: 384, y: 240, vx: 0, vy: 0 });
  });

  await t.test('running SDK automatically reconnects without duplicate listener events', async () => {
    let dropCount = 0;
    let reconnectCount = 0;
    first.reconnection.enabled = true;
    first.reconnection.minUptime = 0;
    first.onDrop(() => { dropCount += 1; });
    first.onReconnect(() => { reconnectCount += 1; });
    first.connection.close(4010, 'test automatic recovery');
    await until(() => reconnectCount === 1 && authoritative.state.players.get(firstId).connected, 'automatic retry returns');
    assert.equal(dropCount, 1);
    assert.equal(authoritative.state.players.size, 2);
  });

  await t.test('twelve seats include reservations; expiry releases seat and invalidates credential', async () => {
    const guests = [];
    for (let index = 2; index < MAX_PLAYERS; index++) {
      guests.push(track(await client.joinById(first.roomId, { name: `Seat ${index + 1}` })));
    }
    await until(() => authoritative.state.players.size === MAX_PLAYERS, 'all twelve seats occupied');
    const droppedId = Array.from(authoritative.state.players.values()).find((player) => player.name === `Seat ${MAX_PLAYERS}`).id;
    const token = await drop(guests.pop(), authoritative, droppedId);
    await assert.rejects(client.joinById(first.roomId, { name: 'Elm' }));
    await until(() => !authoritative.state.players.has(droppedId), 'reservation expires', 4000);
    await assert.rejects(new Client(endpoint).reconnect(token));
    const replacement = track(await client.joinById(first.roomId, { name: 'Elm' }));
    await until(() => authoritative.state.players.size === MAX_PLAYERS, 'released seat can be joined');
    await Promise.all([...guests, replacement].map((room) => room.leave()));
    await until(() => authoritative.state.players.size === 2, 'temporary players leave');
  });

  await t.test('authenticated HTTP leave releases a dropped reservation, rejecting guessed credentials', async () => {
    const room = track(await client.joinById(first.roomId, { name: 'Hazel' }));
    await until(() => authoritative.state.players.size === 3, 'temporary third player joins');
    const id = Array.from(authoritative.state.players.values()).find((player) => player.name === 'Hazel').id;
    const token = await drop(room, authoritative, id);
    const release = async (reconnectionToken) => (await fetch(`${endpoint}/api/leave`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ roomId: first.roomId, reconnectionToken }),
    })).json();
    assert.equal((await release(`${first.roomId}:guessed`)).released, false);
    assert.equal(authoritative.state.players.size, 3);
    assert.equal((await release(token)).released, true);
    await until(() => !authoritative.state.players.has(id), 'HTTP leave promptly releases seat');
    assert.equal((await release(token)).released, false);
    await assert.rejects(client.reconnect(token));
  });

  await t.test('host explicit leave transfers control, releases seat, prevents token reuse; empty party ends', async () => {
    const token = second.reconnectionToken;
    await second.leave();
    await until(() => authoritative.state.players.size === 1, 'explicit leave releases seat');
    assert.equal(authoritative.state.hostId, firstId);
    await assert.rejects(new Client(endpoint).reconnect(token));
    const code = first.roomId;
    await first.leave();
    await until(() => !server.rooms.has(code), 'empty room disposed');
    const status = await (await fetch(`${endpoint}/api/parties/${code}`)).json();
    assert.equal(status.exists, false);
  });

  await t.test('server restart creates a new instance and old recovery credentials are unavailable', async () => {
    const room = track(await client.create('party', { name: 'Fern' }));
    const oldInstanceId = server.instanceId;
    const token = room.reconnectionToken;
    const code = room.roomId;
    await server.close();
    server = await createAppServer({ port: 0, log: false });
    await server.listen();
    endpoint = `http://127.0.0.1:${server.httpServer.address().port}`;
    client = new Client(endpoint);
    assert.notEqual(server.instanceId, oldInstanceId);
    await assert.rejects(client.reconnect(token));
    const status = await (await fetch(`${endpoint}/api/parties/${code}`)).json();
    assert.equal(status.exists, false);
    assert.equal(status.instanceId, server.instanceId);
    const replacement = track(await client.create('party', { name: 'Fern' }));
    await replacement.leave();
  });
});
