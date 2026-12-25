// Public presentation/control constants. All outcomes are evaluated on the server.
export const ARCADE_GAMES = ['windup', 'runner', 'rocket'];
export const WIND_MS = 10_000;
export const RELEASE_MS = 8_000;
export const RUN_JUMP_MS = 600;
export const DUCK_MS = 650;
export const RUNNER_X = 110;
export const RUNNER_SPAWN_X = 620;
export const RUNNER_CUE_MS = 420;
export const SPEED_SHOT_MS = 1800;
export const MAX_RUN_SPEED = 3;
export const WIND_BURST = 8;
export const WIND_PER_SECOND = 30;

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
export function runnerCue(state, now, runner, touch = false, gamepad = false) {
  if (!runner?.participating) return 'WATCH THE RUNNERS';
  if (!runner.alive) return 'AIM AT A RUNNER · SPEED UP';
  const next = state.entities.find(e => e.owner === runner.id && e.due > now);
  if (!next) return 'KEEP RUNNING';
  const action = next.kind === 'hurdle' ? (gamepad ? 'JUMP A' : touch ? 'TAP JUMP' : 'JUMP ↑ / W')
    : gamepad ? 'DUCK B' : touch ? 'TAP DUCK' : 'DUCK ↓ / S';
  return next.due - now <= RUNNER_CUE_MS ? `${action} NOW!` : `NEXT: ${action}`;
}
export function jumpArc(at, now, duration = RUN_JUMP_MS) {
  if (at < 0 || now < at || now >= at + duration) return 0;
  const t = (now - at) / duration;
  return 4 * t * (1 - t);
}
