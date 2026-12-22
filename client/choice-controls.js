import { arenaFor } from '../shared/arena.js';
import { BOAT_NAMES, ferryAction } from '../shared/ferry.js';
import { heistAction } from '../shared/heist.js';
import { stackAction, stackOptions } from '../shared/stack.js';
import { echoAction, echoOptions, echoTarget } from '../shared/echo.js';
import { moonAction, moonOptions } from '../shared/moon.js';
import { diveAction, diveOptions } from '../shared/dive.js';
import { patchAction, patchOptions } from '../shared/patch.js';
import { safariAction, safariOptions } from '../shared/safari.js';
import { pinballAction, pinballOptions } from '../shared/pinball.js';

const choices = {
  ferry: { options: () => BOAT_NAMES, action: ferryAction, label: ['Pick a boat', 'Place a ghost'] },
  heist: { options: (_, me) => me.alive ? [] : ['Left', 'Bottom', 'Right'], action: heistAction, label: ['Turn a mirror'] },
  stack: { options: stackOptions, action: stackAction, label: ['Drop a room', 'Choose the next room'] },
  echo: { options: echoOptions, action: echoAction, label: ['Repeat the tune', 'Pick a ghost fruit'] },
  moon: { options: moonOptions, action: moonAction, label: ['Choose an orbit'] },
  dive: { options: diveOptions, action: diveAction, label: ['Return to the surface', 'Place a pearl'] },
  patch: { options: patchOptions, action: patchAction, label: ['Fit the patch', 'Choose a pattern'] },
  safari: { options: safariOptions, action: safariAction, label: ['Take a photo', 'Call wildlife'] },
  pinball: { options: pinballOptions, action: pinballAction, label: ['Flip', 'Trigger a bumper'] },
};

function pressed(state, me, session) {
  if (state.gameId === 'ferry') return me.alive ? session.ferryChoice ?? -1 : me.ferryBoat;
  if (state.gameId === 'moon') return state.moonOrbit;
  if (!me.alive && state.gameId === 'stack') return me.stackVote;
  if (!me.alive && state.gameId === 'patch') return me.patchVote;
  if (!me.alive && state.gameId === 'dive') return me.diveVote - 3;
}

// One dispatch path for the board, keyboard and HTML controls. The server
// independently checks the same action against the live player and stage.
export function setupChoices(panel, session, arena, playFruit) {
  function action(index) {
    const state = session.state;
    if (!state || session.connection !== 'connected') return null;
    return choices[state.gameId]?.action(state, state.players[session.playerId], index, session.echoAnswer);
  }
  function choose(index) {
    if (panel.hidden) return;
    const input = action(index);
    if (input && session.send('action', input) && input.action === 'echo') playFruit(index);
  }
  function makeButton(index) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'secondary';
    button.onpointerdown = event => {
      if (event.button === 0 && session.state?.gameId === 'pinball') choose(index);
    };
    button.onclick = event => {
      if (!event.detail || session.state?.gameId !== 'pinball') choose(index);
      if (event.detail && ['ferry', 'echo', 'patch'].includes(session.state?.gameId)) button.blur();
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
    if (panel.childElementCount === 1 && ['Space', 'Enter'].includes(event.code)) index = 0;
    if (alive && (state.gameId === 'patch' || state.gameId === 'pinball')) {
      if (['KeyA', 'ArrowLeft'].includes(event.code)) index = 0;
      if (['KeyD', 'ArrowRight'].includes(event.code)) index = 1;
      if (state.gameId === 'patch' && event.code === 'Enter' && !onButton) index = 2;
    }
    if (index == null || index >= panel.childElementCount) return;
    event.preventDefault();
    if (!event.repeat) choose(index);
  });
  arena.addEventListener('click', event => {
    const state = session.state, canvas = event.target;
    if (panel.hidden || !state || canvas.tagName !== 'CANVAS') return;
    if (panel.childElementCount === 1) return choose(0);
    if (state.gameId !== 'echo') return;
    const bounds = canvas.getBoundingClientRect(), { width, height } = arenaFor(state);
    const x = (event.clientX - bounds.left) * canvas.width / bounds.width - (canvas.width - width) / 2;
    const y = (event.clientY - bounds.top) * canvas.height / bounds.height - (canvas.height - height) / 2;
    const index = echoTarget(state, x, y);
    if (index != null) choose(index);
  });
  return (state, me) => {
    const game = choices[state.gameId];
    const active = game && me?.participating && ['countdown', 'playing'].includes(state.phase);
    const labels = active ? game.options(state, me) : [];
    panel.hidden = !labels.length;
    if (panel.hidden) return;
    if (panel.childElementCount !== labels.length) {
      panel.replaceChildren(...labels.map((_, i) => makeButton(i)));
      panel.style.setProperty('--choices', labels.length);
    }
    panel.setAttribute('aria-label', (me.alive ? null : game.label[1]) ?? game.label[0]);
    const selection = pressed(state, me, session);
    labels.forEach((name, i) => {
      const button = panel.children[i];
      const label = labels.length === 1 ? name : (i + 1) + ' · ' + name;
      if (button.textContent !== label) button.textContent = label;
      button.disabled = !action(i);
      if (selection == null) button.removeAttribute('aria-pressed');
      else button.setAttribute('aria-pressed', String(selection === i));
    });
  };
}
