import test from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import { Client } from '@colyseus/sdk';
import { createAppServer } from '../server/app.js';
import { STEP_MS } from '../shared/constants.js';
import { CRYSTAL, DOUGH, STATIONS } from '../shared/coop.js';

async function until(check, message) {
  const end = Date.now() + 4000;
  while (!check() && Date.now() < end) await delay(15);
  assert.ok(check(), message);
}

test('the same party can recover and share scores across Switch Sprint, Bun Brigade and Meteor Guard', async t => {
  const server = await createAppServer({ port: 0, voteMs: 100, introMs: 50, countdownMs: 50, resultsMs: 200, log: false });
  await server.listen();
  const client = new Client('http://127.0.0.1:' + server.httpServer.address().port);
  const members = [];
  function observe(peer) {
    members.push(peer);
    for (const type of ['welcome', 'notice', 'pong']) peer.onMessage(type, () => {});
    peer.records = [];
    peer.onMessage('roundRecord', record => peer.records.push(record));
    return peer;
  }
  t.after(async () => {
    await Promise.allSettled(members.filter(p => p.connection.isOpen).map(p => p.leave()));
    await server.close();
  });
  const host = observe(await client.create('party', { name: 'Host' }));
  let guest = observe(await client.joinById(host.roomId, { name: 'Guest' }));
  const room = server.rooms.get(host.roomId), state = room.state;
  const [a, b] = [...state.players.values()];
  const place = (player, { x, y }) => Object.assign(player, { x, y });
  function advanceUntil(check) {
    for (let i = 0; i < 1200 && !check() && state.phase === 'playing'; i++) room.step();
    assert.ok(check(), state.gameId + ' reaches the expected step');
  }
  function circuit() {
    const before = state.team.done;
    place(a, state.entities[0]);
    place(b, state.entities[1]);
    advanceUntil(() => state.team.done === before + 1);
  }
  const [pantry, oven, rack, counter] = STATIONS;

  host.send('start');
  let score = 0;
  for (const choice of ['switches', 'bakery', 'meteors']) {
    await until(() => state.phase === 'gameVote', 'ballot opens');
    host.send('vote', { phase: 'gameVote', round: state.round, choice });
    await until(() => guest.state.phase === 'playing' && guest.state.gameId === choice, choice + ' starts');
    // Advance the actual simulation in fixed steps across the WebSocket handshakes.
    room.setTimestep();
    const round = state.round;
    if (choice === 'switches') {
      circuit();
    } else if (choice === 'bakery') {
      place(a, pantry); place(b, pantry); room.step();
      place(a, oven); room.step();
      assert.equal(b.haul, DOUGH);
    } else {
      // The first meteor might already have hit a shield at spawn.
      place(a, CRYSTAL); place(b, CRYSTAL);
      advanceUntil(() => state.team.done === 1 && state.gameStage === 'incoming');
    }
    await until(() => guest.state.tick === state.tick, 'guest sees progress');
    const token = guest.reconnectionToken;
    guest.reconnection.enabled = false;
    guest.connection.close(4010, 'recovery test');
    await until(() => !b.connected, 'guest seat is reserved');
    room.step();
    guest = observe(await client.reconnect(token));
    await until(() => guest.state.players?.get(b.id)?.connected && host.state.tick === state.tick, 'same player returns');
    assert.ok(guest.reconnectionToken !== token);
    assert.equal(guest.state.players.size, 2);
    assert.equal(guest.state.players.get(b.id).participating, true);
    assert.equal(guest.state.players.get(b.id).score, score);
    assert.equal(guest.state.players.get(b.id).haul, b.haul);
    assert.deepEqual(guest.state.team.toJSON(), host.state.team.toJSON());
    assert.deepEqual(guest.state.entities.toJSON(), host.state.entities.toJSON());

    if (choice === 'switches') {
      for (let i = 1; i < state.team.goal; i++) circuit();
    } else if (choice === 'bakery') {
      // One bun is baking and the returning baker already carries the second batch.
      for (let i = 0; i < state.team.goal; i++) {
        if (i > 1) { place(b, pantry); room.step(); }
        if (i > 0) { place(b, oven); room.step(); }
        advanceUntil(() => state.team.ready > 0);
        place(a, rack); room.step();
        place(a, counter); room.step();
      }
    } else {
      advanceUntil(() => state.team.lives === 0);
    }
    const won = choice !== 'meteors', points = won ? 3 : 0;
    score += points;
    for (const peer of [host, guest]) {
      await until(() => peer.state.phase === 'results' && peer.records.some(r => r.round === round), 'shared results');
      assert.deepEqual(peer.state.standings.map(row => [row.place, row.points]), [[0, points], [0, points]]);
      assert.deepEqual(peer.records.filter(r => r.round === round).map(r => [r.gameId, r.points, r.won, r.tied]),
        [[choice, points, won, false]]);
      for (const player of peer.state.players.values()) assert.equal(player.sessionPoints, score);
    }
    room.setTimestep(dt => room.simulate(dt), STEP_MS);
  }
});
