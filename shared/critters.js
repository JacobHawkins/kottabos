// Three base-three digits describe a suspect. The low nine evidence bits
// identify known traits and the high nine eliminate alternatives.
export const TRAITS = [
  ['Rabbit', 'Bear', 'Cat'], ['Red cap', 'Blue hat', 'Crown'], ['Parasol', 'Flower', 'Key'],
];

export function traits(code) {
  return [code % 3, Math.floor(code / 3) % 3, Math.floor(code / 9)];
}

export function clues(mask) {
  return TRAITS.map((_, i) => {
    const choices = [0, 1, 2].filter(j => !(mask & (1 << (9 + i * 3 + j))));
    const known = choices.find(j => mask & (1 << (i * 3 + j)));
    return known != null ? [known] : choices;
  });
}

export function evidenceText(mask) {
  return clues(mask).map((list, axis) => {
    if (list.length === 1) return TRAITS[axis][list[0]];
    if (list.length === 2) return 'No ' + TRAITS[axis][[0, 1, 2].find(v => !list.includes(v))];
  }).filter(Boolean).join(' + ');
}

export function station(index, count, now, level) {
  const cols = Math.ceil(count / 2);
  const col = index % cols, row = Math.floor(index / cols);
  // Suspects prowl independently. Keep the same number and a generous
  // touch target even as the group gets more restless in later cases.
  const time = now / 510 + index * 2;
  return { x: 288 + (col - (cols - 1) / 2) * 152 + Math.sin(time) * level * 5,
    y: 113 + row * 157 + Math.cos(time * .7) * level * 4 };
}

export function options(state, me) {
  const d = state.critters.detectives.find(d => d.id === me.id);
  return [d?.shared ? 'Shared' : 'Share', 'Next', d?.mark === d?.cursor ? 'Unmark' : 'Mark',
    d?.vote === d?.cursor ? 'Undo' : 'Arrest'];
}

export function action(state, me, index, target) {
  const c = state.critters;
  if (!me?.participating || !me.connected || state.phase !== 'playing' || state.gameStage !== 'search') return null;
  const d = c.detectives.find(d => d.id === me.id);
  const kind = ['share', 'select', 'mark', 'arrest'][index];
  if (!d || !kind || (kind === 'share' && d.shared)) return null;
  const suspect = kind === 'select' ? target ?? (d.cursor + 1) % c.suspects.length : d.cursor;
  return { round: state.round, caseId: c.caseId, action: kind, suspect };
}

export function status(state, me, gamepad, privateMask) {
  const { done, goal } = state.team;
  const progress = done + '/' + goal + ' · ';
  if (!me?.participating) return progress + 'Spectating';
  if (state.gameStage !== 'search') return progress + (state.gameStage === 'caught' ? 'Caught red-handed!' : 'Wrong arrest!');
  const { detectives, evidence } = state.critters;
  const d = detectives.find(d => d.id === me.id);
  if (!d?.shared && privateMask) return progress + 'Your clue · ' + evidenceText(privateMask);
  const active = detectives.filter(d => state.players[d.id]?.connected);
  if (active.length < 2) return progress + 'Waiting for a partner';
  const votes = active.filter(v => v.vote === d.cursor).length;
  if (active.every(v => v.shared)) return progress + '#' + (d.cursor + 1) + ' · ' + votes + '/' + active.length + ' agree';
  return progress + (evidenceText(evidence) || 'Share the evidence');
}
