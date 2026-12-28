import { arenaFor } from '../shared/arena.js';
import { choiceButtons, PAD_LABELS } from './gamepad.js';
import { coopControls, shortcuts } from './coop-controls.js';
import { station } from '../shared/critters.js';
import { MINIGAMES } from '../shared/party.js';
import { BOAT_NAMES, ferryAction } from '../shared/ferry.js';
import { heistAction } from '../shared/heist.js';
import { stackAction, stackOptions } from '../shared/stack.js';
import { echoAction, echoOptions, echoTarget } from '../shared/echo.js';
import { diveAction, diveOptions } from '../shared/dive.js';
import { patchAction, patchOptions } from '../shared/patch.js';
import { safariAction, safariOptions } from '../shared/safari.js';

const choices = {
  ...coopControls,
  ferry: { options: () => BOAT_NAMES, action: ferryAction, label: ['Pick a boat', 'Place a ghost'] },
  heist: { options: (_, me) => me.alive ? [] : ['Left', 'Bottom', 'Right'], action: heistAction, label: ['Turn a mirror'] },
  stack: { options: stackOptions, action: stackAction, label: ['Drop a room', 'Choose the next room'] },
  echo: { options: echoOptions, action: echoAction, label: ['Repeat the tune', 'Pick a ghost fruit'] },
  dive: { options: diveOptions, action: diveAction, label: ['Return to the surface'] },
  patch: { options: patchOptions, action: patchAction, label: ['Fit the patch', 'Choose a pattern'] },
  safari: { options: safariOptions, action: safariAction, label: ['Take a photo', 'Call wildlife'] },
};

function pressed(state, me, session) {
  if (state.gameId === 'ferry') return me.alive ? session.ferryChoice ?? -1 : me.ferryBoat;
  if (!me.alive && state.gameId === 'stack') return me.stackVote;
  if (!me.alive && state.gameId === 'patch') return me.patchVote;
}

// One dispatch path for the board, keyboard and HTML controls. The server
// independently checks the same action against the live player and stage.
export function setupChoices(panel, session, arena, playFruit) {
  function action(index, target) {
    const state = session.state;
    if (!state || session.connection !== 'connected') return null;
    const extra = state.gameId === 'echo' ? session.echoAnswer : target;
    return choices[state.gameId]?.action(state, state.players[session.playerId], index, extra);
  }
  function choose(index, target) {
    if (panel.hidden) return;
    const input = action(index, target);
    if (input && session.send('action', input) && input.action === 'echo') playFruit(index);
  }
  function makeButton(index) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'secondary';
    button.onclick = event => {
      choose(index);
      const id = session.state?.gameId;
      if (event.detail && (coopControls[id] || ['ferry', 'echo', 'patch'].includes(id))) button.blur();
    };
    return button;
  }
  window.addEventListener('keydown', event => {
    if (panel.hidden || event.altKey || event.ctrlKey || event.metaKey ||
        event.target.closest?.('input,textarea,select,[contenteditable=true],dialog,[popover]')) return;
    const state = session.state;
    if (!state) return;
    const alive = state.players[session.playerId]?.alive;
    let index = /^[1-4]$/.test(event.key) ? Number(event.key) - 1 : undefined;
    const onButton = event.target.closest?.('button');
    if (index == null && onButton && !panel.contains(onButton)) return;
    if (coopControls[state.gameId] && shortcuts.includes(event.code)) index = shortcuts.indexOf(event.code);
    if (state.gameId === 'critters' && event.code.startsWith('Arrow')) {
      event.preventDefault();
      if (!event.repeat) browse(state, ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].indexOf(event.code));
      return;
    }
    if (panel.childElementCount === 1 && ['Space', 'Enter'].includes(event.code)) index = 0;
    if (alive && state.gameId === 'patch') {
      if (['KeyA', 'ArrowLeft'].includes(event.code)) index = 0;
      if (['KeyD', 'ArrowRight'].includes(event.code)) index = 1;
      if (event.code === 'Enter' && !onButton) index = 2;
    }
    if (index == null || index >= panel.childElementCount) return;
    event.preventDefault();
    if (!event.repeat) choose(index);
  });
  function browse(state, direction) {
    const c = state.critters;
    const d = c.detectives.find(d => d.id === session.playerId);
    const n = c.suspects.length;
    const stride = Math.ceil(n / 2);
    if (d) choose(1, (d.cursor + [1, stride, -1, -stride][direction] + n) % n);
  }
  arena.addEventListener('click', event => {
    const state = session.state, canvas = event.target;
    if (panel.hidden || !state || canvas.tagName !== 'CANVAS') return;
    if (panel.childElementCount === 1) return choose(0);
    if (!['critters', 'echo'].includes(state.gameId)) return;
    const bounds = canvas.getBoundingClientRect(), { width, height } = arenaFor(state);
    const x = (event.clientX - bounds.left) * canvas.width / bounds.width - (canvas.width - width) / 2;
    const y = (event.clientY - bounds.top) * canvas.height / bounds.height - (canvas.height - height) / 2;
    if (state.gameId === 'critters') {
      const crowd = state.critters.suspects;
      const distances = crowd.map((_, i) => {
        const p = station(i, crowd.length, state.roundElapsedMs, state.team.done);
        return Math.hypot(x - p.x, y - p.y);
      });
      const nearest = Math.min(...distances);
      if (nearest < 80) choose(1, distances.indexOf(nearest));
      return;
    }
    const index = echoTarget(state, x, y);
    if (index != null) choose(index);
  });
  function render(state, me, gamepad) {
    const game = choices[state.gameId];
    const active = game && me?.participating && ['countdown', 'playing'].includes(state.phase);
    const labels = active ? game.options(state, me) : [];
    panel.hidden = !labels.length;
    if (panel.hidden) return;
    if (panel.childElementCount !== labels.length) {
      panel.replaceChildren(...labels.map((_, i) => makeButton(i)));
      panel.style.setProperty('--choices', labels.length);
    }
    panel.setAttribute('aria-label', game.label ? (me.alive ? null : game.label[1]) ?? game.label[0] : MINIGAMES[state.gameId]);
    const selection = pressed(state, me, session);
    labels.forEach((name, i) => {
      const button = panel.children[i];
      const label = gamepad ? PAD_LABELS[choiceButtons(state, me)[i]] + ' · ' + name
        : labels.length === 1 ? name : (i + 1) + ' · ' + name;
      if (button.textContent !== label) button.textContent = label;
      button.disabled = !action(i);
      if (selection == null) button.removeAttribute('aria-pressed');
      else button.setAttribute('aria-pressed', String(selection === i));
    });
  }
  return {
    render,
    gamepad(pressed) {
      if (panel.hidden) return;
      const state = session.state;
      const direction = [15, 13, 14, 12].findIndex(key => pressed.has(key));
      if (state.gameId === 'critters' && direction >= 0) return browse(state, direction);
      if (state.gameId === 'gap') {
        // A jump and the next runner's bridge can share a timing window.
        if (pressed.has(0)) choose(0);
        if (pressed.has(1)) choose(1);
        return;
      }
      const index = choiceButtons(state, state.players[session.playerId]).findIndex(key => pressed.has(key));
      if (index >= 0 && index < panel.childElementCount) choose(index);
    },
  };
}
