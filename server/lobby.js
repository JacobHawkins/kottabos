import { PLAYER_RADIUS, STEP_MS } from '../shared/constants.js';
import { BALL_RADIUS, GATE, HOUSES, PLATES, POSTS, VILLAGE, inside, moveVillage, slide } from '../shared/lobby.js';
import { BallState } from './state.js';

function resetBall(state) {
  state.ball = new BallState({ x: VILLAGE.width / 2, y: VILLAGE.height / 2 });
}

export function openVillage(state) {
  Object.assign(state, { columns: VILLAGE.columns, rows: VILLAGE.rows, cellSize: VILLAGE.tileSize,
    mapName: 'Village', gateOpen: false, plates: 0 });
  state.tiles.clear();
  state.tileGoneAtMs.clear();
  resetBall(state);
  return { gateUntil: 0, stuckMs: 0 };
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

export function updateVillage(state, village, inputs) {
  const now = state.tick * STEP_MS;
  for (const p of state.players.values()) {
    if (p.connected) Object.assign(p, moveVillage(p, inputs.get(p.id), STEP_MS, now, state.gateOpen));
  }
  moveBall(state, village);
  const objects = [...state.players.values()].filter(p => p.connected);
  objects.push(state.ball);
  state.plates = PLATES.reduce((bits, pad, i) =>
    objects.some(p => Math.hypot(pad.x - p.x, pad.y - p.y) < 22) ? bits | (1 << i) : bits, 0);
  if (state.plates === 3) village.gateUntil = now + 6000;
  // Never shut the gate on a character, including one awaiting recovery.
  const enclosure = { ...GATE, y: 0, height: GATE.y + GATE.height };
  state.gateOpen = now < village.gateUntil || inside(state.ball, enclosure, BALL_RADIUS) ||
    [...state.players.values()].some(p => inside(p, enclosure, PLAYER_RADIUS));
}
