// A row is an animation cel across all 16 costumes. The world origin
// is the center of the soles, 12 across and 22 down inside each cell.
const directions = { down: 0, up: 4, right: 8, left: 12 };
// Hold the previous axis within about eight degrees of a diagonal. Tiny
// differences between predicted, network and joystick samples shouldn't
// alternate the front and side sprites on successive frames.
const TURN_RATIO = 1.35;
const actions = {
  jump: [190, 32, 33], fall: [100, 34, 35], push: [120, 36, 37],
  hit: [90, 38, 39], stun: [150, 40, 41], throw: [160, 42, 43],
  cheer: [210, 44, 45], out: [1, 46], duck: [1, 47],
};
const reduce = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');

export function pose(character, action, time, facing = 'down') {
  const seat = Number(character.number) - 1;
  const base = directions[facing] || 0;
  let row;
  if (action === 'walk' || action === 'run') {
    const run = action === 'run';
    const step = Math.floor(time / (run ? 72 : 110)) % 4;
    row = base + (run ? 16 : 0) + [2, 0, 3, 0][reduce?.matches ? 0 : step];
  } else if (actions[action]) {
    const sequence = actions[action];
    row = sequence[1 + (reduce?.matches ? 0 : Math.floor(time / sequence[0]) % (sequence.length - 1))];
  } else {
    row = base + Number(!reduce?.matches && (time + seat * 347) % 3570 < 130);
  }
  character.sprite.setFrame(row * 16 + seat);
}

function trackMotion(c, player, state, position, time) {
  if (c.phase !== state.phase || c.round !== state.round) {
    Object.assign(c, { phase: state.phase, round: state.round, facing: 'down',
      movingUntil: 0, strideStart: time, alive: player.alive });
  } else {
    const dx = position.x - c.lastX, dy = position.y - c.lastY;
    // Retain the last sample until even a slow analog walk has traveled
    // half a pixel. Measuring each frame alone misses high-refresh movement.
    if (Math.hypot(dx, dy) < .5) return;
    const sideways = c.facing === 'left' || c.facing === 'right';
    const horizontal = Math.abs(dx) > Math.abs(dy) * (sideways ? 1 / TURN_RATIO : TURN_RATIO);
    c.facing = horizontal ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
    if (time >= c.movingUntil) c.strideStart = time;
    c.movingUntil = time + 90;
  }
  c.lastX = position.x;
  c.lastY = position.y;
}

export function animateWalker(c, player, state, position, time, village, field) {
  trackMotion(c, player, state, position, time);
  const now = state.roundElapsedMs;
  if (c.alive && !player.alive) c.fell = time;
  c.alive = player.alive;
  let action = c.movingUntil > time ? state.gameId === 'territory' && field ? 'run' : 'walk' : 'idle';
  if (!village && !player.alive) action = time - c.fell < 450 ? 'fall' : 'out';
  if (!field && !village && state.phase === 'playing') {
    if (player.alive && now - player.hitAtMs < 280) action = 'hit';
    else if (player.alive && state.gameId === 'brink' && Math.hypot(player.vx, player.vy) > 170) action = 'run';
    if (!player.alive && now - player.actionAtMs < 320) action = 'throw';
  }
  if (field && player.stunnedUntilMs > now) action = player.stunnedUntilMs - now > 600 ? 'fall' : 'stun';
  if (state.phase === 'results' && state.winnerIds.includes(player.id)) action = 'cheer';
  const elapsed = action === 'throw' ? now - player.actionAtMs
    : action === 'walk' || action === 'run' ? time - c.strideStart : time;
  pose(c, action, elapsed, c.facing);
  return action;
}
