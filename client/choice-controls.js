import { BOAT_NAMES, ferryAction } from '../shared/ferry.js';
import { heistAction } from '../shared/heist.js';

const mirrors = ['Left', 'Bottom', 'Right'];

// The keyboard and the three touch targets share the same eligibility rules.
export function setupChoices(panel, session) {
  const buttons = Array.from(panel.children);
  function action(index) {
    const state = session.state;
    if (!state || session.connection !== 'connected') return null;
    const me = state.players[session.playerId];
    return state.gameId === 'ferry' ? ferryAction(state, me, index) : heistAction(state, me, index);
  }
  function choose(index) {
    const input = action(index);
    if (input) session.send('action', input);
  }
  buttons.forEach((button, i) => {
    button.onclick = event => {
      choose(i);
      // Tapping a ticket must not leave a focus ring that gives away the pick.
      if (event.detail && session.state?.gameId === 'ferry') button.blur();
    };
  });
  window.addEventListener('keydown', event => {
    if (panel.hidden || event.repeat || event.altKey || event.ctrlKey || event.metaKey ||
        event.target.closest?.('input,textarea,select,[contenteditable=true],dialog,[popover]')) return;
    if (/^[123]$/.test(event.key)) {
      event.preventDefault();
      choose(Number(event.key) - 1);
    }
  });
  return (state, me) => {
    const ferry = state.gameId === 'ferry';
    panel.hidden = !['countdown', 'playing'].includes(state.phase) || !me?.participating ||
      !(ferry || (state.gameId === 'heist' && !me.alive));
    if (panel.hidden) return;
    panel.setAttribute('aria-label', !ferry ? 'Turn a mirror' : me.alive ? 'Pick a boat' : 'Place a ghost');
    buttons.forEach((button, i) => {
      const label = (i + 1) + ' · ' + (ferry ? BOAT_NAMES : mirrors)[i];
      if (button.textContent !== label) button.textContent = label;
      button.disabled = !action(i);
      // Confirm that a ticket was saved without highlighting a living player's boat on a shared screen.
      if (ferry) button.setAttribute('aria-pressed', String((me.alive ? session.ferryChoice : me.ferryBoat) === i));
      else button.removeAttribute('aria-pressed');
    });
  };
}
