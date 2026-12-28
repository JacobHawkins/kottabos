import { randomInt } from 'node:crypto';
import { isCoop } from '../shared/party.js';

// The number always describes each recipient, even when the lead is shared.
function count(n, unit, plural = unit + 's') {
  return n + ' ' + (n === 1 ? unit : plural);
}

// The priority only orders earned nominations. Never move down to the
// runner-up if a leader has already appeared in the ceremony.
const awards = [
  ['comeback', 'The Comeback Kid', 'wing', n => 'Climbed ' + count(n, 'place'), 4],
  ['punches', 'The Menace', 'fist', n => 'Landed ' + count(n, 'punch', 'punches'), 3],
  ['streak', 'On a Roll', 'flame', n => n + ' solo competitive wins in a row', 3],
  ['survival', 'The Last Laugh', 'shield', n => 'Outlasted ' + count(n, 'rival'), 2],
  ['helped', 'The Utility Belt', 'medal', n => 'Helped in ' + n + ' different co-op games', 2],

  ['rescues', 'The Buddy Ambulance', 'heart', n => 'Helped with ' + count(n, 'rescue'), 3],
  ['crowns', 'Partners in Crown', 'crown', n => 'Carried home ' + count(n, 'shared crown'), 3],
  ['ghosts', 'Boo Crew', 'star', n => 'Helped catch ' + count(n, 'ghost')],
  ['circuits', 'Live Wire', 'bolt', n => 'Powered ' + count(n, 'circuit')],
  ['dough', 'Flour Power', 'flame', n => 'Loaded ' + count(n, 'batch', 'batches') + ' of dough'],
  ['buns', 'Bun on the Run', 'wing', n => 'Served ' + count(n, 'bun')],
  ['blocks', 'Planetary Defense', 'shield', n => 'Blocked ' + count(n, 'meteor')],
  ['furniture', 'Pivot Patrol', 'medal', n => 'Helped move ' + count(n, 'piece') + ' of furniture'],
  ['clues', 'The Town Crier', 'star', n => 'Shared ' + count(n, 'clue packet')],
  ['distractions', 'Saved by the Bell', 'bolt', n => 'Enabled ' + count(n, 'loot grab') + ' by ringing'],
  ['loot', 'Dragon’s Accountant', 'gem', n => 'Banked ' + count(n, 'solo haul')],
  ['brakes', 'The Brake Whisperer', 'shield', n => 'Stopped for ' + count(n, 'rail crossing'), 2],
  ['forks', 'Track Star', 'star', n => 'Fixed ' + count(n, 'fork') + ' the train crossed'],
  ['limbs', 'Knight Moves', 'bolt', n => 'Answered ' + count(n, 'limb cue') + ' correctly'],
  ['bridges', 'The Human Drawbridge', 'shield', n => 'Built ' + count(n, 'bridge') + ' teammates used', 2],
  ['landings', 'Frequent Flyer', 'wing', n => 'Landed ' + count(n, 'gap jump')],
  ['sheep', 'Wool Whisperer', 'heart', n => 'Led ' + n + ' sheep into the pen'],
  ['gates', 'The Baa-ouncer', 'shield', n => 'Held the gate for ' + n + ' sheep'],
  ['volleys', 'Special Delivery', 'bolt', n => 'Deflected ' + count(n, 'orb pass', 'orb passes')],

  ['escapes', 'Floor Is Optional', 'wing', n => count(n, 'tile escape') + ' with ≤250 ms left', 2],
  ['rockHits', 'The Pet Rock', 'fist', n => 'Landed ' + count(n, 'rock hit')],
  ['jumps', 'Spring Chicken', 'wing', n => 'Cleared ' + count(n, 'wheel pass', 'wheel passes')],
  ['dodges', 'Duck and Cover', 'shield', n => 'Dodged ' + count(n, 'obstacle')],
  ['windup', 'Tiny Car, Big Dreams', 'bolt', n => 'Raced ' + n + ' cm on one wind-up'],
  ['rocket', 'Out of Orbit', 'flame', n => 'Flew ' + n + ' m on one launch'],
  ['creativity', 'Artistic License', 'star', n => 'Earned ' + count(n, 'creativity bonus', 'creativity bonuses'), 2],
  ['speed', 'Quick Draw', 'bolt', n => count(n, 'drawing speed point')],
  ['maze', 'Lantern Lightning', 'bolt', n => 'Finished Lantern Run in ' + (n / 1000).toFixed(3) + ' s', 2],
  ['repaints', 'Wet Paint Bandit', 'star', n => 'Repainted ' + count(n, 'rival tile')],
  ['fireflies', 'Glow Getter', 'gem', n => 'Caught ' + count(n, 'firefly', 'fireflies')],
  ['hotPasses', 'Tick, Tick, Pass', 'flame', n => count(n, 'fuse pass', 'fuse passes') + ' in the last second', 2],
  ['tickets', 'Boat Whisperer', 'wing', n => 'Picked ' + count(n, 'safe ferry', 'safe ferries')],
  ['rubies', 'Ruby Smuggler', 'gem', n => 'Banked ' + count(n, 'lighthouse ruby', 'lighthouse rubies'), 3],
  ['treasure', 'Dock and Roll', 'gem', n => 'Banked ' + count(n, 'heist point')],
  ['centered', 'Dead Center', 'medal', n => 'Centered ' + count(n, 'tower floor')],
  ['verses', 'Fruit Loop', 'star', n => 'Recalled ' + count(n, 'perfect verse')],
  ['closeDives', 'Shark Dentist', 'shield', n => count(n, 'haul') + ' saved with ≤250 ms left', 3],
  ['pearls', 'Pearl Jammer', 'gem', n => 'Banked ' + count(n, 'pearl')],
  ['patches', 'Sew It Goes', 'medal', n => 'Fitted ' + count(n, 'patch', 'patches')],
  ['groupShots', 'Everybody Say Cheese', 'star', n => count(n, 'photo') + ' with multiple animals', 2],
];

function add(totals, key, value) {
  if (value > 0) totals[key] = (totals[key] ?? 0) + value;
}

const fieldScores = { heist: 'treasure', dive: 'pearls', patch: 'patches' };

// Read only this game's fields from reused player objects. Return evidence
// of play for rank gains and win streaks, since some games also score idle
// players (for example, randomly assigned ferry passengers).
function recordCompetitive(totals, state, round, { id, points }) {
  const { gameId } = state;
  const player = state.players.get(id);
  const activity = round.activity?.get(id);
  if (fieldScores[gameId]) {
    add(totals, fieldScores[gameId], player.fieldScore);
    return player.fieldScore > 0;
  }
  switch (gameId) {
    case 'platform':
    case 'rope':
    case 'brink':
      // Each point above the first represents someone who fell strictly
      // earlier. Simultaneous falls and permanent departures add none.
      if (round.steered?.has(id) || activity?.jumps || activity?.punches) add(totals, 'survival', points - 1);
      return round.steered?.has(id) || activity;
    case 'fuse': return round.steered?.has(id);
    case 'territory':
    case 'bites': return activity || !round.atSpawn.has(id);
    case 'windup':
    case 'rocket':
      totals[gameId] = Math.max(totals[gameId] ?? 0, player.distance);
      return player.distance > 0;
    case 'pattern': {
      const drawing = round.drawings.get(id);
      add(totals, 'creativity', drawing.creativity);
      add(totals, 'speed', drawing.speedBonus);
      return player.traceAccuracy > 0 || drawing.creativity > 0;
    }
    case 'maze':
      if (player.finishedAtMs > 0) totals.maze = Math.min(totals.maze ?? Infinity, player.finishedAtMs);
      return player.finishedAtMs > 0 || player.distance > 0 || activity;
    case 'stack':
      add(totals, 'centered', player.centered);
      return player.tower.length > 0;
    case 'echo': return activity || player.echoCorrect > 0;
    case 'safari': return player.fieldScore > 0;
    default: return activity;
  }
}

function nominate(players, [id, title, icon, describe, priority = 1]) {
  let best = 0;
  const recipientIds = [];
  for (const [playerId, { totals }] of players) {
    const value = totals[id];
    if (!(value > 0)) continue;
    if (!best || (id === 'maze' ? value < best : value > best)) {
      best = value;
      recipientIds.length = 0;
    }
    if (value === best) recipientIds.push(playerId);
  }
  if (!best) return;
  // Let individual highlights take turns in a full-team tie, particularly
  // when everyone contributed in exactly the same set of co-op games.
  if (priority < 3 && recipientIds.length === players.size) priority = 0;
  return { priority, draw: randomInt(1_000_000), award: { id, title, detail: describe(best), icon, recipientIds } };
}

export class SessionAwards {
  #players = new Map();
  #size = 0;
  #completed = 0;
  #selection;
  #lastWinner;
  #wins = 0;

  record(state, roundGame, result, ranks) {
    const { completedRounds, gamePool } = state.session;
    if (result.reason === 'too-few-players' || completedRounds <= this.#completed) return;
    this.#selection = undefined;
    this.#completed = completedRounds;
    this.#size = Math.max(this.#size, state.standings.length);
    const coop = isCoop(state.gameId);
    const contributors = new Set();
    for (const row of state.standings) {
      const { id } = row;
      // Zero is an eligible team loss. A permanent departure is absent
      // from the result, even though the standings still show their name.
      if (!Object.hasOwn(result.pointsByPlayer, id)) continue;
      if (!this.#players.has(id)) this.#players.set(id, { totals: {}, helped: new Set(), worst: 0 });
      const { totals, helped } = this.#players.get(id);
      const activity = roundGame.activity?.get(id);
      if (activity) {
        for (const [event, amount] of Object.entries(activity)) add(totals, event, amount);
      }
      if (coop && activity) {
        helped.add(state.gameId);
        if (helped.size >= 2) totals.helped = helped.size;
        contributors.add(id);
      } else if (!coop && recordCompetitive(totals, state, roundGame, row)) {
        contributors.add(id);
      }
    }

    // Co-op does not interrupt a competitive run. A shared first place,
    // an unopposed win or a different winner ends it.
    if (!coop) {
      const [winner] = result.winnerIds;
      const solo = result.winnerIds.length === 1 && result.pointsByPlayer[winner] > 1 && contributors.has(winner);
      this.#wins = !solo ? 0 : this.#lastWinner === winner ? this.#wins + 1 : 1;
      this.#lastWinner = solo ? winner : undefined;
      if (this.#wins >= 2) {
        const { totals } = this.#players.get(winner);
        totals.streak = Math.max(totals.streak ?? 0, this.#wins);
      }
    }

    // Compare against the lowest earlier standing, including dips while
    // absent. Never infer a starting position for a late arrival.
    if (gamePool === 'coop') return;
    for (const { id, place } of ranks) {
      const stats = this.#players.get(id);
      if (!stats || !place) continue;
      if (contributors.has(id)) stats.totals.comeback = Math.max(stats.totals.comeback ?? 0, stats.worst - place);
      stats.worst = Math.max(stats.worst, place);
    }
  }

  select() {
    if (this.#selection) return this.#selection;
    const limit = this.#size <= 2 ? 2 : this.#size <= 6 ? 3 : 4;
    const candidates = awards.map(rule => nominate(this.#players, rule)).filter(Boolean);
    candidates.sort((a, b) => b.priority - a.priority || a.draw - b.draw);
    const seen = new Set();
    const selected = [];
    for (const { award } of candidates) {
      if (award.recipientIds.some(id => seen.has(id))) continue;
      selected.push(award);
      for (const id of award.recipientIds) seen.add(id);
      if (selected.length === limit) break;
    }
    this.#selection = selected;
    return selected;
  }
}
