import { PLAYER_RADIUS, STEP_MS } from '../shared/constants.js';
import {
  ALL_CAPS, ALL_STARS, BALL_RADIUS, CAPS, CENTER_PORTAL, GATE, GROVE, GROVE_EXIT, GROVE_TUNE,
  HOME_TUNE, HOUSES, OBSERVATORY, PIANO, PLATES, POSTS, STARS, VILLAGE, WATERFALL,
  inside, moveVillage, near, slide,
} from '../shared/lobby.js';
import { BallState } from './state.js';

function resetBall(state) {
  state.ball = new BallState({ x: VILLAGE.width / 2, y: VILLAGE.height / 2 });
}

function resetPlayground(state, mapName) {
  Object.assign(state, { mapName, gateOpen: false, plates: 0, waterfallLit: false,
    pianoNotes: 0, starPortal: '', litStars: 0, litCaps: 0 });
  if (mapName === 'Village') resetBall(state);
  return { gateUntil: 0, stuckMs: 0, showUntil: 0, recent: '', musicians: new WeakMap(), inPortal: new WeakSet() };
}

export function openVillage(state) {
  Object.assign(state, { columns: VILLAGE.columns, rows: VILLAGE.rows, cellSize: VILLAGE.tileSize });
  state.tiles.clear();
  state.tileGoneAtMs.clear();
  return resetPlayground(state, 'Village');
}

export function placeInLobby(player, seat) {
  player.x = 240 + seat % 4 * 96;
  player.y = 144 + Math.floor(seat / 4) * 72;
  player.jumpedAtMs = -1;
  player.windUntilMs = 0;
}

function travel(state, village, destination) {
  Object.assign(village, resetPlayground(state, destination));
  // Keep the shortcut earned by this party until a new session resets the lobby.
  state.waterfallLit = destination === 'Village';
  let seat = 0;
  for (const p of state.players.values()) placeInLobby(p, seat++);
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

const homeSong = HOME_TUNE.join('');
const groveSong = GROVE_TUNE.join('');

function playNote(musician, note) {
  musician.recent = (musician.recent + note).slice(-Math.max(homeSong.length, groveSong.length));
  if (musician.recent.endsWith(homeSong)) return 'Village';
  if (musician.recent.endsWith(groveSong)) return GROVE;
}

function updatePiano(state, village, players) {
  let notes = 0, pressed = 0, destination;
  for (const player of players) {
    const note = 1 + PIANO.findIndex(k => player.x >= k.x && player.x < k.x + k.width &&
      player.y >= k.y && player.y < k.y + k.height);
    let musician = village.musicians.get(player);
    if (!musician) {
      musician = { note: 0, recent: '' };
      village.musicians.set(player, musician);
    }
    if (note) notes |= 1 << (note - 1);
    // A visitor can finish a tune even when friends are improvising alongside.
    if (note && note !== musician.note) {
      pressed |= 1 << (note - 1);
      destination = playNote(musician, note) || destination;
    }
    musician.note = note;
  }
  // Friends can also take turns. A chord has no ordering, so it cannot
  // supply several consecutive notes merely because of player join order.
  pressed &= ~state.pianoNotes;
  if (pressed && !(pressed & (pressed - 1))) {
    const shared = playNote(village, Math.log2(pressed) + 1);
    destination ||= shared;
  } else if (pressed) village.recent = '';
  state.pianoNotes = notes;

  if (destination && destination !== state.starPortal) {
    state.starPortal = destination;
    // Opening or redirecting the door under a player must not whisk them away.
    village.inPortal = new WeakSet([...state.players.values()].filter(p => near(p, CENTER_PORTAL)));
  }
}

function lightUp(players, village, now, bits, objects, all, duration) {
  if (bits === all) return now >= village.showUntil ? 0 : bits;
  objects.forEach((object, i) => {
    if (players.some(p => near(p, object, 28))) bits |= 1 << i;
  });
  if (bits === all) village.showUntil = now + duration;
  return bits;
}

export function updateVillage(state, village, inputs) {
  const now = state.tick * STEP_MS;
  const players = [...state.players.values()].filter(p => p.connected);
  for (const p of players) {
    Object.assign(p, moveVillage(p, inputs.get(p.id), STEP_MS, now, state.gateOpen, state.mapName));
  }
  if (state.mapName === OBSERVATORY) {
    updatePiano(state, village, players);
    if (state.starPortal) {
      for (const p of players) {
        if (!near(p, CENTER_PORTAL)) village.inPortal.delete(p);
        else if (!village.inPortal.has(p)) return travel(state, village, state.starPortal);
      }
    }
    state.litStars = lightUp(players, village, now, state.litStars, STARS, ALL_STARS, 6000);
    return;
  }
  if (state.mapName === GROVE) {
    if (players.some(p => near(p, GROVE_EXIT))) return travel(state, village, OBSERVATORY);
    state.litCaps = lightUp(players, village, now, state.litCaps, CAPS, ALL_CAPS, 8000);
    return;
  }

  moveBall(state, village);
  // The ball's center has to clear the open gate. The surprise stays unlocked
  // even after the ball bounces out or returns to the square.
  if (state.gateOpen && state.ball.y < GATE.y && state.ball.x > GATE.x && state.ball.x < GATE.x + GATE.width) {
    state.waterfallLit = true;
  }
  if (state.waterfallLit && players.some(p => inside(p, WATERFALL, PLAYER_RADIUS))) {
    return travel(state, village, OBSERVATORY);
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
