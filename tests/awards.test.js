import test from 'node:test';
import assert from 'node:assert/strict';
import { SessionAwards } from '../server/awards.js';
import { PartyState, PlayerState, Standing } from '../server/state.js';
import { games } from '../server/minigames/index.js';
import { PLAYER_COLORS, PLAYER_SPEED, STEP_MS } from '../shared/constants.js';
import { isCoop } from '../shared/party.js';
import { punchAction } from '../shared/field.js';
import { STATIONS, BAKE_MS, HOLD_MS, CRYSTAL } from '../shared/coop.js';
import { TRAP_MS } from '../shared/ghosts.js';
import { action as investigate } from '../shared/critters.js';
import { action as shield } from '../shared/sender.js';
import { action as limb } from '../shared/knight.js';
import { action as cross } from '../shared/gap.js';
import { action as carry } from '../shared/moving.js';
import { action as raid, CAGE, EXIT, WINDUP } from '../shared/pantry.js';
import { action as dispatch } from '../shared/railway.js';
import { action as whistle, PENS } from '../shared/flock.js';
import { diveAction, swimTime } from '../shared/dive.js';
import { DOCK, RUBY } from '../shared/heist.js';
import { safariAction } from '../shared/safari.js';
import { patchAction } from '../shared/patch.js';
import { stackAction } from '../shared/stack.js';
import { ferryAction } from '../shared/ferry.js';
import { echoAction } from '../shared/echo.js';
import { PATTERNS } from '../shared/pattern.js';

function play(gameId, count = 2) {
  const state = new PartyState({ gameId, phase: 'playing', round: 1 });
  const players = PLAYER_COLORS.slice(0, count).map((color, i) =>
    new PlayerState({ id: String(i), name: 'Player ' + i, color }));
  for (const p of players) state.players.set(p.id, p);
  const game = games[gameId], round = game.createRound(state);
  const act = (p, input) => game.act(state, p, input, round);
  const step = (dtMs = STEP_MS, inputs) => game.updateRound(state, round, { dtMs, inputs });
  return { state, round, players, act, step };
}

function place(p, { x, y }) {
  Object.assign(p, { x, y });
}

// Exercise the same contract as the room using real rules and results in
// memory. Snapshots include earlier departures and tied competition ranks.
function session(pool = 'all') {
  const tracker = new SessionAwards(), members = new Map();
  let completed = 0;
  function finish({ state, round, players, step }) {
    for (let i = 0; !round.outcome && i < 10; i++) step(120_000);
    const result = round.outcome;
    assert.ok(result, state.gameId + ' finished');
    const team = isCoop(state.gameId);
    for (const { id, name, color } of players) {
      const points = result.pointsByPlayer[id] ?? 0;
      const place = team ? 0 : 1 + Object.values(result.pointsByPlayer).filter(n => n > points).length;
      state.standings.push(new Standing({ id, name, color, points, place, outcome: '' }));
      members.set(id, { id, name, color, points: points + (members.get(id)?.points ?? 0) });
    }
    const ranks = [...members.values()].sort((a, b) => b.points - a.points);
    for (const row of ranks) row.place = pool === 'coop' ? 0 : 1 + ranks.filter(r => r.points > row.points).length;
    state.session.gamePool = pool;
    state.session.completedRounds = ++completed;
    tracker.record(state, round, result, ranks);
    return ranks;
  }
  return { tracker, finish, select: () => tracker.select() };
}

function ceremony(game) {
  const party = session(isCoop(game.state.gameId) ? 'coop' : 'competitive');
  party.finish(game);
  return party.select();
}

function recipients(awards) {
  return Object.fromEntries(awards.map(a => [a.id, a.recipientIds]));
}

function race(charges, gameId = 'windup') {
  const game = play(gameId, charges.length);
  charges.forEach((n, i) => {
    for (let j = 0; j < n; j++) {
      const action = gameId === 'rocket' ? (j % 2 ? 'right' : 'left') : 'wind';
      game.act(game.players[i], { round: 1, action });
    }
  });
  return game;
}

test('even a full idle rotation earns no filler, automatic seats, survival ties or team credit', () => {
  const party = session();
  assert.deepEqual(party.select(), []);
  for (const id of Object.keys(games)) {
    party.finish(play(id));
    assert.deepEqual(party.select(), [], id);
  }
});

test('comeback keeps a multi-round climb even after a later slide', () => {
  const party = session('competitive');
  const path = [[3, 2, 1, 0], [0, 0, 2, 1], [0, 1, 2, 3], [0, 1, 0, 3], [1, 2, 4, 0]];
  const places = path.map(charges => party.finish(race(charges)).find(row => row.id === '3').place);
  assert.deepEqual(places, [4, 3, 2, 1, 2]);
  assert.deepEqual(party.select()[0], {
    id: 'comeback', title: 'The Comeback Kid', detail: 'Climbed 3 places', icon: 'wing', recipientIds: ['3'],
  });
  assert.equal(party.select().flatMap(a => a.recipientIds).filter(id => id === '3').length, 1);
});

test('a tied rank uses place, never array order, and a newcomer starts with no invented climb', () => {
  const party = session();
  party.finish(race([1, 1, 0, 0]));
  party.finish(race([0, 0, 1, 1]));
  const [award] = party.select();
  assert.deepEqual(award.recipientIds, ['2', '3']);
  assert.equal(award.detail, 'Climbed 2 places');
  const late = session();
  late.finish(race([0, 0]));
  late.finish(race([0, 0, 1]));
  assert.deepEqual(recipients(late.select()), { windup: ['2'] });
});

test('the best solo competitive streak spans co-op but ends on a tie, other winner or walkover', () => {
  const party = session();
  party.finish(race([1, 0]));
  party.finish(play('bakery'));
  party.finish(race([1, 0], 'rocket'));
  party.finish(race([2, 0]));
  party.finish(race([1, 1]));
  party.finish(race([2, 0]));
  const alone = race([2, 0]);
  alone.state.players.delete('1');
  party.finish(alone);
  party.finish(race([2, 0]));
  party.finish(race([0, 1]));
  party.finish(race([1, 0]));
  const [streak] = party.select();
  assert.equal(streak.id, 'streak');
  assert.equal(streak.detail, '3 solo competitive wins in a row');
  assert.deepEqual(streak.recipientIds, ['0']);
  assert.deepEqual(new SessionAwards().select(), []);
});

test('ties never make a solo streak and a player cannot collect two prizes or pass one down', () => {
  const party = session();
  party.finish(race([3, 3]));
  party.finish(race([3, 3]));
  party.finish(race([2, 1], 'rocket'));
  party.finish(race([2, 1]));
  assert.deepEqual(recipients(party.select()), { streak: ['0'] });
  assert.match(party.select()[0].detail, /^2 /);
});

test('landed punches add across all three games, excluding misses, forged hits, immunity and replays', () => {
  const party = session();
  for (const id of ['platform', 'territory', 'bites']) {
    const game = play(id, 3);
    const { state, players: [a, b, c], act } = game;
    state.entities.clear();
    act(c, { ...punchAction(state, c), target: a.id, hits: 99 });
    place(b, a);
    b.connected = false;
    const hit = punchAction(state, a);
    act(a, hit);
    act(a, hit);
    assert.ok(b.stunnedUntilMs > 0);
    b.connected = true;
    state.roundElapsedMs = 2000;
    b.immuneUntilMs = 2500;
    act(a, hit);
    act(a, punchAction(state, a));
    assert.equal(b.hitAtMs, 0);
    const ranks = party.finish(game);
    const before = state.toJSON();
    party.tracker.record(state, game.round, game.round.outcome, ranks);
    assert.deepEqual(state.toJSON(), before);
    assert.doesNotMatch(JSON.stringify(before), /"activity"|"punches"/);
  }
  assert.deepEqual(party.select(), [{
    id: 'punches', title: 'The Menace', detail: 'Landed 3 punches', icon: 'fist', recipientIds: ['0'],
  }]);
});

test('an earned tie survives a later departure, while departures during play and spectators get no credit', () => {
  const party = session();
  const game = play('territory', 5);
  const { state, players: [a, b, c, d, e], act } = game;
  const watcher = new PlayerState({ id: 'watcher' });
  state.players.set(watcher.id, watcher);
  place(b, a);
  place(d, c);
  act(a, punchAction(state, a));
  act(c, punchAction(state, c));
  act(watcher, { round: 1, action: 'punch', previous: -10000 });
  place(e, a);
  act(e, punchAction(state, e));
  state.players.delete(e.id);
  c.connected = false;
  party.finish(game);
  party.finish(play('windup'));
  assert.deepEqual(recipients(party.select()), { punches: [a.id, c.id] });
});

test('survival counts only earlier eliminations on the platform, wheel and shrinking ice', () => {
  const party = session();
  const platform = play('platform', 3);
  platform.step(400, new Map([['0', { x: 1 }]]));
  platform.step(1400);
  party.finish(platform);
  const rope = play('rope');
  rope.step(1550);
  rope.act(rope.players[0], { round: 1, action: 'jump', swing: 1 });
  party.finish(rope);
  const brink = play('brink');
  brink.step(200, new Map([['0', { x: 1 }]]));
  brink.step(23_300);
  party.finish(brink);
  assert.equal(party.select()[0].detail, '3 solo competitive wins in a row');
  for (const game of [platform, rope, brink]) {
    const single = new SessionAwards();
    single.record(game.state, game.round, game.round.outcome, []);
    const [award] = single.select();
    assert.equal(award.id, 'survival');
    assert.deepEqual(award.recipientIds, ['0']);
    assert.match(award.detail, game === platform ? /2 rivals/ : /1 rival/);
  }
});

test('leaving and automatic idle victories alone earn no survival or streak', () => {
  const party = session();
  const game = play('platform');
  game.step(300, new Map([['0', { x: 1 }]]));
  game.state.players.delete('1');
  party.finish(game);
  for (let i = 0; i < 2; i++) {
    const ice = play('brink');
    ice.step(800, new Map([['1', { x: 1 }]]));
    party.finish(ice);
    assert.deepEqual(ice.round.outcome.winnerIds, ['0']);
  }
  assert.deepEqual(party.select(), []);
});

function bakery(count) {
  const game = play('bakery', count);
  const [a, b] = game.players;
  place(a, STATIONS[0]);
  game.step();
  place(a, STATIONS[1]);
  game.step();
  place(b, STATIONS[2]);
  game.step(BAKE_MS);
  place(b, STATIONS[3]);
  game.step();
  assert.equal(game.state.team.done, 1);
  return game;
}

test('a zero-point loss can celebrate both kitchen jobs, including a reserved baker', () => {
  const game = bakery(2);
  game.players[0].connected = false;
  const awards = ceremony(game);
  assert.deepEqual(game.round.outcome.pointsByPlayer, { 0: 0, 1: 0 });
  assert.deepEqual(recipients(awards), { dough: ['0'], buns: ['1'] });
  assert.ok(awards.every(a => a.detail.includes('1 ')));
});

test('canceled rounds and unrecorded progress stay out of a later session', () => {
  const game = bakery(2);
  game.state.players.delete('0');
  const tracker = new SessionAwards();
  assert.equal(game.step().reason, 'too-few-players');
  assert.deepEqual(tracker.select(), []);
  assert.deepEqual(ceremony(game), []);
  assert.deepEqual(ceremony(play('bakery')), []);
});

test('the breadth award counts distinct co-op games with a contribution, including short losses', () => {
  const party = session('coop');
  party.finish(bakery(3));
  party.finish(bakery(3));
  party.finish(play('switches', 3));
  const game = play('sender', 3);
  game.step(2200);
  game.act(game.players[0], shield(game.state, game.players[0], 0));
  game.step(850);
  assert.equal(game.state.team.ready, 1);
  assert.equal(game.state.team.done, 0);
  party.finish(game);
  const [award] = party.select();
  assert.equal(award.id, 'helped');
  assert.equal(award.detail, 'Helped in 2 different co-op games');
  assert.deepEqual(award.recipientIds, ['0']);
});

test('a broken trap or incomplete hold earns nothing, both roles share a completed catch or circuit', () => {
  for (const id of ['ghosts', 'switches']) {
    const game = play(id, 3);
    const { players: [a, b, c], state, step } = game;
    const duration = id === 'ghosts' ? TRAP_MS : HOLD_MS;
    const [first, second] = state.entities;
    c.connected = false;
    place(a, first);
    place(b, second ?? first);
    step(duration - 1);
    b.connected = false;
    step(1);
    b.connected = true;
    step(duration);
    a.connected = b.connected = false;
    const [award] = ceremony(game);
    assert.equal(award.id, id === 'ghosts' ? 'ghosts' : 'circuits');
    assert.match(award.detail, /1 /);
    assert.deepEqual(award.recipientIds, ['0', '1']);
  }
});

test('joint interceptions count equally, but a meteor hitting an idle spawn earns nothing', () => {
  const idle = play('meteors');
  place(idle.state.entities[0], idle.players[0]);
  idle.step();
  assert.deepEqual(ceremony(idle), []);
  const game = play('meteors');
  for (const p of game.players) place(p, game.state.entities[0]);
  game.step();
  for (const p of game.players) place(p, CRYSTAL);
  const [award] = ceremony(game);
  assert.equal(award.detail, 'Blocked 1 meteor');
  assert.deepEqual(award.recipientIds, ['0', '1']);
});

test('a completed furniture delivery credits both handles, grabbing alone does not', () => {
  const game = play('moving');
  for (const p of game.players) game.act(p, carry(game.state, p, 0));
  game.step(3100, new Map(game.players.map(p => [p.id, { x: 1 }])));
  assert.equal(game.state.team.done, 1);
  assert.deepEqual(recipients(ceremony(game)), { furniture: ['0', '1'] });
  const idle = play('moving');
  idle.act(idle.players[0], carry(idle.state, idle.players[0], 0));
  assert.deepEqual(ceremony(idle), []);
});

test('bell credit requires a looter, both carriers must bank the crown, and rescues free a real captive', () => {
  const game = play('pantry', 3);
  for (const p of game.players) game.act(p, raid(game.state, p, 0));
  for (const p of game.players.slice(1)) place(p, EXIT);
  game.step();
  assert.equal(game.state.team.done, 3);
  assert.deepEqual(recipients(ceremony(game)), { crowns: ['1', '2'], distractions: ['0'] });
  const rescue = play('pantry');
  const [a, b] = rescue.players;
  rescue.act(a, raid(rescue.state, a, 0));
  rescue.step(WINDUP + 100);
  place(b, CAGE);
  rescue.act(b, raid(rescue.state, b, 0));
  assert.deepEqual(recipients(ceremony(rescue)), { rescues: ['1'] });
});

test('a train has to cross the corrected fork, a switch toggle by itself is insufficient', () => {
  for (const correct of [true, false]) {
    const game = play('railway');
    const [a] = game.players;
    game.act(a, dispatch(game.state, a, 0));
    if (!correct) {
      game.step(200);
      game.act(a, dispatch(game.state, a, 0));
    }
    assert.deepEqual(recipients(ceremony(game)), correct ? { forks: ['0'] } : {});
  }
});

test('a scheduled stop counts once the train safely crosses, never if it derails beforehand', () => {
  for (const safe of [true, false]) {
    const game = play('railway');
    const [a] = game.players;
    game.state.railway.trains[0].crossing = true;
    if (safe) game.act(a, dispatch(game.state, a, 0));
    game.step(2100);
    game.act(a, dispatch(game.state, a, 1));
    assert.ok(game.state.railway.trains[0].brake > 0);
    assert.deepEqual(recipients(ceremony(game)), safe ? { brakes: ['0'] } : {});
  }
});

test('only used bridges count, with credit kept by the builder across a change of neighbors', () => {
  const game = play('gap', 3);
  const { players: [a, b, c], act, state, step } = game;
  step(3100);
  act(b, cross(state, b, 0));
  act(a, cross(state, a, 1));
  act(c, cross(state, c, 1));
  a.connected = false;
  step(1000);
  assert.equal(b.fieldScore, 1);
  assert.deepEqual(recipients(ceremony(game)), { bridges: ['0'], landings: ['1'] });
});

test('shepherd and gatekeeper earn separate credit on the same pen delivery', () => {
  const game = play('flock');
  const [a, b] = game.players;
  place(b, PENS.left.key);
  place(a, PENS.left);
  place(game.state.entities[0], { x: 96, y: 204 });
  game.act(a, whistle(game.state, a, 0));
  game.step();
  assert.equal(game.state.team.done, 1);
  assert.deepEqual(recipients(ceremony(game)), { sheep: ['0'], gates: ['1'] });
});

test('the rescuer who finishes a revive gets credit, brief proximity does not', () => {
  for (const complete of [true, false]) {
    const game = play('sender');
    game.step(11_400);
    const [a, b] = game.players;
    assert.equal(a.alive, false);
    place(b, a);
    game.step(complete ? 850 : 700);
    b.connected = false;
    assert.deepEqual(recipients(ceremony(game)), complete ? { rescues: ['1'] } : {});
  }
});

test('the ceremony caps at two, three or four distinct awards with no repeated recipient', () => {
  for (const [count, limit] of [[2, 2], [3, 3], [5, 3], [6, 3], [7, 4], [12, 4]]) {
    const party = session('coop');
    party.finish(bakery(count));
    if (count >= 3) {
      const game = play('critters', count), p = game.players[2];
      const share = investigate(game.state, p, 0);
      game.act(p, share);
      game.act(p, share);
      party.finish(game);
    }
    if (count >= 5) {
      const game = play('knight', count);
      // Reassign left foot to a different player from the previous recipients.
      for (const p of game.players.slice(0, 3)) p.connected = false;
      game.step();
      const p = game.players.find(p => p.connected && (p.charge & 1));
      const call = limb(game.state, p, 0);
      game.act(p, call);
      game.act(p, call);
      party.finish(game);
    }
    if (count >= 7) {
      const game = play('meteors', count), blocker = game.players.at(-1);
      place(blocker, game.state.entities[0]);
      game.step();
      place(blocker, CRYSTAL);
      party.finish(game);
    }
    const awards = party.select();
    assert.equal(awards.length, limit);
    assert.deepEqual(party.select(), awards);
    assert.equal(new Set(awards.map(a => a.id)).size, limit);
    assert.equal(new Set(awards.flatMap(a => a.recipientIds)).size, limit);
    for (const award of awards) {
      assert.equal(Object.getPrototypeOf(award), Object.prototype);
      assert.deepEqual(Object.keys(award).sort(), ['detail', 'icon', 'id', 'recipientIds', 'title']);
      assert.ok(Array.isArray(award.recipientIds));
      assert.match(award.detail, /1 /);
      assert.doesNotMatch(award.detail, /Player/);
      assert.match(award.icon, /^(fist|shield|heart|star|bolt|flame|gem|wing|crown|medal)$/);
    }
  }
});

test('a safe dive at the bite counts once and a diver one millisecond late earns nothing', () => {
  const game = play('dive');
  const { state, players: [a, b], act, step } = game;
  game.round.strike = 4000 + swimTime(4000);
  step(4000);
  act(a, diveAction(state, a, 0));
  step(1);
  act(b, diveAction(state, b, 0));
  a.connected = false;
  assert.deepEqual(recipients(ceremony(game)), { closeDives: ['0'] });
});

test('the ruby must actually reach the dock', () => {
  for (const bank of [true, false]) {
    const game = play('heist');
    for (const p of game.players) place(p, { x: 384, y: 430 });
    game.step(35_000);
    const [a] = game.players;
    place(a, RUBY);
    game.step(0);
    assert.equal(a.haul, 5);
    if (bank) place(a, { x: 384, y: DOCK.y });
    assert.deepEqual(recipients(ceremony(game)), bank ? { rubies: ['0'] } : {});
  }
});

test('a fuse handoff must be deliberate and inside the last second, never a reassignment after a pop', () => {
  for (const delay of [3000, 5800]) {
    const game = play('fuse');
    const carrier = game.state.players.get(game.state.carrierId);
    const other = game.players.find(p => p !== carrier);
    game.step(delay);
    place(carrier, { x: other.x - 39, y: other.y });
    game.step(STEP_MS, new Map([[carrier.id, { x: 1 }]]));
    assert.equal(game.state.carrierId, other.id);
    assert.deepEqual(recipients(ceremony(game)), delay === 5800 ? { hotPasses: [carrier.id] } : {});
  }
});

test('a chosen safe boat counts, a random seat on the same boat does not', () => {
  const game = play('ferry', 5);
  game.round.pick = () => 1;
  for (const p of game.players.slice(0, 4)) game.act(p, ferryAction(game.state, p, p.id === '0' ? 1 : 0));
  assert.deepEqual(recipients(ceremony(game)), { tickets: ['0'] });
});

test('equal collectors share one firefly, repainting counts a takeover and ignores unowned paint', () => {
  const game = play('bites');
  for (const p of game.players) place(p, game.state.entities[0]);
  game.step(0);
  game.state.entities.clear();
  assert.deepEqual(recipients(ceremony(game)), { fireflies: ['0', '1'] });
  const court = play('territory');
  const [a, b] = court.players;
  court.step();
  const { x, y } = b;
  place(b, { x: 200, y: 200 });
  place(a, { x, y });
  court.step(900);
  assert.deepEqual(recipients(ceremony(court)), { repaints: ['0'] });
});

test('a last-tick escape to a sound tile counts, a throw is counted at impact', () => {
  const floor = play('platform');
  floor.step(1550);
  floor.step(250, new Map(floor.players.map(p => [p.id, { x: 1 }])));
  assert.deepEqual(recipients(ceremony(floor)), { escapes: ['0', '1'] });
  const ice = play('brink', 3);
  const [a, b] = ice.players;
  ice.step(800, new Map([[a.id, { x: -1 }]]));
  assert.equal(a.alive, false);
  ice.act(a, { round: 1, action: 'rock', ready: a.rockReadyMs, x: b.x, y: b.y });
  ice.step(850);
  assert.deepEqual(recipients(ceremony(ice)), { rockHits: ['0'] });
});

test('a group picture needs two subjects scored in the same exposure', () => {
  const game = play('safari');
  const { state, players: [a, b], step, act } = game;
  step(500);
  act(a, { ...safariAction(state, a, 0), subjects: 20 });
  step(1400);
  assert.ok(state.entities.length >= 2);
  for (const subject of state.entities) subject.due = state.roundElapsedMs;
  const photo = safariAction(state, b, 0);
  act(b, photo);
  act(b, photo);
  const [award] = ceremony(game);
  assert.equal(award.id, 'groupShots');
  assert.equal(award.detail, '1 photo with multiple animals');
  assert.deepEqual(award.recipientIds, ['1']);
});

test('the quickest Lantern Run finish wins and a withdrawal never qualifies', () => {
  const game = play('maze', 4);
  for (const [i, time] of [22_000, 13_750, 13_750].entries()) {
    game.players[i].finishedAtMs = time;
    game.players[i].alive = false;
  }
  game.act(game.players[3], { round: 1, action: 'giveUp' });
  const [award] = ceremony(game);
  assert.equal(award.detail, 'Finished Lantern Run in 13.750 s');
  assert.deepEqual(award.recipientIds, ['1', '2']);
});

test('accurate actions are recognized independently of reused player fields', () => {
  const stack = play('stack');
  stack.step(1400);
  stack.act(stack.players[0], stackAction(stack.state, stack.players[0], 0));
  stack.players[1].fieldScore = 99;
  assert.deepEqual(recipients(ceremony(stack)), { centered: ['0'] });
  const patch = play('patch');
  for (const index of [1, 2]) patch.act(patch.players[0], patchAction(patch.state, patch.players[0], index));
  patch.players[1].centered = 99;
  assert.deepEqual(recipients(ceremony(patch)), { patches: ['0'] });
  const echo = play('echo');
  echo.step(echo.state.stageEndsMs);
  const [p] = echo.players;
  for (const index of echo.round.tune) echo.act(p, echoAction(echo.state, p, index, echo.round.answers.get(p.id)));
  assert.deepEqual(recipients(ceremony(echo)), { verses: ['0'] });
});

test('team wins reward the actual helpers even if a reserved player gets the same points', () => {
  const game = play('switches', 3);
  game.players[2].connected = false;
  for (let i = 0; i < game.state.team.goal; i++) {
    game.players.slice(0, 2).forEach((p, j) => place(p, game.state.entities[j]));
    game.step(HOLD_MS);
  }
  const [award] = ceremony(game);
  assert.deepEqual(game.round.outcome.pointsByPlayer, { 0: 3, 1: 3, 2: 3 });
  assert.deepEqual(award.recipientIds, ['0', '1']);
  assert.equal(award.detail, 'Powered 7 circuits');
});

test('separate accomplishments get the spotlight ahead of a whole-team tie for breadth', () => {
  const party = session('coop');
  party.finish(bakery(2));
  const game = play('critters');
  for (const p of game.players) game.act(p, investigate(game.state, p, 0));
  party.finish(game);
  assert.deepEqual(recipients(party.select()), { dough: ['0'], buns: ['1'] });
});

test('a successful obstacle dodge counts when the obstacle arrives', () => {
  const game = play('runner');
  game.step(700);
  const first = game.state.entities[0];
  game.step(first.due - game.state.roundElapsedMs - 250);
  game.act(game.players[0], { round: 1, action: first.kind === 'bar' ? 'duck' : 'jump' });
  game.step(250);
  assert.deepEqual(recipients(ceremony(game)), { dodges: ['0'] });
});

test('drawing bonuses come from the scored gallery even when the player submits fake figures', () => {
  const game = play('pattern');
  const { players: [artist, racer], step, act, state } = game;
  const speed = PLAYER_SPEED * STEP_MS / 1000;
  // Trace the assigned shape while the other pen makes a small house.
  const house = [[1, 1, 17], [0, 1, 20], [-1, 0, 24], [0, -1, 20], [1, -1, 17]]
    .flatMap(([x, y, ticks]) => Array(ticks).fill({ x, y, stroke: 0 }));
  for (const target of PATTERNS[state.patterns[0]].slice(1)) {
    let left = Math.ceil(Math.hypot(target.x - racer.x, target.y - racer.y) / speed);
    while (left && !racer.traceDone) {
      const inputs = new Map([[racer.id, { x: (target.x - racer.x) / (left * speed),
        y: (target.y - racer.y) / (left * speed), stroke: 0 }]]);
      if (house.length) inputs.set(artist.id, house.shift());
      step(STEP_MS, inputs);
      left--;
    }
  }
  act(artist, { round: 1, action: 'finish', stroke: 0, speedBonus: 999 });
  const awards = ceremony(game);
  assert.deepEqual(recipients(awards), { creativity: ['0'], speed: ['1'] });
  assert.match(awards.find(a => a.id === 'creativity').detail, /1 creativity bonus/);
});

test('personal bests use a single race and tied jumpers can share a wheel award', () => {
  const party = session();
  party.finish(race([3, 3], 'rocket'));
  party.finish(race([2, 2], 'rocket'));
  assert.equal(party.select()[0].detail, 'Flew 30 m on one launch');
  const game = play('rope');
  game.step(1550);
  for (const p of game.players) game.act(p, { round: 1, action: 'jump', swing: 1 });
  assert.deepEqual(recipients(ceremony(game)), { jumps: ['0', '1'] });
});

test('ordinary banked hauls count separately from rare dive and ruby feats', () => {
  const dive = play('dive');
  dive.step(1500);
  dive.act(dive.players[0], diveAction(dive.state, dive.players[0], 0));
  assert.deepEqual(recipients(ceremony(dive)), { pearls: ['0'] });
  const heist = play('heist');
  const [thief] = heist.players;
  place(thief, heist.state.entities.find(e => e.kind === 'gem'));
  heist.step(0);
  place(thief, { x: 384, y: DOCK.y });
  assert.deepEqual(recipients(ceremony(heist)), { treasure: ['0'] });
});

test('a solo haul and an early orb deflection count even if neither team clears the round', () => {
  const game = play('pantry');
  for (const p of game.players) game.act(p, raid(game.state, p, 0));
  place(game.players[1], EXIT);
  game.step();
  assert.deepEqual(recipients(ceremony(game)), { distractions: ['0'], loot: ['1'] });
  const sender = play('sender');
  sender.step(2200);
  sender.act(sender.players[0], shield(sender.state, sender.players[0], 0));
  assert.deepEqual(recipients(ceremony(sender)), { volleys: ['0'] });
});
