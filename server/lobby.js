import { PLAYER_RADIUS, STEP_MS } from '../shared/constants.js';
import {
  ALL_STARS, BALL_RADIUS, GATE, HOUSES, OBSERVATORY, PIANO, PLATES, POSTS, STARS, VILLAGE, WATERFALL,
  inside, moveVillage, slide,
} from '../shared/lobby.js';
import { BallState } from './state.js';

function resetBall(state) {
  state.ball = new BallState({ x: VILLAGE.width / 2, y: VILLAGE.height / 2 });
}

export function openVillage(state) {
  Object.assign(state, { columns: VILLAGE.columns, rows: VILLAGE.rows, cellSize: VILLAGE.tileSize,
    mapName: 'Village', gateOpen: false, plates: 0, waterfallLit: false, pianoNotes: 0, litStars: 0 });
  state.tiles.clear();
  state.tileGoneAtMs.clear();
  resetBall(state);
  return { gateUntil: 0, stuckMs: 0, showerUntil: 0 };
}

export function placeInLobby(player, seat) {
  player.x = 240 + seat % 4 * 96;
  player.y = 144 + Math.floor(seat / 4) * 72;
  player.jumpedAtMs = -1;
}

function moveBall(state, village) {
  const ball = state.ball;
  for (const player of state.players.values()) {
    if (!player.connected) continue;
    const dx = ball.x - player.x, dy = ball.y - player.y;
    const distance = Math.hypot(dx, dy);
    if (!distance || distance > PLAYER_RADIUS + BALL_RADIUS) continue;
    // One impulse when contact begins. A ball already escaping carries on.
    if ((dx * ball.vx + dy * ball.vy) / distance < 150) {
      ball.vx = dx * 410 / distance;
      ball.vy = dy * 410 / distance;
    }
  }
  const dx = ball.vx * STEP_MS / 1000, dy = ball.vy * STEP_MS / 1000;
  const next = slide(ball, dx, dy, BALL_RADIUS, state.gateOpen);
  const pinned = Math.hypot(next.x - ball.x, next.y - ball.y) < 1;
  ball.vx *= next.x === ball.x + dx ? .953 : -.74;
  ball.vy *= next.y === ball.y + dy ? .953 : -.74;
  if (Math.hypot(ball.vx, ball.vy) < 4) ball.vx = ball.vy = 0;
  Object.assign(ball, next);

  // Restore a ball trapped in a corner or pinned against a wall. Let it sit
  // on a switch so two people can take turns exploring the open gate.
  const atEdge = next.x <= 24 || next.x >= VILLAGE.width - 24 ||
    next.y <= 24 || next.y >= VILLAGE.height - 24;
  const atWall = [...HOUSES, ...POSTS].some(box => inside(ball, box, 24)) || (!state.gateOpen && inside(ball, GATE, 24));
  village.stuckMs = atEdge || atWall || (pinned && (ball.vx || ball.vy)) ? village.stuckMs + STEP_MS : 0;
  if (village.stuckMs >= 3000) {
    resetBall(state);
    village.stuckMs = 0;
  }
}

function updateObservatory(state, village, players, now) {
  let notes = 0;
  for (const player of players) {
    const key = PIANO.findIndex(k => player.x >= k.x && player.x < k.x + k.width &&
      player.y >= k.y && player.y < k.y + k.height);
    if (key !== -1) notes |= 1 << key;
  }
  state.pianoNotes = notes;

  if (state.litStars === ALL_STARS) {
    if (now >= village.showerUntil) state.litStars = 0;
    return;
  }
  STARS.forEach((star, i) => {
    if (players.some(p => Math.hypot(p.x - star.x, p.y - star.y) < 28)) state.litStars |= 1 << i;
  });
  if (state.litStars === ALL_STARS) village.showerUntil = now + 6000;
}

export function updateVillage(state, village, inputs) {
  const now = state.tick * STEP_MS;
  const players = [...state.players.values()].filter(p => p.connected);
  for (const p of players) {
    Object.assign(p, moveVillage(p, inputs.get(p.id), STEP_MS, now, state.gateOpen, state.mapName));
  }
  if (state.mapName === OBSERVATORY) return updateObservatory(state, village, players, now);

  moveBall(state, village);
  // The ball's center has to clear the open gate. The surprise stays unlocked
  // even after the ball bounces out or returns to the square.
  if (state.gateOpen && state.ball.y < GATE.y && state.ball.x > GATE.x && state.ball.x < GATE.x + GATE.width) {
    state.waterfallLit = true;
  }
  if (state.waterfallLit && players.some(p => inside(p, WATERFALL, PLAYER_RADIUS))) {
    Object.assign(state, { mapName: OBSERVATORY, waterfallLit: false, gateOpen: false, plates: 0 });
    let seat = 0;
    for (const p of state.players.values()) placeInLobby(p, seat++);
    return;
  }
  const objects = [...players, state.ball];
  state.plates = PLATES.reduce((bits, pad, i) =>
    objects.some(p => Math.hypot(pad.x - p.x, pad.y - p.y) < 22) ? bits | (1 << i) : bits, 0);
  if (state.plates === 3) village.gateUntil = now + 6000;
  // Never shut the gate on a character, including one awaiting recovery.
  const enclosure = { ...GATE, y: 0, height: GATE.y + GATE.height };
  state.gateOpen = now < village.gateUntil || inside(state.ball, enclosure, BALL_RADIUS) ||
    [...state.players.values()].some(p => inside(p, enclosure, PLAYER_RADIUS));
}
