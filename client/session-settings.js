import { GAME_POOLS, GAME_SELECTION, SESSION_FORMATS } from '../shared/party.js';

const selectionHelp = {
  vote: 'Everyone votes before each round.',
  sequential: 'Play in order, then repeat the list.',
  random: 'Each game plays once per shuffle.',
};

export function setupSettings(send) {
  const field = document.getElementById('game-selection-field');
  const selection = document.getElementById('game-selection');
  const help = document.getElementById('game-selection-help');

  // Keep the original label, select and description together across renders.
  const row = document.createElement('div');
  row.className = 'session-choice';
  field.prepend(row);
  row.append(field.querySelector('label[for="game-selection"]'), selection);
  field.setAttribute('role', 'group');
  field.setAttribute('aria-labelledby', 'session-settings-title');
  field.insertAdjacentHTML('afterbegin', `
    <div class="session-heading">
      <h3 class="eyebrow" id="session-settings-title">Session settings</h3>
      <span class="session-shortcut" hidden><kbd>X</kbd> Edit</span>
    </div>
    <div class="session-choice">
      <label for="session-format">Session format</label>
      <select id="session-format"></select>
    </div>
    <div class="session-choice">
      <label for="game-pool">Game pool</label>
      <select id="game-pool"></select>
    </div>
  `);
  field.insertAdjacentHTML('beforeend', `
    <p class="session-pad-help fine-print" hidden>↑↓ Move · ←→ / A Edit · B Done</p>
    <label class="session-skip">
      <span class="icon icon-book" aria-hidden="true"></span>
      Skip instructions
      <span class="session-switch">
        <input id="session-skip" type="checkbox">
        <span aria-hidden="true"></span>
      </span>
    </label>
  `);
  const title = field.querySelector('h3');
  const shortcut = field.querySelector('.session-shortcut');
  const padHelp = field.querySelector('.session-pad-help');
  const format = document.getElementById('session-format');
  const pool = document.getElementById('game-pool');
  const skip = document.getElementById('session-skip');
  for (const [value, { name, rounds }] of Object.entries(SESSION_FORMATS)) {
    const length = rounds ? `${rounds} rounds` : 'No round limit';
    format.add(new Option(`${name} · ${length}`, value));
  }
  for (const [value, label] of Object.entries(GAME_POOLS)) pool.add(new Option(label, value));
  for (const [value, label] of Object.entries(GAME_SELECTION)) selection.add(new Option(label, value));

  const settings = Object.entries({ sessionFormat: format, gamePool: pool, gameSelection: selection, skipIntros: skip });
  const controls = settings.map(([, control]) => control);
  let usingPad = false;
  let cursor = -1;

  for (const [type, control] of settings) {
    control.disabled = true;
    control.onchange = () => {
      if (!control.disabled) send(type, control === skip ? skip.checked : control.value);
    };
  }

  function setCursor(index) {
    cursor = index;
    padHelp.hidden = cursor === -1;
    help.hidden = cursor !== -1;
    field.classList.toggle('session-navigating', cursor !== -1);
    if (cursor !== -1) controls[cursor].focus({ preventScroll: true });
  }

  // A focused select consumes walking keys after a controller disconnects.
  function exitPad() {
    const control = controls[cursor];
    setCursor(-1);
    control.blur();
  }

  field.addEventListener('pointerdown', () => {
    // Let the browser keep focus on the control the user just tapped.
    if (cursor !== -1) setCursor(-1);
  });
  field.addEventListener('focusout', event => {
    if (cursor !== -1 && !field.contains(event.relatedTarget)) setCursor(-1);
  });

  function render(state, host, online, padInUse) {
    const disabled = !host || !online || state.phase !== 'lobby';
    usingPad = padInUse;
    const hideShortcut = disabled || !usingPad;
    if (cursor !== -1 && hideShortcut) exitPad();
    if (shortcut.hidden !== hideShortcut) shortcut.hidden = hideShortcut;
    const heading = host ? 'Session settings' : 'Host’s settings';
    if (title.textContent !== heading) title.textContent = heading;
    for (const [type, control] of settings) {
      if (control.disabled !== disabled) control.disabled = disabled;
      if (control === skip) skip.checked = state.skipIntros;
      else if (control.value !== state[type]) control.value = state[type];
    }
    const description = selectionHelp[state.gameSelection];
    if (help.textContent !== description) help.textContent = description;
  }

  function focus() {
    if (format.disabled) return;
    if (usingPad) setCursor(0);
    else format.focus({ preventScroll: true });
    field.scrollIntoView({ block: 'nearest' });
  }

  function pad(pressed) {
    if (format.disabled || pressed.has(9)) return;
    // The first press can arrive before the device change reaches render().
    usingPad = true;
    const toggle = pressed.has(2) || pressed.has(3);
    if (cursor === -1) {
      if (toggle) focus();
      return;
    }
    if (toggle || pressed.has(1)) return exitPad();
    const move = Number(pressed.has(13)) - Number(pressed.has(12));
    const step = Number(pressed.has(15) || pressed.has(0)) - Number(pressed.has(14));
    if (move) {
      setCursor((cursor + move + controls.length) % controls.length);
      controls[cursor].scrollIntoView({ block: 'nearest' });
    } else if (step) {
      const control = controls[cursor];
      if (control === skip) skip.click();
      else {
        control.selectedIndex = (control.selectedIndex + step + control.length) % control.length;
        control.dispatchEvent(new Event('change', { bubbles: true }));
      }
    }
  }

  return { render, pad, focus, get padActive() { return cursor !== -1; } };
}
