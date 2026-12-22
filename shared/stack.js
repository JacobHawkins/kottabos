export const STACK_FLOORS = 10;
export const SWING_MS = 4700;
export const SETTLE_MS = 1800;
export const ROOMS = [
  { name: 'Loft', half: 56, mass: 0 },
  { name: 'Greenhouse', half: 56, mass: 24 },
  { name: 'Bakery', half: 42, mass: 0 },
];

// All distances refer to the middle of the foundation. The first 600 ms
// show the room at rest, with its true footprint and weighted aim marker.
export function craneX(state, now = state.roundElapsedMs) {
  const period = 3200 - 340 * Math.floor((state.stackFloor - 1) / 2);
  const elapsed = Math.max(0, now - (state.stageEndsMs - SWING_MS) - 600);
  const side = state.stackFloor % 2 ? -1 : 1;
  return Math.round(side * 124 * Math.cos(elapsed * 2 * Math.PI / period));
}

// The planter is on the outside of a leaning tower, so a balanced landing
// always remains possible within the crane's travel.
export function massOffset(kind, roofX) {
  return ROOMS[kind].mass * (roofX < 0 ? -1 : 1);
}

export function stackVotes(players) {
  const counts = ROOMS.map(() => 0);
  for (const p of players) {
    if (p.participating && !p.alive && p.stackVote >= 0) counts[p.stackVote]++;
  }
  return counts;
}

function voters(state) {
  return typeof state.players.values === 'function' ? state.players.values() : Object.values(state.players);
}

function canVote(state) {
  return state.stackFloor < STACK_FLOORS && [...voters(state)].some(p => p.participating && p.alive);
}

export function stackAction(state, me, index) {
  if (state?.gameId !== 'stack' || state.phase !== 'playing' || !me?.participating || !me.connected ||
      !Number.isInteger(index) || index < 0 || index >= ROOMS.length || state.roundElapsedMs >= state.stageEndsMs) return null;
  const turn = { round: state.round, floor: state.stackFloor };
  if (me.alive) {
    if (state.gameStage !== 'swing' || index !== 0 || me.stackResult) return null;
    return { ...turn, action: 'drop' };
  }
  if (!canVote(state) || me.stackVote === index ||
      !['swing', 'settle'].includes(state.gameStage)) return null;
  return { ...turn, action: 'room', room: index };
}

export function stackOptions(state, me) {
  if (!['countdown', 'playing'].includes(state.phase) || !me?.participating) return [];
  if (me.alive) return ['Drop'];
  if (!canVote(state)) return [];
  const counts = stackVotes(voters(state));
  return ROOMS.map(({ name }, index) => (me.stackVote === index ? '✓ ' : '') + name + (counts[index] ? ' · ' + counts[index] : ''));
}

export function stackSubject(state, me) {
  if (me?.participating && (me.alive || me.stackResult)) return me;
  const players = [...voters(state)].filter(p => p.participating);
  return players.find(p => p.alive) ?? players[0];
}

export function stackStatus(state, me) {
  const turn = 'Drop ' + state.stackFloor + '/' + STACK_FLOORS;
  if (!me?.participating) return turn + ' · Watching ' + (stackSubject(state, me)?.name ?? 'the crew');
  if (!me.alive) {
    if (!canVote(state)) return 'Crew · Final drop · ' + me.tower.length + ' built';
    const vote = me.stackVote < 0 ? 'Vote for the next room' : 'Voted for ' + ROOMS[me.stackVote].name;
    return turn + (me.stackResult ? ' · Out! ' : ' · Watching ' + stackSubject(state, me).name + ' · ') + vote;
  }
  const result = { centered: 'Centered!', landed: 'Landed!', miss: 'Miss! −1 heart', timeout: 'Time up! −1 heart' }[me.stackResult];
  const aim = ROOMS[state.stackRoom].name + ' · Line up the gold diamond';
  return turn + ' · ' + (result ?? aim) + ' · ' + me.tower.length + ' built · ' + me.centered + ' centered';
}
