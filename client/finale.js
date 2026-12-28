import { SESSION_FORMATS, GAME_POOLS } from '../shared/party.js';

const $ = id => document.getElementById(id);
const icons = ['crown', 'heart', 'star', 'medal', 'shield', 'fist', 'bolt', 'flame', 'gem', 'wing'];

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function emblem(icon) {
  const i = icons.indexOf(icon);
  const image = element('span', '', 'prize');
  image.style.backgroundPosition = (i % 5) * 25 + '% ' + Math.floor(i / 5) * 100 + '%';
  image.setAttribute('aria-hidden', 'true');
  return image;
}

function recipients(award, standings) {
  return standings.filter(row => award.recipientIds.includes(row.id)).map(row => row.name).join(' · ');
}

function champions(state) {
  const { standings, session: { completedRounds, teamWins } } = state;
  if (!completedRounds) return { icon: 'wing', title: 'Back in the village', detail: 'No rounds completed' };
  if (state.session.gamePool === 'coop') {
    const title = teamWins === completedRounds ? 'Perfect team!' : teamWins ? 'One mighty crew!' : 'Together to the end!';
    const detail = completedRounds === 1 ? (teamWins ? 'One round, one shared win' : 'One round together')
      : teamWins + ' of ' + completedRounds + ' games won together';
    return { icon: 'heart', title, detail };
  }
  const winners = standings.filter(row => row.place === 1);
  const points = winners[0].points;
  const names = winners.length > 3 && winners.length === standings.length
    ? 'The whole party!' : winners.map(row => row.name).join(' · ');
  return { icon: 'crown', title: names, detail: (winners.length > 1 ? 'Joint champions' : 'Session champion')
    + ' · ' + points + (points === 1 ? ' point' : ' points') };
}

// A stage is a server snapshot. Reloads, resizes and host transfers do not start
// a second timeline. Past prizes stay in the review when the host skips ahead.
function reveal(state) {
  const { standings, session: { awards, ceremonyStep: step } } = state;
  const award = awards[step - 1];
  const team = state.session.gamePool === 'coop';
  const headline = step === 0 ? {
    icon: 'star', title: 'Starfall Festival',
    detail: awards.length ? 'Time for the village awards!' : team ? 'A toast to the crew!' : 'Who takes the crown?',
  } : award || champions(state);
  const eyebrow = award ? 'Award ' + step + ' of ' + awards.length
    : step === 0 ? SESSION_FORMATS[state.session.sessionFormat].name + ' · Grand finale' : team ? 'Team celebration' : 'The coronation';
  const copy = element('div', '', 'reveal-text');
  const title = element('h2', headline.title);
  title.classList.toggle('many', headline.title.length > 32);
  copy.append(element('div', eyebrow, 'eyebrow'), title);
  if (award) copy.append(element('strong', recipients(award, standings)));
  copy.append(element('p', headline.detail));
  $('festival-copy').replaceChildren(emblem(headline.icon), copy);
  $('festival-track').replaceChildren(...Array.from({ length: awards.length + 2 }, (_, i) =>
    element('i', '', i === step ? 'current' : i < step ? 'past' : '')));
}

function review(state) {
  const { standings, session: { awards } } = state;
  const { title, detail, icon } = champions(state);
  const copy = element('div');
  copy.append(element('h2', title), element('p', detail));
  $('session-summary').replaceChildren(emblem(icon), copy);
  $('honors').hidden = !awards.length;
  $('honors').querySelector('ul').replaceChildren(...awards.map(award => {
    const item = element('li');
    const text = element('div');
    text.append(element('h3', award.title), element('strong', recipients(award, standings)), element('p', award.detail));
    item.append(emblem(award.icon), text);
    return item;
  }));
}

export function setupFinale(session) {
  const arenaLabel = $('game-container').getAttribute('aria-label');
  let previous = '';
  function advance(action) {
    const { round, session: { ceremonyStep: step } } = session.state;
    session.send('ceremony', { round, step, action });
  }
  $('next-reveal').onclick = () => advance('next');
  $('skip-ceremony').onclick = () => advance('skip');
  $('play-again').onclick = () => session.send('replay', session.state.round);

  return function renderFinale(state, host, online, pad, count) {
    const final = state.phase === 'final';
    const playing = final && state.session.ceremonyStep >= 0;
    const scores = final && !playing;
    const key = [state.code, state.round, state.phase, state.session.ceremonyStep].join('/');
    if (key !== previous) {
      previous = key;
      $('game-container').setAttribute('aria-label', playing ? 'Starfall Festival in the village' : arenaLabel);
      $('party').classList.toggle('celebrating', playing);
      $('festival').hidden = !playing;
      $('score-review').hidden = playing;
      $('review-hint').hidden = !scores;
      $('session-summary').hidden = !(scores || state.phase === 'leaderboard' && state.session.gamePool === 'coop');
      if (playing) reveal(state);
      if (scores || state.phase === 'leaderboard') review(state);
      if (scores) window.scrollTo(0, 0);
    }
    if (playing) {
      const last = state.session.ceremonyStep > state.session.awards.length;
      $('next-reveal').hidden = !host;
      $('skip-ceremony').hidden = !host || last;
      $('next-reveal').disabled = $('skip-ceremony').disabled = !online;
      $('next-reveal').textContent = (pad ? 'A · ' : '') + (last ? 'See scores' : 'Next');
      $('skip-ceremony').textContent = (pad ? 'Start · ' : '') + 'Skip to scores';
    }
    $('final-actions').hidden = !scores || !host;
    if (scores) {
      $('play-again').disabled = !online || count < 2;
      $('change-settings').disabled = !online;
      const hint = !host ? 'The host can play again or take everyone back to the village.'
        : count < 2 ? 'Play again needs two connected players.'
        : 'Play again with the same settings · ' + SESSION_FORMATS[state.session.sessionFormat].name + ' · ' + GAME_POOLS[state.session.gamePool];
      $('review-hint').textContent = pad ? 'D-pad to choose · A to select · ' + hint : hint;
    }
  };
}

export function finalPad(pressed, state, host) {
  if (state.session.ceremonyStep >= 0) {
    if (host && pressed.has(9)) $('skip-ceremony').click();
    else if (host && pressed.has(0)) $('next-reveal').click();
    return;
  }
  if (host && pressed.has(9)) return $('return-lobby').click();
  const buttons = [...(host ? $('final-actions').querySelectorAll('button:enabled') : []), $('leave-button')];
  const index = buttons.indexOf(document.activeElement);
  const delta = pressed.has(12) || pressed.has(14) ? -1 : pressed.has(13) || pressed.has(15) ? 1 : 0;
  const next = buttons[index === -1 ? 0 : (index + delta + buttons.length) % buttons.length];
  if (delta || pressed.has(0)) next.focus();
  if (index >= 0 && pressed.has(0)) next.click();
}
