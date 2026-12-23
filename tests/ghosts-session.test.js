import test from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import { Client } from '@colyseus/sdk';
import { createAppServer } from '../server/app.js';
import { SIMULATION_HZ, STEP_MS } from '../shared/constants.js';

async function until(check, message) {
  const deadline = Date.now() + 4000;
  while (!check() && Date.now() < deadline) await delay(15);
  assert.ok(check(), message);
}

test('Ghostlight Guild restores the hunt, shares a win and admits a spectator on replay', async t => {
  const server = await createAppServer({ port: 0, voteMs: 150, introMs: 50, countdownMs: 50, resultsMs: 250, log: false });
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
    await Promise.allSettled(members.filter(peer => peer.connection.isOpen).map(peer => peer.leave()));
    await server.close();
  });
  const host = observe(await client.create('party', { name: 'Host' }));
  const guest = observe(await client.joinById(host.roomId, { name: 'Guest' }));
  const room = server.rooms.get(host.roomId), state = room.state;
  const [a, b] = [...state.players.values()];

  async function startHunt(voter, round) {
    await until(() => state.phase === 'gameVote', 'party can vote for the hunt');
    voter.send('vote', { phase: 'gameVote', round: state.round, choice: 'ghosts' });
    await until(() => host.state.phase === 'playing' && host.state.round === round, 'hunt starts');
    // Keep the simulation deterministic across WebSocket handshakes.
    room.setTimestep();
    assert.equal(host.state.gameId, 'ghosts');
    assert.equal(host.state.ghosts.caught, 0);
  }

  function approachGhost(...players) {
    const { x, y } = state.entities[0];
    for (const player of players) Object.assign(player, { x, y });
  }

  function catchGhost() {
    const before = state.ghosts.caught;
    approachGhost(a, b);
    for (let i = 0; i < 2 * SIMULATION_HZ && state.ghosts.caught === before; i++) room.step();
    assert.equal(state.ghosts.caught, before + 1);
  }

  host.send('start');
  await startHunt(guest, 1);
  const total = state.ghosts.total;
  catchGhost();
  await until(() => guest.state.ghosts?.caught === 1, 'guest sees the first catch');
  const beforeDrop = guest.state.roundElapsedMs;
  const token = guest.reconnectionToken;
  guest.reconnection.enabled = false;
  guest.connection.close(4010, 'recovery test');
  await until(() => !b.connected, 'guest seat is reserved');
  const late = observe(await client.joinById(host.roomId, { name: 'Observer' }));
  const observer = [...state.players.values()].at(-1);
  await until(() => late.state.ghosts?.caught === 1, 'late joiner sees shared progress');
  assert.equal(late.state.players.get(observer.id).participating, false);
  approachGhost(a, b, observer);
  for (let i = 0; i < 2 * SIMULATION_HZ; i++) room.step();
  assert.equal(state.ghosts.caught, 1, 'neither a reserved player nor a spectator can help trap');

  const back = observe(await client.reconnect(token));
  await until(() => back.state.players?.get(b.id)?.connected, 'same participant recovers');
  assert.ok(back.reconnectionToken !== token, 'recovery rotates the credential');
  assert.equal(back.state.players.size, 3);
  assert.equal(back.state.players.get(b.id).participating, true);
  await until(() => host.state.tick === state.tick, 'host sees the same simulation step');
  assert.ok(back.state.roundElapsedMs > beforeDrop);
  assert.equal(back.state.roundElapsedMs, host.state.roundElapsedMs);
  assert.deepEqual(back.state.ghosts.toJSON(), host.state.ghosts.toJSON());
  assert.deepEqual(back.state.entities.toJSON(), host.state.entities.toJSON());

  for (let caught = 1; caught < total - 1; caught++) catchGhost();
  await until(() => back.state.entities[0]?.kind === 'royal', 'recovered player sees the final ghost');
  catchGhost();
  for (const peer of [host, back, late]) {
    await until(() => peer.state.phase === 'results', 'party sees shared results');
    assert.deepEqual(new Set(peer.state.winnerIds), new Set([a.id, b.id]));
    assert.equal(peer.state.standings.length, 2);
    for (const row of peer.state.standings) {
      assert.match(row.outcome, /Team win/);
      assert.equal(row.place, 0);
      assert.equal(row.points, 3);
    }
    assert.equal(peer.state.players.get(observer.id).score, 0);
  }

  assert.equal(late.records.length, 0, 'a spectator does not get a personal award');
  assert.deepEqual(back.records.map(r => [r.playerId, r.points, r.place, r.players, r.won, r.tied]),
    [[b.id, 3, 0, 2, true, false]], 'a co-op win is distinct from a tie');
  room.setTimestep(dt => room.simulate(dt), STEP_MS);
  await startHunt(late, 2);
  assert.ok(host.state.players.get(observer.id).participating);
  assert.equal(host.state.winnerIds.length, 0);
  state.entities[0].due = state.gameEndsMs + 1000;
  state.roundElapsedMs = state.gameEndsMs - 1;
  room.step();
  await until(() => late.state.round === 2 && late.state.phase === 'results', 'new teammate sees midnight');
  assert.match(late.state.resultText, /Midnight/);
  assert.equal(late.state.winnerIds.length, 0);
  assert.equal(late.state.standings.length, 3);
  assert.deepEqual(late.records.map(r => [r.points, r.players, r.won, r.tied]), [[0, 3, false, false]]);
  for (const row of late.state.standings) {
    assert.match(row.outcome, /Team loss/);
    assert.equal(row.points, 0);
    const player = late.state.players.get(row.id);
    assert.equal(player.score, row.id === observer.id ? 0 : 3);
    assert.equal(player.sessionPoints, player.score);
  }

  // A departed teammate appears on the scoreboard but the loss belongs to
  // the two people who finished the hunt.
  room.setTimestep(dt => room.simulate(dt), STEP_MS);
  await startHunt(host, 3);
  await late.leave();
  await until(() => !state.players.has(observer.id), 'the observer leaves permanently');
  for (let lives = state.ghosts.lives; lives > 0; lives--) {
    state.entities[0].due = state.roundElapsedMs + 1;
    room.step();
    assert.equal(state.ghosts.lives, lives - 1);
  }
  await until(() => back.state.phase === 'results' && back.state.round === 3, 'remaining team sees a loss');
  assert.match(back.state.resultText, /Out of lives/);
  assert.match(back.state.standings.find(row => row.id === b.id).outcome, /Team loss/);
  assert.equal(back.state.standings.find(row => row.id === observer.id).outcome, 'Left round');
  assert.deepEqual(back.records.map(r => [r.round, r.points, r.players, r.won]),
    [[1, 3, 2, true], [2, 0, 3, false], [3, 0, 2, false]]);

  room.setTimestep(dt => room.simulate(dt), STEP_MS);
  await startHunt(host, 4);
  await back.leave();
  await until(() => !state.players.has(b.id), 'one hunter remains');
  room.step();
  await until(() => host.state.phase === 'results', 'the solo hunt is canceled');
  assert.equal(host.state.standings.find(row => row.id === a.id).outcome, 'Round canceled');
  assert.equal(host.state.standings.find(row => row.id === b.id).outcome, 'Left round');
  assert.deepEqual(host.records.map(r => r.round), [1, 2, 3], 'a cancellation does not count as a team loss');

  host.send('stop');
  await until(() => host.state.phase === 'final', 'host can end the co-op session');
  assert.deepEqual(host.state.standings.map(row => row.points), [3, 3, 0]);
});
