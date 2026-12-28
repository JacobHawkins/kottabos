// Each bit belongs to exactly one pilot. Special terrain lives above the
// four limb bits, so a bridge can still call for a left or right step.
export const LEFT = 1, RIGHT = 2, SHIELD = 4, SWORD = 8, BRIDGE = 16;
export const PIT = LEFT | RIGHT, GATE = SHIELD | SWORD;
export const LIMBS = [LEFT, RIGHT, SHIELD, SWORD];
export const LABELS = { [LEFT]: 'Left foot', [RIGHT]: 'Right foot', [SHIELD]: 'Shield', [SWORD]: 'Sword' };

export function options(state, me) {
  if (!me?.participating || !me.connected || !state.knight) return [];
  return LIMBS.filter(bit => me.charge & bit).map(bit => LABELS[bit]);
}

export function action(state, me, index) {
  if (state.gameId !== 'knight' || !state.knight || state.phase !== 'playing' ||
      !me?.participating || !me.connected || !Number.isInteger(index)) return null;
  const unit = state.knight.units[me.lane];
  const limb = LIMBS.filter(bit => me.charge & bit)[index];
  if (!limb || unit?.phase !== 'call' || state.roundElapsedMs >= unit.due || (unit.pressed & me.charge)) return null;
  return { action: 'limb', round: state.round, lane: me.lane, due: Math.round(unit.due), limb, index };
}

export function status(state, me) {
  if (!me?.participating || !state.knight) return 'Spectating';
  if (!me.charge) return 'Waiting for a teammate';
  const unit = state.knight.units[me.lane];
  const progress = unit.stride + '/' + state.team.goal + ' · ';
  if (unit.phase === 'home') return 'At the castle! Waiting for friends';
  if (unit.phase === 'fall') return progress + 'Faceplant! Try again';
  if (unit.phase === 'stride') return progress + 'Forward!';
  if (unit.pressed & me.charge) return progress + 'Ready! Wait for your partner';
  const call = state.knight.route[unit.stride];
  if (call & me.charge) {
    const cue = call === PIT ? 'Jump' : call === GATE ? 'Lift' : call & BRIDGE ? 'Balance' : 'Now';
    return progress + cue + ' · ' + LABELS[call & me.charge];
  }
  return progress + 'Wait · ' + options(state, me).join(' / ');
}
