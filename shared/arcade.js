// Public presentation/control constants. All outcomes are evaluated on the server.
export const ARCADE_GAMES = ['windup', 'runner'];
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
  platform: 'Keep moving. Each tile falls shortly after you step on it. Use WASD, the arrow keys, or the phone joystick. Last circle standing wins.',
  rope: 'Jump just before a symbol reaches the bottom marker. Press Space or tap Jump. After three misses, press Space or tap Boost to speed up the wheel.',
  windup: 'Press Space or tap Wind as many times as you can in 10 seconds. Then watch the race. The toy that goes farthest wins.',
  runner: 'Jump orange hurdles with W or Up Arrow. Duck purple bars with S or Down Arrow. On phones, tap Jump or Duck. After three hits, aim with WASD, arrows, or the joystick and press Enter or tap Stun.',
  pattern: 'Trace three outlines with WASD, the arrow keys, or the phone joystick. Start at the top. Close each outline at the dot or choose Finish shape. The most accurate traces win.',
};
export function inArcade(state) {
  return ARCADE_GAMES.includes(state?.gameId) && state.sessionRound > 0 && ['intro', 'countdown', 'playing', 'results'].includes(state.phase);
}
export function windTrackY(x, lane, count) {
  const amplitude = Math.min(28, 448 / Math.max(1, count) * .25);
  return lane + Math.sin((x - 40) / 560 * Math.PI * 6) * amplitude;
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
