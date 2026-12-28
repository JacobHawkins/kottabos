import test from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import { Client } from '@colyseus/sdk';
import { createAppServer } from '../server/app.js';
import { GAME_CHOICES } from '../shared/party.js';
import { STEP_MS } from '../shared/constants.js';
import { action, clues, traits } from '../shared/critters.js';

async function until(check, message) {
  const end = Date.now() + 5000;
  while (!check() && Date.now() < end) await delay(15);
  assert.ok(check(), message);
}

test('all eight games recover their roster, private information, progress and one result per participant', async t => {
  const server = await createAppServer({ port: 0, voteMs: 100, introMs: 50, countdownMs: 50,
    resultsMs: 200, leaderboardMs: 200, log: false });
  await server.listen();
  const client = new Client('http://127.0.0.1:' + server.httpServer.address().port);
  const members = [];
  function observe(peer) {
    members.push(peer);
    peer.records = [];
    for (const type of ['welcome', 'notice', 'pong']) peer.onMessage(type, () => {});
    peer.onMessage('roundRecord', record => peer.records.push(record));
    peer.onMessage('testimony', clue => { peer.clue = clue; });
    return peer;
  }
  t.after(async () => {
    await Promise.allSettled(members.filter(p => p.connection.isOpen).map(p => p.leave()));
    await server.close();
  });
  const host = observe(await client.create('party', { name: 'Host' }));
  let guest = observe(await client.joinById(host.roomId, { name: 'Guest' }));
  const room = server.rooms.get(host.roomId), state = room.state;
  const [, b] = [...state.players.values()];
  host.send('start');
  for (const gameId of GAME_CHOICES.slice(22)) {
    await until(() => state.phase === 'gameVote', 'ballot opens');
    host.send('vote', { phase: 'gameVote', round: state.round, choice: gameId });
    await until(() => guest.state.phase === 'playing' && guest.state.gameId === gameId, gameId);
    room.setTimestep();
    const round = state.round, score = b.score;
    if (gameId === 'critters') {
      await until(() => guest.clue && host.clue, 'two private messages');
      assert.notEqual(guest.clue.mask, host.clue.mask);
      assert.equal(guest.state.critters.evidence, 0);
    }
    const privateBefore = guest.clue;
    const token = guest.reconnectionToken;
    guest.reconnection.enabled = false;
    guest.connection.close(4010, 'recovery test');
    await until(() => !b.connected, 'guest reserved');
    room.step();
    guest = observe(await client.reconnect(token));
    await until(() => guest.state.players?.get(b.id)?.connected && host.state.tick === state.tick, 'same seat');
    assert.ok(guest.reconnectionToken !== token);
    assert.equal(guest.state.players.get(b.id).score, score);
    assert.equal(guest.state.players.size, 2);
    room.step();
    await until(() => guest.state.tick === state.tick && host.state.tick === state.tick, 'updated roles');
    for (const k of ['team', 'entities', 'players', gameId]) {
      if (state[k]) assert.deepEqual(guest.state[k].toJSON(), host.state[k].toJSON(), gameId + ' ' + k);
    }
    const won = gameId === 'critters';
    if (won) {
      await until(() => guest.clue, 'private clue restored');
      assert.deepEqual(guest.clue, privateBefore);
      const spectator = observe(await client.joinById(host.roomId, { name: 'Witness' }));
      await until(() => spectator.state.phase === 'playing', 'late join');
      for (let i = 1; i <= 5; i++) {
        await until(() => guest.clue.caseId === i && host.clue.caseId === i && guest.state.critters.caseId === i, 'fresh clues');
        const facts = clues(guest.clue.mask | host.clue.mask);
        const target = guest.state.critters.suspects.findIndex(code => traits(code).every((v, j) => facts[j].includes(v)));
        for (const peer of [host, guest]) {
          const me = [...peer.state.players.values()].find(p => p.name === (peer === host ? 'Host' : 'Guest'));
          peer.send('action', action(peer.state, me, 0));
          peer.send('action', action(peer.state, me, 1, target));
          peer.send('action', { round, caseId: i, action: 'arrest', suspect: target });
        }
        await until(() => state.critters.detectives.every(d => d.vote === target), 'votes submitted');
        for (let n = 0; n < 50 && state.phase === 'playing'; n++) room.step();
      }
      await until(() => spectator.state.phase === 'results', 'spectator sees result');
      assert.equal(spectator.clue, undefined);
      assert.deepEqual(spectator.records, []);
      await spectator.leave();
    } else {
      for (let n = 0; n < 3000 && state.phase === 'playing'; n++) room.step();
    }
    for (const peer of [host, guest]) {
      await until(() => peer.state.phase === 'results' && peer.records.some(r => r.round === round), 'results: ' + gameId);
      assert.deepEqual(peer.records.filter(r => r.round === round).map(r => [r.gameId, r.points, r.won, r.tied]),
        [[gameId, won ? 3 : 0, won, false]]);
      assert.equal(peer.state.standings.length, 2);
      assert.ok(peer.state.standings.every(s => s.place === 0 && s.points === (won ? 3 : 0)));
      for (const player of peer.state.players.values()) {
        assert.equal(player.sessionPoints, player.participating ? score + (won ? 3 : 0) : 0);
      }
    }
    room.setTimestep(dt => room.simulate(dt), STEP_MS);
  }
});
