export const PATCH_COUNT = 8;
export const TURN_MS = 3900;
export const REVEAL_MS = 1000;
export const PATCHES = [
  { name: 'Boot', rows: ['.##..', '.##..', '.##..', '.####', '.####'] },
  { name: 'Fish', rows: ['..##.', '#.###', '#####', '#.###', '..##.'] },
  { name: 'Key', rows: ['.###.', '.#.#.', '.###.', '..#..', '..###'] },
];

// Both hoops use the same four exact quarter-turns of each cutout.
function clockwise(rows) {
  return rows.map((_, x) => rows.map((_, y) => rows[rows.length - y - 1][x]).join(''));
}
const rotations = PATCHES.map(({ rows }) => {
  const poses = [rows];
  for (let i = 1; i < 4; i++) poses.push(clockwise(poses[i - 1]));
  return poses;
});
export function patchShape(kind, angle) {
  return rotations[kind][angle];
}

function playersOf(state) {
  return typeof state.players.values === 'function' ? [...state.players.values()] : Object.values(state.players);
}

function canVote(state) {
  return state.patchIndex < PATCH_COUNT && playersOf(state).some(p => p.participating && p.alive);
}

export function patchAction(state, me, index) {
  if (state?.gameId !== 'patch' || state.phase !== 'playing' || !me?.participating || !me.connected ||
      !Number.isInteger(index) || index < 0 || index > 2 || state.roundElapsedMs >= state.stageEndsMs) return null;
  if (me.alive) {
    if (state.gameStage !== 'turn' || me.patchLocked) return null;
  } else if (!canVote(state) || me.patchVote === index || !['turn','reveal'].includes(state.gameStage)) return null;
  return { round: state.round, patch: state.patchIndex, index,
    action: me.alive ? index === 2 ? 'stitch' : 'turn' : 'fabric' };
}

export function patchOptions(state, me) {
  if (!['countdown', 'playing'].includes(state.phase) || !me?.participating) return [];
  if (me.alive) return ['Turn left', 'Turn right', 'Stitch'];
  if (!canVote(state)) return [];
  const counts = PATCHES.map(() => 0);
  for (const p of playersOf(state)) {
    if (p.participating && !p.alive && p.patchVote >= 0) counts[p.patchVote]++;
  }
  return PATCHES.map(({ name }, i) => (me.patchVote === i ? '✓ ' : '') + name + (counts[i] ? ' · ' + counts[i] : ''));
}

export function patchSubject(state, me) {
  if (me?.participating && (me.alive || me.dingAtMs >= 0)) return me;
  const players = playersOf(state).filter(p => p.participating);
  return players.find(p => p.alive) ?? players[0];
}

export function patchStatus(state, me) {
  const title = 'Patch ' + state.patchIndex + '/' + PATCH_COUNT;
  if (!me?.participating) return title + ' · Watching ' + (patchSubject(state, me)?.name ?? 'the quilt');
  let hint;
  if (!me.alive) {
    hint = !canVote(state) ? 'Final stitches' : me.patchVote < 0 ? 'Vote for the next shape' : 'Voted for ' + PATCHES[me.patchVote].name;
    if (me.dingAtMs < 0) hint = 'Watching ' + patchSubject(state, me).name + ' · ' + hint;
  } else if (state.gameStage === 'reveal') {
    hint = me.dingAtMs < 0 ? 'It fits! +1' : me.patchLocked ? 'Wrong way! −1 heart' : 'Time up! −1 heart';
  } else if (me.patchLocked) hint = 'Stitched! Waiting for the others';
  else hint = 'Turn the ' + PATCHES[state.patchKind].name.toLowerCase() + ' to fit the hole, then Stitch';
  return title + ' · ' + hint + ' · ' + me.fieldScore + (me.fieldScore === 1 ? ' match' : ' matches');
}
