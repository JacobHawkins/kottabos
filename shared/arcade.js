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
const rocks = 'Once out, tap or click the board to throw a rock. You can also aim with WASD or arrows and press Enter.';
export const GAME_HELP = {
  ghosts: 'Clear the manor together before midnight! Move with WASD, arrows or the joystick. Get near a ghost to freeze it with your flashlight. A teammate steps into its ring to trap it. Hold until the ring fills. Gather around the crowned ghost for the final catch.',
  dive: 'You dive automatically. Deeper pearls pay more, but it takes longer to swim back. Tap Surface or press Space to bank your haul before the shark strikes. Two bites and you’re out. Place gold pearls to tempt other divers.',
  patch: 'Rotate the patch to fit the hole, then Stitch. Tap the buttons or use left, right and Enter. You have three hearts. Once out, vote on the next pattern.',
  safari: 'Tap the board or press Space to snap a photo. Time your eight shots to catch rare animals in the center of the frame. Once you’re out of film, whistle to attract a rare bird.',
  pinball: 'Defend your goal with the left and right flippers. Tap the buttons or use A and D or the arrow keys. Once out, activate a bumper to send the ball toward another player.',
  stack: 'Tap the board or Drop, or press Space, to stack a room. Aim for the center. A miss costs a heart. Build the most floors in ten tries. Centered landings break ties. Once out, vote on the next room.',
  echo: 'Watch the trees light up. Repeat the tune by tapping the trees or pressing 1–4. Skip hollow ghost fruit. A wrong verse costs a heart. Once out, take turns choosing a ghost for the next verse.',
  moon: 'Drag back from your ship and release to aim. Everyone launches at once. Curve around the planet to collect stars. Finish outside the ring and lose a shield. Once out, take turns choosing the moon’s orbit.',
  fuse: 'Run into someone to pass the firecracker. Use WASD, arrows or the joystick. The carrier runs faster and loses a heart at zero. You get a short shield after passing. Once out, drag across the board to blow players along that path.',
  ferry: 'Pick a boat with a tap or 1–3. Switch in secret until the bell. Riders on the busiest occupied boat lose a heart. The wave hits the first tied boat in its path. Once out, add a visible ghost before the last two seconds.',
  heist: 'Collect gems with WASD, arrows or the joystick. Bank them at the bottom dock. Heavy bags slow you down. Hide behind boats and rocks. The beam spills your bag and costs a heart. Once out, tap a mirror button or press 1–3 to redirect the light.',
  maze: 'Race to the flag in 45 seconds with WASD, arrows or the joystick. Falls cost a second. Finish or choose Give up to tap or click the board and throw rocks. Hits push along the arrow. Giving up ranks you below active racers.',
  territory: 'Sprint across the 16 × 10 court with WASD, arrows or the joystick. Steal dry paint by crossing a tile alone. Fresh paint is safe for 0.8 seconds. Own the most tiles after 35 seconds to win.',
  bites: 'Use WASD, arrows or the joystick to collect bites for 35 seconds. Crumbs score 1, berries score 3 and flying fireflies score 7. The highest total wins.',
  platform: 'Keep moving around the 16 × 10 Courtyard with WASD, arrows or the joystick. Each tile falls 1.8 seconds after the first step. Last player standing wins. ' + rocks,
  brink: 'Build speed with WASD, arrows or the joystick. Bump rivals over the edge and dodge incoming rocks. The boundary closes every 8 seconds. Last player standing wins. ' + rocks,
  rope: 'Watch the bar in the center of the wheel. When JUMP! lights up, press Space or tap once. Clear the symbol as it crosses the bottom marker. After three misses, use Boost to speed up the wheel.',
  windup: 'Click or tap the Wind! button as many times as you can in 10 seconds. Only the button counts. Then watch the race. The toy that goes farthest wins.',
  rocket: 'Start on Left, then alternate Left and Right to fuel your rocket for 10 seconds. Use A and D, the left and right arrows, or the two buttons. Each good press adds 10 meters of flight. Farthest wins.',
  runner: 'Jump orange hurdles with W or ↑. Duck purple bars with S or ↓. On phones, tap Jump or Duck. After three hits, aim at a runner with WASD, arrows or the joystick. Press Enter or tap Speed up to make their obstacles faster each hit, up to 3×.',
  pattern: 'Trace three shapes with WASD, arrow keys or the joystick. You get 15 seconds each. Return to the dot or choose Finish shape. A large closed shape of your own can add 1 creativity point to your average accuracy.',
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
export function runnerCue(state, now, runner) {
  if (!runner?.participating) return 'WATCH THE RUNNERS';
  if (!runner.alive) return 'AIM AT A RUNNER · SPEED UP';
  const next = state.entities.find(e => e.owner === runner.id && e.due > now);
  if (!next) return 'KEEP RUNNING';
  const action = next.kind === 'hurdle' ? 'JUMP ↑ / W' : 'DUCK ↓ / S';
  return next.due - now <= RUNNER_CUE_MS ? `${action} NOW!` : `NEXT: ${action}`;
}
export function jumpArc(at, now, duration = RUN_JUMP_MS) {
  if (at < 0 || now < at || now >= at + duration) return 0;
  const t = (now - at) / duration;
  return 4 * t * (1 - t);
}
