import { PartySession, claimBrowserTab } from './session.js';
import { recordRound, setupStats } from './stats.js';
import { Controls } from './controls.js';
import { setupChoices } from './choice-controls.js';
import { fieldStatus } from './field-status.js';
import { renderPatternGallery } from './pattern-view.js';
import { canChooseColor, isCoop, MINIGAMES, GAME_CATEGORIES, GAME_CHOICES, GAME_SELECTION, LEADERBOARD_INTERVAL } from '../shared/party.js';
import { inArcade, nextFuelSide, SPEED_SHOT_MS } from '../shared/arcade.js';
import { guideDescription, renderGuide } from './game-guides.js';
import { setupMusic } from './music.js';
import { setupTitle } from './title.js';
import { setupSettings } from './session-settings.js';
import { setupFinale, finalPad } from './finale.js';
import { SESSION_FORMATS, isLastRound } from '../shared/party.js';
import { inRopeArena, STRIKES_OUT } from '../shared/rope.js';
import { MAX_PLAYERS, PLAYER_COLORS } from '../shared/constants.js';
import { inFieldGame } from '../shared/arena.js';
import { isPunchGame, punchAction, PUNCH_COOLDOWN_MS } from '../shared/field.js';
import { brinkBounds, throwingRocks } from '../shared/brink.js';
import { ALL_CAPS, ALL_STARS, GROVE, GROVE_TUNE, HOME_TUNE, OBSERVATORY } from '../shared/lobby.js';

const $ = (id) => document.getElementById(id);
const villageGuide = document.querySelector('.village-guide');
const defaultGuide = villageGuide.textContent;

function lobbyGuide(state, describeClues = false) {
  if (state.mapName === OBSERVATORY) {
    const clues = describeClues
      ? ` Keys run from 1 to 8, left to right. Play ${HOME_TUNE.join(', ')} for the Village or ${GROVE_TUNE.join(', ')} for ${GROVE}.`
      : '';
    if (state.starPortal) return `Step into the center portal to take everyone to ${state.starPortal}.` + clues;
    if (state.litStars === ALL_STARS) return 'The crown is complete! Watch for shooting stars.' + clues;
    return 'Follow the signs and step on the rainbow keys to open a portal, or light all seven stars together.' + clues;
  }
  if (state.mapName === GROVE) return state.litCaps === ALL_CAPS
    ? 'The fireflies are dancing! The star arch takes everyone back to the observatory.'
    : 'Light all five mushrooms together. Wind flowers give you a boost. The star arch leads back.';
  if (state.waterfallLit) return 'The waterfall turned pink! Walk into it to take the whole party through.';
  if (state.gateOpen) return 'The gate is open! Kick the ball inside before it closes.';
  return defaultGuide;
}

const colorNames = ['Cyan', 'Gold', 'Rose', 'Lavender', 'Lime', 'Emerald', 'Orange', 'Blue', 'Orchid', 'Pearl', 'Teal', 'Coral', 'Sage', 'Copper', 'Pink', 'Steel'];
const showTitle = setupTitle($('home'), $('home-village'), $('glints'));
const music = setupMusic($('party-audio'), $('music-mute'), $('music-volume'), $('music-status'), $('music-song'));
let settings, renderFinale, changeSettings = false;
$('player-count').textContent = `0 / ${MAX_PLAYERS}`;
$('game-count').textContent = `${GAME_CHOICES.length} minigames`;
if (import.meta.env.DEV) {
  document.querySelector('.site-footer').insertAdjacentHTML('beforebegin', '<details id="diagnostics" hidden><summary>Local diagnostics <span id="diagnostic-summary"></span></summary><div class="diagnostic-content"><output id="diagnostic-values"></output><button id="simulate-drop" class="secondary">Test a 3-second connection drop</button><p>Development tools. Scores and floor hazards keep running while disconnected.</p></div></details>');
}
let session, controls, game, loadingGame, choices;
const outRoles = { fuse: 'Casting gusts', ferry: 'Placing ghosts', heist: 'Turning mirrors', sender: 'Awaiting revival',
  stack: 'Building crew', echo: 'Ghost keeper',
  patch: 'Choosing patterns', safari: 'Calling wildlife' };
const stageLabels = { winding: 'WINDING', swing: 'DROP WINDOW', settle: 'LANDING', listen: 'WATCH',
  recall: 'REPEAT', reveal: 'REVEAL', flight: 'IN FLIGHT',
  descend: 'DIVE TIME', danger: 'BITE IN', splash: 'REST', turn: 'SECONDS LEFT' };
let lastRoster = '';
let clockOffset = 0;
const invitationCode = new URL(location.href).searchParams.get('room')?.toUpperCase() || '';
if (/^[A-Z]{6}$/.test(invitationCode)) {
  $('room-code').value = invitationCode;
  // Put the invited action first visually and in the keyboard tab order.
  $('join-form').append($('join-divider'), $('create-party'));
  $('join-divider').textContent = 'or start a new party';
  $('join-party').className = 'primary';
  $('create-party').className = 'secondary full';
}
try { $('nickname').value = localStorage.getItem('kottabos.nickname') || ''; } catch { /* Optional convenience. */ }

function gameIcon(id) {
  const icon = document.createElement('span');
  icon.className = 'icon icon-' + id;
  icon.setAttribute('aria-hidden', 'true');
  return icon;
}

// Keep the ballot and handbook in the same order.
for (const [category, group] of Object.entries(GAME_CATEGORIES).reverse()) {
  const games = Object.entries(group);
  const section = document.createElement('section');
  const heading = document.createElement('h3');
  heading.textContent = `${category} (${games.length})`;
  section.append(heading);
  const ballot = document.createElement('section');
  ballot.className = 'vote-group';
  ballot.dataset.pool = isCoop(games[0][0]) ? 'coop' : 'competitive';
  const title = document.createElement('h2');
  title.textContent = category;
  const options = document.createElement('div');
  options.className = 'vote-options';
  options.setAttribute('role', 'group');
  options.setAttribute('aria-label', category);
  ballot.append(title, options);
  for (const [id, name] of games) {
    const entry = document.createElement('details');
    const summary = document.createElement('summary');
    summary.append(gameIcon(id), name);
    const body = document.createElement('div');
    body.dataset.guide = id;
    entry.append(summary, body);
    section.append(entry);

    const button = document.createElement('button');
    button.className = 'secondary';
    button.dataset.choice = id;
    const label = document.createElement('span');
    label.textContent = name;
    button.append(gameIcon(id), label, document.createElement('small'));
    button.onclick = () => session.send('vote', { phase: 'gameVote', round: session.state.round, choice: id });
    options.append(button);
  }
  $('game-list').append(section);
  $('vote-options').append(ballot);
}
let voteButtons = [];

// Previewing a device in the handbook never changes how you play.
function previewGuides(device) {
  for (const mode of ['keyboard', 'touch', 'gamepad']) {
    $('guide-' + mode).setAttribute('aria-pressed', String(device === mode));
  }
  $('gamepad-help').hidden = device !== 'gamepad';
  for (const body of $('game-list').querySelectorAll('[data-guide]')) {
    renderGuide(body, body.dataset.guide, device, true);
  }
}
$('games-panel').addEventListener('beforetoggle', event => {
  if (event.newState === 'open') previewGuides(controls.device);
});
for (const mode of ['keyboard', 'touch', 'gamepad']) $('guide-' + mode).onclick = () => previewGuides(mode);

// Each category can have a different column count. Move to the closest
// button in the adjacent visible row, including across category boundaries.
function adjacentVoteRow(current, direction) {
  const origin = current.getBoundingClientRect();
  const x = origin.left + origin.width / 2;
  let next = current, rowDistance = Infinity, offset = Infinity;
  for (const button of voteButtons) {
    const rect = button.getBoundingClientRect();
    const dy = (rect.top - origin.top) * direction;
    if (dy <= 0 || dy > rowDistance) continue;
    const dx = Math.abs(rect.left + rect.width / 2 - x);
    if (dy === rowDistance && dx >= offset) continue;
    next = button;
    rowDistance = dy;
    offset = dx;
  }
  return next;
}

function onPadButton(pressed) {
  const { phase, gameId } = session.state;
  const host = controls.me.id === session.state.hostId;
  if (phase === 'final') return finalPad(pressed, session.state, host);
  if (phase === 'lobby') settings.pad(pressed);
  if (host && (pressed.has(9) && phase !== 'lobby' && phase !== 'leaderboard' || pressed.has(3) && phase === 'leaderboard')) {
    $('end-confirm').returnValue = '';
    $('end-confirm').showModal();
    return;
  }
  if (phase === 'gameVote') {
    const current = $('vote-options').querySelector('button:focus') || voteButtons[0];
    const index = Array.prototype.indexOf.call(voteButtons, current);
    const step = pressed.has(14) ? -1 : pressed.has(15) ? 1 : 0;
    const next = pressed.has(12) ? adjacentVoteRow(current, -1) : pressed.has(13) ? adjacentVoteRow(current, 1)
      : voteButtons[index + step] ?? current;
    next.focus();
    if (pressed.has(0)) next.click();
    return;
  }
  if (phase === 'intro' && pressed.has(0)) $('skip-intro').click();
  if (phase === 'playing') {
    if (gameId === 'maze' && pressed.has(8) && !$('give-up').hidden) $('give-up').click();
    else choices.gamepad(pressed);
  }
  if (pressed.has(9) && controls.me.id === session.state.hostId) {
    if (phase === 'lobby') $('start-button').click();
    if (phase === 'leaderboard') $('continue-session').click();
  }
}

// Each color has its own column. CSS selects a pose by changing rows.
function setCharacter(target, color) {
  const seat = PLAYER_COLORS.indexOf(color);
  target.style.setProperty('--player-color', color);
  target.style.setProperty('--portrait', seat * 100 / (PLAYER_COLORS.length - 1) + '%');
}

function notice(message) {
  $('notice').textContent = message;
  $('notice').hidden = !message;
}

function renderStatus(connection, message) {
  $('connection-status').textContent = message;
  $('connection-status').dataset.state = connection;
  const busy = ['joining', 'reconnecting'].includes(connection);
  $('create-party').disabled = busy;
  $('join-party').disabled = busy;
  $('cancel-recovery').hidden = !busy || Boolean(session?.state);
  $('cancel-recovery').textContent = connection === 'joining' ? 'Cancel connecting' : 'Cancel rejoining';
  if (connection !== 'connected') controls?.clear();
  if (session?.state) render(session.state);
}

async function ensureGame() {
  if (game || loadingGame) return;
  const loadingRoom = session.room;
  loadingGame = import('./game.js').then(({ createGame }) => {
    if (session.state) game = createGame(session, controls, $('runner-cue'), $('rope-action'), music.playJumpCue);
  }).catch(() => {
    // A late import failure must not replace a leave, ended-session or recovery notice.
    if (session.room === loadingRoom && session.state && session.connection === 'connected') {
      notice('The game renderer could not load. Refresh once; your reserved identity will rejoin automatically.');
    }
  })
    .finally(() => { loadingGame = null; });
}

function reset({ clearInvite }) {
  $('invitation-feedback').textContent = '';
  if (clearInvite) {
    $('room-code').value = '';
    $('join-form').append($('create-party'), $('join-divider'), document.querySelector('.join-row'));
    $('join-divider').textContent = 'or join with a code';
    $('join-party').className = 'secondary';
    $('create-party').className = 'primary full';
    const url = new URL(location.href);
    if (url.searchParams.has('room')) {
      url.searchParams.delete('room');
      history.replaceState(history.state, '', url);
    }
  }
  music.setRound(null);
  $('stop-button').hidden = true;
  $('disband-confirm').close();
  $('end-confirm').close();
  changeSettings = false;
  $('manage-panel').hidePopover();
  $('music-panel').hidePopover();
  $('music-button').hidden = true;
  $('manage-party').hidden = true;
  $('color-choice').removeAttribute('data-locked');
  controls?.clear();
  game?.destroy();
  game = null;
  showTitle(true);
  $('party').hidden = true;
  delete $('party').dataset.phase;
  $('results-panel').hidden = true;
  $('leave-button').hidden = true;
  document.body.classList.remove('is-playing', 'in-session');
  lastRoster = '';
}

function renderRoster(state) {
  const players = Object.values(state.players);
  $('party').dataset.phase = state.phase;
  // Do not replace buttons or roster nodes for every movement patch.
  const key = JSON.stringify(players.map(({ id, name, color, connected, score, alive, participating, roundPoints, sessionPoints, ropeDings, hits }) =>
    [id, name, color, connected, score, alive, participating, roundPoints, sessionPoints, ropeDings, hits])) + state.gameId + state.hostId + state.phase + session.playerId;
  if (key === lastRoster) return;
  lastRoster = key;
  const rows = players.map((player) => {
    const row = document.createElement('li');
    row.className = 'player-row';
    row.dataset.playerId = player.id;
    row.classList.toggle('local-player', player.id === session.playerId);
    const avatar = document.createElement('span');
    avatar.className = 'avatar';
    setCharacter(avatar, player.color);
    avatar.setAttribute('role', 'img');
    avatar.setAttribute('aria-label', `${colorNames[PLAYER_COLORS.indexOf(player.color)]} adventurer`);
    const info = document.createElement('div');
    info.className = 'player-info';
    const name = document.createElement('div');
    name.className = 'player-name';
    name.textContent = player.name + (player.id === session.playerId ? ' (you)' : '');
    const status = document.createElement('div');
    status.className = 'player-state';
    status.textContent = !player.connected ? 'RECONNECTING · SEAT HELD' : ['lobby', 'gameVote'].includes(state.phase) ? 'IN THE PARTY'
      : !player.participating ? 'SPECTATING · NEXT ROUND' : player.alive ? 'STILL STANDING' : 'ELIMINATED · SPECTATING';
    if (player.connected && player.participating && state.gameId === 'maze' && inFieldGame(state)) {
      status.textContent = player.alive ? 'RACING' : player.finishedAtMs >= 0 ? 'FINISHED' : 'GAVE UP';
      if (throwingRocks(state, player)) status.textContent += ' · THROWING ROCKS';
    } else if (player.connected && throwingRocks(state, player)) status.textContent = 'ELIMINATED · THROWING ROCKS';
    if (player.connected && player.participating && !player.alive && state.phase === 'playing' && outRoles[state.gameId]) {
      status.textContent = outRoles[state.gameId].toUpperCase();
    }
    if (inRopeArena(state) && player.connected && player.participating) {
      status.textContent = player.alive ? `JUMPING · ${player.ropeDings}/${STRIKES_OUT} DINGS` : 'BOOSTING THE WHEEL';
    }
    if (inArcade(state) && player.connected && player.participating) {
      status.textContent = player.alive ? state.gameId === 'runner' ? `RUNNING · ${player.hits}/3 DINGS` : 'IN THE GAME'
        : (state.gameId === 'runner' ? 'AIMING A RETICLE' : 'ELIMINATED · SPECTATING');
    }
    if (player.id === state.hostId) status.textContent += ' · HOST';
    if (state.sessionRound && state.phase !== 'lobby') status.textContent += ` · ${player.sessionPoints} SESSION PTS`;
    info.append(name, status);
    const score = document.createElement('div');
    score.className = 'player-score';
    score.textContent = player.score;
    const units = document.createElement('small');
    units.textContent = 'PTS';
    score.append(units);
    row.append(avatar, info, score);
    return row;
  });
  $('players-list').replaceChildren(...rows);
  $('kick-list').replaceChildren(...players.filter(p => p.id !== session.playerId).map(p => {
    const row = document.createElement('li');
    const name = document.createElement('span');
    name.textContent = p.name + (p.connected ? '' : ' (reserved)');
    const kick = document.createElement('button');
    kick.className = 'secondary';
    kick.textContent = 'Kick';
    kick.setAttribute('aria-label', `Kick ${p.name}`);
    kick.onclick = () => session.send('kick', p.id);
    row.append(name, kick);
    return row;
  }));
  $('player-count').textContent = `${players.length} / ${MAX_PLAYERS}`;
  const intermission = state.phase === 'leaderboard';
  const leaderboard = intermission || state.phase === 'final';
  if (state.phase === 'results') {
    const coop = isCoop(state.gameId);
    $('results-panel').classList.toggle('coop', coop);
    $('standings').closest('table').hidden = coop;
    $('team-results').hidden = !coop;
    if (coop) {
      $('team-results').replaceChildren(...state.standings.map(entry => {
        const member = document.createElement('li');
        member.dataset.winner = String(state.winnerIds.includes(entry.id));
        const portrait = document.createElement('span');
        portrait.className = 'avatar';
        setCharacter(portrait, entry.color);
        const award = document.createElement('small');
        award.textContent = entry.points ? '+' + entry.points : entry.outcome;
        member.append(portrait, entry.name, award);
        return member;
      }));
      return;
    }
  }
  if (leaderboard || state.phase === 'results') {
    const table = leaderboard ? $('final-standings') : $('standings');
    table.replaceChildren(...state.standings.map((entry, index) => {
      const row = document.createElement('tr');
      row.style.setProperty('--delay', Math.min(12, index) * 55 + 'ms');
      row.dataset.winner = String(leaderboard ? state.session.completedRounds > 0 && entry.place === 1 : state.winnerIds.includes(entry.id));
      const values = [entry.place, entry.name];
      if (intermission) values.push('+' + entry.gained);
      if (!leaderboard) values.push(entry.outcome);
      values.push(leaderboard ? entry.points : '+' + entry.points);
      for (const value of values) {
        const cell = document.createElement('td');
        cell.textContent = value;
        if (row.cells.length === 1 && entry.color) {
          cell.dataset.portrait = '';
          setCharacter(cell, entry.color);
          if (entry.movement) {
            const shift = document.createElement('small');
            const up = entry.movement > 0;
            shift.className = up ? 'place-shift' : 'place-shift down';
            shift.textContent = (up ? '▲' : '▼') + Math.abs(entry.movement);
            shift.title = 'Session rank ' + (up ? 'up ' : 'down ') + Math.abs(entry.movement) + ' since last round';
            shift.setAttribute('aria-label', shift.title);
            cell.append(shift);
          }
          if (intermission && entry.id === session.playerId) {
            const you = document.createElement('small');
            you.className = 'you-tag';
            you.textContent = 'You';
            cell.append(you);
          }
        }
        row.append(cell);
      }
      return row;
    }));
  }
}

function renderOptions(state, me, host, online) {
  settings.render({ ...state.session, phase: state.phase, skipIntros: state.skipIntros, gameSelection: state.gameSelection }, host, online, controls.usingPad);
  const chooseColor = canChooseColor(state.phase);
  const slot = state.phase === 'lobby' ? $('lobby-color-slot') : $('vote-color-slot');
  if ($('lobby-settings').parentElement !== slot) slot.append($('lobby-settings'));
  $('lobby-settings').hidden = !chooseColor;
  if (chooseColor && me) {
    const select = $('color-choice');
    const taken = new Set(Object.values(state.players).filter(p => p.id !== me.id).map(p => p.color));
    for (const option of select.options) option.disabled = taken.has(option.value);
    if (select.dataset.locked !== me.color || taken.has(select.value)) select.value = me.color;
    select.dataset.locked = me.color;
    select.disabled = !online;
    setCharacter($('color-preview'), select.value);
    const locked = select.value === me.color;
    $('lock-color').disabled = locked || !online;
    $('lock-color').textContent = locked ? 'Locked in' : 'Lock in';
  }
  $('skip-setting').checked = state.skipIntros;
  $('skip-setting').disabled = !online || !host;
  $('skip-all').hidden = !host;
  $('skip-all').disabled = !online;
  $('manage-party').hidden = !host;
  $('manage-party').disabled = !online;
  if (!online || !host) $('manage-panel').hidePopover();
  const vote = state.phase === 'gameVote';
  $('vote-panel').hidden = !vote;
  if (!vote) return;
  if ($('vote-options').dataset.pool !== state.session.gamePool) {
    $('vote-options').dataset.pool = state.session.gamePool;
    for (const group of $('vote-options').children) {
      group.hidden = state.session.gamePool !== 'all' && group.dataset.pool !== state.session.gamePool;
    }
    voteButtons = [...$('vote-options').querySelectorAll('.vote-group:not([hidden]) button')];
  }
  const hint = controls.usingPad ? 'D-pad to choose · A to vote' + (state.phaseEndsAt ? '' : ' · First vote wins') : state.phaseEndsAt
    ? 'Change your vote until time runs out. With no votes, the party pauses.'
    : 'Take a break or pick a game. The first vote starts the next round.';
  if ($('vote-hint').textContent !== hint) $('vote-hint').textContent = hint;
  for (const button of voteButtons) {
    const choice = button.dataset.choice;
    const count = Object.values(state.players).filter(p => p.vote === choice).length;
    const total = count === 1 ? '1 vote' : count + ' votes';
    if (button.lastElementChild.textContent !== total) {
      button.lastElementChild.textContent = total;
      button.lastElementChild.dataset.count = count;
    }
    button.setAttribute('aria-pressed', String(me?.vote === choice));
    button.disabled = !online;
  }
  if (controls.usingPad && !$('vote-options').contains(document.activeElement) && !document.querySelector(':is(dialog[open], :popover-open)')) {
    ($('vote-options').querySelector('[aria-pressed=true]') || voteButtons[0]).focus({ preventScroll: true });
  }
}

function renderControls(state, me, online) {
  $('party').classList.toggle('walk-actions', ['moving', 'pantry', 'flock', 'sender'].includes(state.gameId));
  const pad = controls.usingPad;
  choices.render(state, me, pad);
  const touch = controls.touchEnabled;
  $('party').classList.toggle('gusting', state.gameId === 'fuse' && state.phase === 'playing' && me?.participating && !me.alive);
  const rope = inRopeArena(state);
  const arcade = inArcade(state);
  const pattern = state.gameId === 'pattern' && ['intro', 'countdown', 'playing', 'results'].includes(state.phase);
  $('finish-shape').hidden = !pattern || state.phase !== 'playing' || !me?.participating || me.traceDone;
  $('finish-shape').textContent = pad ? 'A · Finish shape' : 'Finish shape';
  $('finish-shape').disabled = !online;
  $('give-up').hidden = state.gameId !== 'maze' || state.phase !== 'playing' || !me?.participating || !me.alive;
  $('give-up').disabled = !online;
  $('give-up').textContent = pad ? 'View · Give up' : 'Give up';
  $('duck-action').hidden = true;
  const aiming = throwingRocks(state, me);
  $('party').classList.toggle('aiming', Boolean(aiming));
  $('rock-hud').hidden = !aiming;
  if (aiming) {
    $('rock-result').textContent = state.gameId === 'maze' ? fieldStatus(state, me) + ' ·' : '';
    const wait = me.rockReadyMs - state.roundElapsedMs;
    const text = wait > 0 ? `Rock in ${(Math.ceil(wait / 100) / 10).toFixed(1)}s` : 'Rock ready';
    if ($('rock-status').textContent !== text) $('rock-status').textContent = text;
    const status = wait > 0 ? 'Rock recharging' : 'Rock ready';
    if ($('rock-availability').textContent !== status) $('rock-availability').textContent = status;
    $('party').dataset.game = state.gameId;
    $('rope-controls').hidden = $('rope-hud').hidden = true;
    const hint = pad ? 'Aim with the left stick or D-pad. Press A to throw.' : touch ? 'Tap the board to throw a rock.' : 'Click the board, or aim with arrows and press Enter.';
    $('rock-hint').textContent = hint;
    $('game-container').setAttribute('aria-label', hint);
    return;
  }
  $('game-container').setAttribute('aria-label', state.phase === 'lobby'
    ? state.mapName + (pad ? '. Move with the left stick or D-pad. ' : touch ? '. Drag the joystick to move. ' : '. Move with WASD or arrow keys. ') + lobbyGuide(state, true)
    : MINIGAMES[state.gameId] + '. ' + guideDescription(state.gameId, controls.device));
  if (pattern) {
    $('party').dataset.game = 'pattern';
    $('rope-controls').hidden = true;
    $('rope-hud').hidden = false;
    const shape = 'Shape ' + (state.patternIndex + 1) + ' of ' + state.patterns.length + ' · ' + state.patterns[state.patternIndex];
    const submitted = Object.values(state.players).filter(p => p.participating && p.traceDone).length;
    const players = Object.values(state.players).filter(p => p.participating).length;
    $('rope-hud').textContent = shape + (!me?.participating ? ' · Spectating' : me.traceDone
      ? ' · Submitted (' + submitted + '/' + players + ')' : '');
    return;
  }
  const field = inFieldGame(state);
  if (field || state.gameId === 'platform') {
    const id = state.gameId;
    $('party').dataset.game = id;
    const canPunch = isPunchGame(id) && me?.participating && me.alive && ['countdown', 'playing'].includes(state.phase);
    $('rope-controls').hidden = !canPunch;
    if (canPunch) {
      const button = $('rope-action');
      button.dataset.action = 'punch';
      const wait = me.actionAtMs + PUNCH_COOLDOWN_MS - state.roundElapsedMs;
      button.disabled = !online || !punchAction(state, me);
      button.textContent = controls.stunned ? 'Stunned!' : wait > 0 ? 'Punch · ' + (Math.ceil(wait / 100) / 10).toFixed(1) + 's'
        : pad ? 'A · Punch' : touch ? 'Punch' : 'Punch · Space';
      $('rope-hint').textContent = 'Stun the nearest rival in reach.';
    }
    $('rope-hud').hidden = !field;
    if (field) $('rope-hud').textContent = fieldStatus(state, me, session, pad);
    return;
  }
  if (arcade) { renderArcade(state, me, online); return; }
  const brink = state.gameId === 'brink' && state.phase !== 'lobby';
  $('party').dataset.game = rope ? 'rope' : brink ? 'brink' : 'platform';
  $('rope-controls').hidden = !rope || !['countdown', 'playing'].includes(state.phase);
  $('rope-hud').hidden = !rope && !brink;
  if (brink) {
    const survivors = Object.values(state.players).filter(player => player.participating && player.alive).length;
    $('rope-hud').textContent = `${survivors} still standing · Bump rivals over the edge`;
  }
  if (!rope) return;
  const pulling = me?.participating && !me.alive;
  const pulled = pulling && me.pulledSwing === state.ropeSwing;
  const button = $('rope-action');
  button.dataset.action = pulling ? 'pull' : 'jump';
  button.textContent = pulled ? 'Boosted!' : pulling ? 'Boost' : 'Jump';
  button.disabled = !online || !me?.participating || state.phase !== 'playing' || pulled;
  $('rope-hint').textContent = !me?.participating ? 'You join on the next round.'
    : pulling ? (pad ? 'Press A' : touch ? 'Tap Boost' : 'Press Space') + ' once per pass to speed up the wheel.'
    : 'When JUMP! lights up, ' + (pad ? 'press A once.' : touch ? 'tap Jump once.' : 'press Space once.');
  $('rope-hud').textContent = [`Point ${state.ropeSwing}`, me?.participating ? `${me.ropeDings}/${STRIKES_OUT} dings` : 'Spectating',
    `${state.ropePulls} ${state.ropePulls === 1 ? 'boost' : 'boosts'}`].join(' · ');
}

function renderArcade(state, me, online) {
  const id = state.gameId;
  const touch = controls.touchEnabled;
  const pad = controls.usingPad;
  $('party').dataset.game = id;
  const active = ['playing', 'countdown'].includes(state.phase);
  $('rope-controls').hidden = !active;
  const button = $('rope-action');
  const secondary = $('duck-action');
  button.dataset.action = id;
  if (id === 'rocket') {
    const fueling = state.gameStage === 'fueling';
    const side = nextFuelSide(me?.charge || 0);
    button.textContent = pad ? 'A' : touch ? 'Left' : 'Left · A';
    secondary.textContent = pad ? 'B' : touch ? 'Right' : 'Right · D';
    const next = side === 'left' ? button : secondary;
    secondary.hidden = false;
    button.disabled = secondary.disabled = !online || !me?.participating || state.phase !== 'playing' || !fueling;
    button.dataset.next = String(!button.disabled && next === button);
    secondary.dataset.next = String(!secondary.disabled && next === secondary);
    $('rope-hint').textContent = !me?.participating ? 'You join on the next round.'
      : !fueling ? 'Watch your rocket fly.' : pad ? 'Alternate A and B.' : touch ? 'Tap Left and Right in turn.' : 'Alternate A and D.';
    $('rope-hud').hidden = false;
    $('rope-hud').textContent = !me?.participating ? 'Spectating' : fueling
      ? me.charge + ' fuel · Next ' + (pad ? next.textContent : side) : me.distance + ' m · ' + me.charge + ' fuel';
    return;
  }
  secondary.textContent = pad ? 'B · Duck' : 'Duck';
  $('duck-action').hidden = id !== 'runner' || !me?.alive;
  $('duck-action').disabled = !online || !me?.participating || state.phase !== 'playing';
  const labels = { windup: state.gameStage === 'winding' ? 'Wind!' : 'Racing…', runner: me?.alive ? 'Jump' : 'Speed up' };
  button.textContent = (pad ? 'A · ' : '') + labels[id];
  button.disabled = !online || !me?.participating || state.phase !== 'playing' || id === 'windup' && state.gameStage !== 'winding';
  $('rope-hint').textContent = !me?.participating ? 'You join on the next round.'
    : id === 'windup' ? state.gameStage === 'winding' ? pad ? 'Press A repeatedly to wind.' : (touch ? 'Tap' : 'Click') + ' Wind! Only the button counts.' : 'Watch your toy race.'
      : pad ? me.alive ? 'A jumps · B ducks' : 'Aim with the left stick and press A.'
      : me.alive ? (touch ? 'Tap Jump or Duck in the bright zone.' : '↑ / W jumps · ↓ / S ducks · Space does nothing')
        : touch ? 'Aim with the joystick and tap Speed up.' : 'Aim with WASD or arrows and press Enter.';
  $('rope-hud').hidden = false;
  const reloadMs = me?.actionAtMs + SPEED_SHOT_MS - state.roundElapsedMs;
  $('rope-hud').textContent = !me?.participating ? 'Spectating' : id === 'windup' ? `${me.charge} winds · ${me.distance} cm`
    : me.alive ? `${me.hits}/3 dings · ${me.runSpeed > 1 ? me.runSpeed + '× speed!' : 'Watch the bright timing zone'}`
      : reloadMs > 0 ? `Reloading · ${(Math.ceil(reloadMs / 100) / 10).toFixed(1)}s` : 'Ready · +0.5× speed per hit';
}

function render(state) {
  const changedPhase = $('party').dataset.phase !== state.phase;
  showTitle(false);
  $('party').hidden = false;
  $('party').classList.toggle('gamepad', controls.usingPad);
  $('leave-button').hidden = false;
  $('music-button').hidden = false;
  music.setRound(state, session.playerId);
  document.body.classList.toggle('in-session', state.phase !== 'lobby');
  const gallery = state.gameId === 'pattern' && state.phase === 'playing' && state.gameStage === 'gallery';
  document.body.classList.toggle('is-playing', ['countdown', 'playing'].includes(state.phase) && !gallery);
  $('party').classList.toggle('showing-gallery', gallery);
  ensureGame();
  const me = state.players[session.playerId];
  const host = me?.id === state.hostId;
  const online = session.connection === 'connected';
  const players = Object.values(state.players);
  $('party-code').textContent = state.code;
  $('host-label').textContent = `Host: ${state.players[state.hostId]?.name || 'waiting for a player'}`;
  $('invite-link').value = `${location.origin}/?room=${state.code}`;
  $('room-code').value = state.code;
  renderOptions(state, me, host, online);
  renderControls(state, me, online);
  const next = ['gameVote', 'waiting'].includes(state.phase);
  const number = next ? state.session.completedRounds + 1 : state.sessionRound;
  const format = SESSION_FORMATS[state.session.sessionFormat];
  const last = number === format.rounds && format.rounds > 0 && state.phase !== 'final';
  const progress = 'Round ' + number + (format.rounds ? ' of ' + format.rounds : '');
  const wins = state.session.gamePool === 'coop' ? ' · ' + state.session.teamWins + ' team ' + (state.session.teamWins === 1 ? 'win' : 'wins') : '';
  $('party').dataset.pool = state.session.gamePool;
  $('party').classList.toggle('last-round', last);
  for (const label of document.querySelectorAll('.last-call')) label.hidden = !last || !['intro', 'countdown'].includes(state.phase);
  const intermission = state.phase === 'leaderboard';
  if (state.phase === 'lobby') {
    $('round-label').textContent = state.mapName === 'Village' ? 'Free play' : state.mapName;
    const guide = lobbyGuide(state);
    if (guide !== villageGuide.textContent) villageGuide.textContent = guide;
  } else if (intermission) $('round-label').textContent = 'After round ' + number + (format.rounds ? ' of ' + format.rounds : '') + wins;
  else if (state.phase === 'final') $('round-label').textContent = format.name + ' · ' + number + (number === 1 ? ' round' : ' rounds');
  else $('round-label').textContent = progress + wins + (next || state.session.gamePool === 'coop' ? '' : ' · ' + state.mapName);
  $('phase-label').textContent = { lobby: 'Party lobby', gameVote: 'Game vote', intro: 'How to play',
    waiting: 'Waiting for players', countdown: MINIGAMES[state.gameId], playing: MINIGAMES[state.gameId],
    results: 'Round results', leaderboard: 'Leaderboard', final: 'Final leaderboard' }[state.phase];
  $('phase-label').dataset.phase = state.phase;
  if (last && state.phase === 'gameVote') $('phase-label').textContent = 'Final round vote';
  if (state.session.gamePool === 'coop' && (intermission || state.phase === 'final')) {
    $('phase-label').textContent = intermission ? 'Team break' : 'Team results';
  }
  if (gallery) $('phase-label').textContent = 'Shape results';
  $('start-button').hidden = !host || state.phase !== 'lobby';
  $('start-button').textContent = controls.usingPad ? 'Start · Begin session' : 'Begin session';
  const connected = players.filter((player) => player.connected);
  $('start-button').disabled = !online || connected.length < 2;
  const final = state.phase === 'final';
  $('stop-button').hidden = !host || state.phase === 'lobby' || final;
  $('final-panel').hidden = !final && !intermission;
  $('break-actions').hidden = $('gained-label').hidden = !intermission;
  $('continue-session').hidden = !intermission || !host;
  $('continue-session').disabled = !online;
  if (changedPhase && (intermission || final)) {
    $('score-caption').textContent = final ? 'Final session scores' : `Session scores after round ${state.sessionRound}`;
    $('break-hint').textContent = state.gameSelection === 'vote' ? 'Voting opens when the timer ends.'
      : `Round ${state.sessionRound + 1} starts automatically · ${GAME_SELECTION[state.gameSelection]}`;
  }
  renderFinale(state, host, online, controls.usingPad, connected.length);
  $('return-lobby').disabled = $('disband').disabled = !online;
  if (!final || !host || !online) $('disband-confirm').close();
  if (final || !host || !online || state.phase === 'lobby') $('end-confirm').close();
  $('stop-button').disabled = !online;
  $('lobby-hint').textContent = !online ? 'Reconnecting automatically.' : connected.length < 2
    ? 'Share the link or code with at least one friend.' : host ? '' : 'The host starts the session.';
  $('results-panel').hidden = state.phase !== 'results';
  $('result-text').textContent = state.resultText;
  renderPatternGallery(state);
  $('intro-panel').hidden = state.phase !== 'intro';
  if (state.phase === 'intro') {
    const intro = $('intro-help');
    if (intro.dataset.game !== state.gameId || intro.dataset.device !== controls.device) {
      $('intro-title').replaceChildren(gameIcon(state.gameId), MINIGAMES[state.gameId]);
      renderGuide(intro, state.gameId, controls.device);
      intro.dataset.game = state.gameId;
      intro.dataset.device = controls.device;
    }
    const votes = connected.filter(p => p.vote === 'skip').length;
    $('skip-intro').textContent = (me?.vote === 'skip' ? 'Voted to skip' : controls.usingPad ? 'A · Vote to skip' : 'Vote to skip') + ' (' + votes + '/' + (Math.floor(connected.length / 2) + 1) + ')';
    $('skip-intro').disabled = !online || me?.vote === 'skip';
  }
  $('player-mode').textContent = me?.participating && !me.alive ? outRoles[state.gameId] || 'Spectating'
    : state.phase === 'playing' && !me?.participating ? 'Playing next round'
      : state.gameId === 'ferry' ? 'Choose a boat' : 'Keep moving';
  if (import.meta.env.DEV) $('simulate-drop').disabled = !online;
  renderRoster(state);
  renderClock();
  if (changedPhase) window.scrollTo(0, 0);
  if (changeSettings && state.phase === 'lobby') {
    changeSettings = false;
    settings.focus();
  }
}

function renderClock() {
  const state = session?.state;
  if (!state) return;
  const seconds = Math.max(0, Math.ceil((state.phaseEndsAt - (Date.now() + clockOffset)) / 1000));
  const survivors = Object.values(state.players).filter((player) => player.participating && player.alive).length;
  const timed = (inArcade(state) || inFieldGame(state) || state.gameId === 'pattern') && state.phase === 'playing';
  const me = state.players[session.playerId];
  const cue = $('runner-cue');
  const brink = state.gameId === 'brink' && state.phase === 'playing' ? brinkBounds(state.roundElapsedMs) : null;
  const deadline = state.gameId === 'heist' || isCoop(state.gameId) ? state.gameEndsMs : state.stageEndsMs;
  const remaining = Math.max(0, Math.ceil((deadline - state.roundElapsedMs) / 1000));
  $('timer-value').classList.toggle('urgent', Boolean(brink?.warning || brink?.closing ||
    timed && (state.gameId === 'fuse' && remaining <= 2 || isCoop(state.gameId) && remaining <= 10 || state.gameStage === 'danger')));
  const paused = state.phase === 'gameVote' && state.phaseEndsAt === 0;
  $('timer-value').classList.toggle('paused', paused);
  if (paused) {
    $('timer-value').textContent = 'PAUSED';
    $('timer-label').textContent = 'FIRST VOTE WINS';
  } else if (state.phase === 'leaderboard') {
    $('timer-value').textContent = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
    $('timer-label').textContent = state.gameSelection === 'vote' ? 'VOTING IN' : 'NEXT ROUND IN';
  } else if (brink) {
    $('timer-value').textContent = brink.closing ? '→ ←' : Math.ceil(brink.remainingMs / 1000) + 's';
    $('timer-label').textContent = brink.closing ? 'CLOSING' : 'EDGE MOVES IN';
  } else if (timed) {
    const warning = state.gameId === 'dive' && state.gameStage === 'danger';
    $('timer-value').textContent = warning ? (Math.ceil((state.dive.biteAt - state.roundElapsedMs) / 100) / 10).toFixed(1)
      : String(remaining);
    $('timer-label').textContent = state.gameId === 'fuse' ? 'FUSE POPS IN'
      : state.gameId === 'ghosts' ? 'MIDNIGHT IN'
      : state.gameId === 'ferry' ? (state.gameStage === 'boarding' ? 'BELL IN' : 'REVEAL')
        : stageLabels[state.gameStage] || 'SECONDS LEFT';
  } else if (state.phase === 'playing') {
    $('timer-value').textContent = String(survivors).padStart(2, '0');
    $('timer-label').textContent = 'STILL STANDING';
  } else {
    $('timer-value').textContent = state.phaseEndsAt ? String(seconds).padStart(2, '0') : '—';
    const labels = { countdown: 'STARTING IN', intro: 'COUNTDOWN IN', lobby: 'WAITING FOR HOST',
      results: state.session.completedRounds !== state.sessionRound ? 'RETRY IN' : isLastRound(state) ? 'FESTIVAL IN'
        : state.sessionRound % LEADERBOARD_INTERVAL === 0 ? 'LEADERBOARD IN' : 'NEXT ROUND IN' };
    $('timer-label').textContent = labels[state.phase] || (state.phaseEndsAt ? 'VOTE CLOSES IN' : '');
  }
  if (timed && state.gameId === 'pattern' && state.gameStage === 'gallery') {
    $('timer-label').textContent = state.patternIndex + 1 === state.patterns.length ? 'WINNER IN' : 'NEXT SHAPE IN';
  }
  cue.hidden = state.gameId !== 'runner' || state.phase !== 'playing' || !me?.alive || !me?.participating;
  const team = $('hunt-lives');
  team.hidden = !['ghosts', 'meteors', 'critters', 'railway', 'gap'].includes(state.gameId) ||
    !['playing', 'countdown'].includes(state.phase);
  if (!team.hidden) {
    const { lives } = state.gameId === 'ghosts' ? state.ghosts : state.team;
    const text = lives === 1 ? 'Last team life!' : `${lives} team lives`;
    if (team.textContent !== text) {
      team.textContent = text;
      team.classList.toggle('urgent', lives === 1);
    }
  }
  const banner = $('stage-banner');
  banner.classList.toggle('countdown', state.phase === 'countdown' && session.connection === 'connected');
  banner.hidden = session.connection === 'connected' && (['lobby', 'gameVote', 'results', 'final'].includes(state.phase) ||
    throwingRocks(state, me) || state.phase === 'playing' && (me?.alive ||
      me?.participating && (outRoles[state.gameId] || inRopeArena(state) || state.gameId === 'runner')));
  banner.firstElementChild.textContent = session.connection !== 'connected' ? 'Reconnecting… your spot is reserved'
    : state.phase === 'waiting' ? 'Waiting for two connected players'
      : state.phase === 'countdown' ? Math.max(1, seconds)
        : state.phase === 'results' ? 'One more round?'
          : me?.participating ? 'You fell! Watch the survivors, then try again.' : 'You’re spectating. Join the next round.';
}

async function join(create) {
  notice('');
  if (!$('nickname').reportValidity()) return;
  const name = $('nickname').value.trim();
  const code = $('room-code').value.trim().toUpperCase();
  if (!name || (!create && !/^[A-Z]{6}$/.test(code))) { notice('Enter a nickname and a six-letter party code to join.'); return; }
  try { localStorage.setItem('kottabos.nickname', name); } catch { /* Optional convenience. */ }
  await session.join(name, create ? '' : code);
}

$('retry-tab').addEventListener('click', () => location.reload());
const tabClaim = await claimBrowserTab();
if (tabClaim === 'claimed') {
  setupStats();
  session = new PartySession({
    onRound: recordRound,
    onState: (state) => {
      clockOffset = state.serverTime - Date.now();
      controls.reconcile();
      game?.capture(state);
      render(state);
    },
    onStatus: renderStatus,
    onNotice: notice,
    onReset: reset,
  });
  settings = setupSettings((key, value) => session.send(key, value));
  renderFinale = setupFinale(session);
  controls = new Controls(session, { padMenu: () => settings.padActive, joystick: $('joystick'), toggle: $('touch-toggle'), panel: $('touch-controls'), hint: $('touch-hint'),
    arena: $('game-container'), actionButton: $('rope-action'), secondaryButton: $('duck-action'), onPadButton });
  choices = setupChoices($('number-controls'), session, $('game-container'), music.playFruit);
  PLAYER_COLORS.forEach((color, i) => $('color-choice').add(new Option(colorNames[i], color)));
  $('color-choice').onchange = () => render(session.state);
  $('lock-color').onclick = () => session.send('color', $('color-choice').value);
  $('skip-intro').onclick = () => session.send('vote', { phase: 'intro', round: session.state.round, choice: 'skip' });
  showTitle(true);
  session.status('idle', 'Ready when you are');
  $('create-party').addEventListener('click', () => join(true));
  $('join-form').addEventListener('submit', (event) => { event.preventDefault(); join(false); });
  $('nickname').addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.isComposing && !$('room-code').value.trim()) {
      event.preventDefault();
      $('create-party').click();
    }
  });
  $('skip-setting').onchange = () => session.send('skipIntros', $('skip-setting').checked);
  $('skip-all').onclick = () => session.send('skipIntros', true);
  $('return-lobby').onclick = () => session.send('returnLobby');
  $('change-settings').onclick = () => { changeSettings = session.send('returnLobby'); };
  $('continue-session').onclick = () => session.send('continue', session.state.round);
  $('end-confirm').onclose = () => {
    if ($('end-confirm').returnValue === 'end') session.send('stop');
    $('end-confirm').returnValue = '';
  };
  $('disband').onclick = () => { $('disband-confirm').returnValue = ''; $('disband-confirm').showModal(); };
  $('disband-confirm').onclose = () => {
    if ($('disband-confirm').returnValue === 'disband') session.send('disband');
    $('disband-confirm').returnValue = '';
  };
  $('finish-shape').onclick = () => controls.finishShape();
  $('give-up').onclick = () => {
    const state = session.state;
    if (state?.phase === 'playing' && state.gameId === 'maze' && state.players[session.playerId]?.alive) {
      session.send('action', { action: 'giveUp', round: state.round });
      $('game-container').focus({ preventScroll: true });
    }
  };
  $('start-button').addEventListener('click', () => { notice(''); session.send('start'); });
  $('stop-button').addEventListener('click', () => { notice(''); session.send('stop'); });
  $('leave-button').addEventListener('click', () => session.leave());
  $('cancel-recovery').addEventListener('click', () => session.leave());
  if (import.meta.env.DEV) $('simulate-drop').addEventListener('click', () => session.simulateDrop());
  $('copy-invite').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText($('invite-link').value);
      $('invitation-feedback').textContent = 'Invitation copied. Send it to your friends.';
    } catch {
      $('invite-link').select();
      $('invitation-feedback').textContent = 'Copy the selected link above.';
    }
  });
  setInterval(() => {
    renderClock();
    if (!import.meta.env.DEV) return;
    $('diagnostic-summary').textContent = `${game?.fps || '—'} FPS / ${session.latency} ms RTT`;
    $('diagnostic-values').textContent = `Connection: ${session.connection} · reservation ${session.reconnectionSeconds}s\nSimulation: 30 Hz · updates: 20 Hz · server step ${session.state?.stepMs ?? 0} ms\nPending inputs: ${controls.pending.length} · last correction: ${controls.correction.toFixed(1)} px\nRoom listeners: ${session.listenerCount} · Phaser scenes: ${game?.sceneCount || 0}`;
  }, 100);
  if (import.meta.env.DEV) {
    $('diagnostics').hidden = false;
    Object.defineProperty(window, '__partyDebug', { get: () => ({
      playerId: session.playerId, roomId: session.room?.roomId || session.saved?.roomId || '',
      phase: session.state?.phase, round: session.state?.round, players: Object.values(session.state?.players || {}),
      tiles: session.state?.tiles || [], tileGoneAtMs: session.state?.tileGoneAtMs || [],
      roundElapsedMs: session.state?.roundElapsedMs || 0, connection: session.connection,
      pendingInputs: controls.pending.length, listenerCount: session.listenerCount, sceneCount: game?.sceneCount || 0,
      renderedPositions: game?.renderedPositions || {}, fps: game?.fps || 0, latency: session.latency,
      renderedCharacters: game?.renderedCharacters || {},
      serverStepMs: session.state?.stepMs || 0, gameId: session.state?.gameId,
      entities: session.state?.entities || [], gameStage: session.state?.gameStage,
      ball: session.state?.ball, gateOpen: session.state?.gateOpen, plates: session.state?.plates,
      mapName: session.state?.mapName, waterfallLit: session.state?.waterfallLit,
      pianoNotes: session.state?.pianoNotes, litStars: session.state?.litStars,
      starPortal: session.state?.starPortal, litCaps: session.state?.litCaps,
      rocks: session.state?.rocks || [],
    }) });
  }
  if (session.saved) await session.recover();
} else {
  $('tab-blocked').hidden = false;
  if (tabClaim === 'unsupported') {
    $('tab-blocked-title').textContent = 'A supported browser is needed.';
    $('tab-blocked-message').textContent = !window.isSecureContext
      ? 'Open the HTTPS invitation link to play. Browser identity protection is unavailable on an insecure connection, including an ordinary HTTP address on your local network.'
      : 'This browser could not protect your player identity between tabs. Open the invitation link in an updated Chrome, Edge, or Safari browser with Web Locks available.';
    $('connection-status').textContent = !window.isSecureContext ? 'Secure connection required' : 'Browser capability unavailable';
    $('retry-tab').textContent = 'Check again';
  } else $('connection-status').textContent = 'Another tab is active';
}
