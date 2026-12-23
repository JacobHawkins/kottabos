import { GAME_CHOICES, isCoop, MINIGAMES } from '../shared/party.js';
import { MAX_PLAYERS } from '../shared/constants.js';

const STORAGE_KEY = 'kottabos.stats.v1';
const HISTORY_LIMIT = 50;
let unsaved;

// Cancellations, spectators and departures never receive a personal record.
// A completed co-op loss can carry zero points or a historical award.
function scoredRound(record) {
  if (!record) return null;
  const { playerId, round, sessionRound, gameId, playedAt, points, place, players, won, tied } = record;
  if (typeof playerId !== 'string' || !playerId || !GAME_CHOICES.includes(gameId) ||
      ![round, sessionRound, playedAt, players].every(n => Number.isSafeInteger(n) && n > 0) ||
      !Number.isFinite(new Date(playedAt).getTime()) || players > MAX_PLAYERS ||
      !Number.isInteger(points) || points < 0 || points > MAX_PLAYERS ||
      !Number.isInteger(place) || place > players ||
      typeof won !== 'boolean' || typeof tied !== 'boolean') return null;
  if (isCoop(gameId)) {
    if (place !== 0 || players < 2 || tied || (won && !points)) return null;
  } else if (place < 1 || !points) return null;
  return { playerId, round, sessionRound, gameId, playedAt, points, place, players, won, tied };
}

function totals() {
  return { rounds: 0, points: 0, wins: 0, shared: 0 };
}

function load() {
  if (unsaved) return unsaved;
  let raw, saved;
  const games = {};
  try { raw = localStorage.getItem(STORAGE_KEY); }
  catch { unsaved = { games, recent: [] }; return unsaved; }
  try { saved = JSON.parse(raw); } catch { /* Ignore unreadable browser data. */ }
  for (const id of GAME_CHOICES) {
    const game = saved?.games?.[id];
    if (!game) continue;
    const { rounds, points, wins, shared } = game;
    if ([rounds, points, wins, shared].every(n => Number.isSafeInteger(n) && n >= 0) &&
        rounds > 0 && shared <= wins && wins <= rounds && points >= (isCoop(id) ? wins : rounds)) {
      games[id] = { rounds, points, wins, shared };
    }
  }
  const recent = Array.isArray(saved?.recent) ? saved.recent.slice(0, HISTORY_LIMIT).map(scoredRound).filter(Boolean) : [];
  return { games, recent };
}

export function recordRound(record) {
  const result = scoredRound(record);
  if (!result) return;
  const stats = load();
  // The same score can arrive live and again on rejoin. Round numbers keep
  // increasing across sessions, and every fresh seat has a new player ID.
  if (stats.recent.some(entry => entry.playerId === result.playerId && entry.round >= result.round)) return;
  const game = stats.games[result.gameId] ??= totals();
  game.rounds++;
  game.points += result.points;
  if (result.won) game.wins++;
  if (result.tied) game.shared++;
  stats.recent.unshift(result);
  stats.recent.length = Math.min(stats.recent.length, HISTORY_LIMIT);
  if (unsaved) return;
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(stats)); }
  catch { unsaved = stats; }
}

function winRate(wins, rounds) {
  return Math.round(100 * wins / rounds) + '%';
}

export function readStats() {
  const { games, recent } = load();
  const competitive = totals(), team = totals();
  const byGame = Object.entries(games).sort(([, a], [, b]) => b.rounds - a.rounds || b.points - a.points);
  for (const [id, game] of byGame) {
    const group = isCoop(id) ? team : competitive;
    for (const key of Object.keys(group)) group[key] += game[key];
  }
  const rates = [];
  if (competitive.rounds) {
    rates.push(['All time', winRate(competitive.wins, competitive.rounds)]);
    const last = recent.filter(entry => !isCoop(entry.gameId));
    if (last.length >= 5) rates.push(['Latest 5', winRate(last.slice(0, 5).filter(r => r.won).length, 5)]);
    if (last.length >= 10) rates.push(['Previous 5', winRate(last.slice(5, 10).filter(r => r.won).length, 5)]);
  }
  return { byGame, competitive, team, rates, recent, saved: !unsaved };
}

const $ = id => document.getElementById(id);

function count(n, label) {
  return n.toLocaleString() + ' ' + label + (n === 1 ? '' : 's');
}

function element(tag, text) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  return node;
}

function gameRow(id, ...cells) {
  const row = element('tr'), heading = element('th'), icon = element('span');
  heading.scope = 'row';
  icon.className = 'icon icon-' + id;
  icon.setAttribute('aria-hidden', 'true');
  heading.append(icon, MINIGAMES[id]);
  row.append(heading, ...cells.map(value => element('td', value)));
  return row;
}

function historyRow(entry, date) {
  const { gameId, sessionRound, playedAt, won, tied, place, players, points } = entry;
  const result = isCoop(gameId) ? (won ? 'Team win' : 'Team loss')
    : tied ? 'Shared win' : won ? 'Solo win' : place === 1 ? 'No winner' : place + ' of ' + players;
  const row = gameRow(gameId, result, '+' + points);
  row.cells[0].append(element('small', date.format(playedAt) + ' · Round ' + sessionRound));
  if (won) {
    row.cells[1].className = 'stats-win';
    if (place) row.cells[1].append(element('small', '1 of ' + players));
  }
  return row;
}

function rateRow([label, rate]) {
  const row = element('div'), track = element('span'), bar = element('span');
  bar.style.width = rate;
  track.append(bar);
  row.append(label, track, element('strong', rate));
  return row;
}

function renderStats() {
  const { byGame, competitive, team, rates, recent, saved } = readStats();
  $('stats-warning').hidden = saved;
  $('stats-empty').hidden = byGame.length > 0;
  $('stats-data').hidden = !byGame.length;
  if (!byGame.length) return;
  $('stats-points').textContent = (competitive.points + team.points).toLocaleString();
  $('stats-rounds').textContent = (competitive.rounds + team.rounds).toLocaleString();
  $('stats-games').textContent = byGame.length;
  $('stats-competitive').hidden = !competitive.rounds;
  $('stats-solo-rounds').textContent = count(competitive.rounds, 'round');
  // Every free-for-all award includes one base point per round.
  $('stats-wins').textContent = count(competitive.wins - competitive.shared, 'solo win') + ' · ' +
    count(competitive.shared, 'shared win') + ' · ' + count(competitive.points - competitive.rounds, 'opponent') + ' beaten';
  $('stats-rates').replaceChildren(...rates.map(rateRow));
  $('stats-coop').hidden = !team.rounds;
  if (team.rounds) {
    $('stats-team-rounds').textContent = count(team.rounds, 'round');
    $('stats-team-wins').textContent = count(team.wins, 'team win') + ' · ' + winRate(team.wins, team.rounds) + ' win rate';
  }
  $('stats-by-game').replaceChildren(...byGame.map(([id, game]) => gameRow(id, game.rounds, game.wins, game.points)));
  const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
  $('stats-history').replaceChildren(...recent.map(entry => historyRow(entry, date)));
}

export function setupStats() {
  $('stats-panel').addEventListener('beforetoggle', event => {
    if (event.newState === 'open') renderStats();
  });
}
