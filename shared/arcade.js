// Public presentation/control constants. All outcomes are evaluated on the server.
export const ARCADE_GAMES = ['windup', 'runner', 'rocket'];
export const WIND_MS = 10_000;
export const RELEASE_MS = 8_000;
export const RUN_JUMP_MS = 600;
export const DUCK_MS = 650;
export const RUNNER_X = 110;
export const RUNNER_SPAWN_X = 620;
export const RUNNER_CUE_MS = 420;
export const WIND_BURST = 8;
export const WIND_PER_SECOND = 30;
export const GAME_HELP = {
  maze: 'Race across the lantern bridges to the checkered flag. Use WASD, arrows or the joystick. A fall sends you back to safe ground after one second. Finish in 45 seconds, or get as close as you can.',
  territory: 'Paint tiles by walking on them with WASD, arrows or the joystick. Fresh paint holds for a moment. Steal tiles by crossing them after they dry. Own the most tiles when 35 seconds are up.',
  bites: 'Use WASD, arrows or the joystick to collect bites for 35 seconds. Crumbs score 1, berries score 3 and flying fireflies score 7. The highest total wins.',
  platform: 'Keep moving. Each tile falls shortly after you step on it. Use WASD, the arrow keys, or the phone joystick. Last circle standing wins.',
  rope: 'Jump just before a symbol reaches the bottom marker. Press Space or tap Jump. After three misses, press Space or tap Boost to speed up the wheel.',
  windup: 'Press Space or tap Wind as many times as you can in 10 seconds. Then watch the race. The toy that goes farthest wins.',
  rocket: 'Start on Left, then alternate Left and Right to fuel your rocket for 10 seconds. Use A and D, the left and right arrows, or the two buttons. Each good press adds 10 meters of flight. Farthest wins.',
  runner: 'Jump orange hurdles with W or Up Arrow. Duck purple bars with S or Down Arrow. On phones, tap Jump or Duck. After three hits, aim with WASD, arrows, or the joystick and press Enter or tap Stun.',
  pattern: 'Trace each outline with WASD, the arrow keys, or the phone joystick. You have 15 seconds per shape. Close the outline at the dot or choose Finish shape. Compare drawings after each shape. Highest average accuracy across three shapes wins.',
};
export function inArcade(state) {
  return ARCADE_GAMES.includes(state?.gameId) && state.sessionRound > 0 && ['intro', 'countdown', 'playing', 'results'].includes(state.phase);
}
export function windTrackY(x, lane, count) {
  const amplitude = Math.min(28, 448 / Math.max(1, count) * .25);
  return lane + Math.sin((x - 40) / 560 * Math.PI * 6) * amplitude;
}
export function nextFuelSide(charge) {
  return charge % 2 === 0 ? 'left' : 'right';
}
export function runnerObstacleX(obstacle, now) {
  return RUNNER_X + (obstacle.due - now) / obstacle.power * (RUNNER_SPAWN_X - RUNNER_X);
}
export function runnerCue(state, now = state.roundElapsedMs) {
  const next = state.entities.filter(e => e.due > now).sort((a, b) => a.due - b.due)[0];
  if (!next) return 'KEEP RUNNING';
  const action = next.kind === 'hurdle' ? 'JUMP ↑ / W' : 'DUCK ↓ / S';
  return next.due - now <= RUNNER_CUE_MS ? `${action} NOW!` : `NEXT: ${action}`;
}
export function jumpArc(at, now, duration = RUN_JUMP_MS) {
  if (at < 0 || now < at || now >= at + duration) return 0;
  const t = (now - at) / duration;
  return 4 * t * (1 - t);
}
