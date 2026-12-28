import { normalizeInput } from '../../shared/movement.js';
import { action, DOOR, FURNITURE, grips, holders, move, ROOMS, RUG, WALL } from '../../shared/moving.js';
import { GameState, Piece } from './moving-state.js';
import { prepareTeam, playTeam, teamResult } from './coop.js';
import { validAction } from './arcade-common.js';
import { credit } from './activity.js';

const QUARTER = Math.PI / 2, SWIVEL = 420;

function unpack(state, round, index, count) {
  const { runs } = round;
  const hands = Math.max(2, Math.floor((count + runs.length - 1 - index) / runs.length));
  const run = runs[index];
  const row = runs.length === 1 ? 1 : runs.length === 2 ? index * 2 : index;
  const ordinal = run % 4;
  const kind = ['couch', 'fridge', 'piano', 'cabinet'][(index + ordinal) % 4];
  // The last horizontal load is packed crooked. Stagger the bays so the
  // third and fourth grips of adjacent teams stay clearly separated.
  const offset = runs.length > 1 && ordinal === 2;
  const piece = new Piece({
    kind: hands > 2 && ordinal === 0 && index === 0 ? 'table' : kind, hands,
    x: offset && row === 1 ? 160 : 112,
    y: ROOMS[row] + (offset ? (1 - row) * 32 : 0),
    angle: ordinal % 2 ? QUARTER : 0,
    room: runs.length === 1 ? [1, 0, 2, 1][ordinal] : row,
  });
  if (state.moving.pieces.length === index) state.moving.pieces.push(piece);
  else state.moving.pieces[index] = piece;
  return piece;
}

export function createRound(state) {
  const count = [...state.players.values()].filter(p => p.connected).length;
  const groups = Math.max(1, Math.min(3, Math.floor(count / 2)));
  const round = prepareTeam(state, 'Primrose Place', 60_000, groups * 4, 'pieces');
  round.runs = Array(groups).fill(0);
  round.move = move;
  state.moving = new GameState();
  for (let i = 0; i < groups; i++) {
    const piece = unpack(state, round, i, count);
    grips(piece).forEach((grip, j) => {
      const p = state.players.get(round.participantIds[i + groups * j]);
      if (p) Object.assign(p, grip, { haul: 0, lane: j });
    });
  }
  return round;
}

export function act(state, p, input, round) {
  if (!round || round.outcome || !validAction(state, p, input, 'moving') ||
      state.players.get(p.id) !== p || !round.participantIds.includes(p.id)) return;
  const allowed = action(state, p, input.action === 'turn' ? 1 : 0);
  if (!allowed || allowed.action !== input.action || allowed.previous !== input.previous) return;
  if (input.action === 'grab') {
    if (allowed.index !== input.index || allowed.lane !== input.lane) return;
    const piece = state.moving.pieces[allowed.index];
    Object.assign(p, grips(piece)[allowed.lane], { haul: allowed.index + 1, lane: allowed.lane });
  } else if (input.action === 'drop') {
    p.haul = 0;
  } else {
    const piece = state.moving.pieces[p.haul - 1];
    piece.target = (Math.round(piece.angle / QUARTER) + 1) * QUARTER;
    piece.turnUntil = state.roundElapsedMs + SWIVEL;
  }
  p.actionAtMs = state.roundElapsedMs;
}

// Project both axes of the furniture onto the wall. An angled piano
// needs more clearance than a couch. A jam only blocks the offending axis.
function fits(piece, x, y, angle) {
  const { length, depth } = FURNITURE[piece.kind];
  const sin = Math.abs(Math.sin(angle)), cos = Math.abs(Math.cos(angle));
  const dx = length * cos + depth * sin, dy = length * sin + depth * cos;
  if (x < dx + 12 || x > 564 - dx || y < dy + 6 || y > 378 - dy) return false;
  if (x + dx < WALL - 10) return true;
  const margin = x - dx <= WALL + 10 ? DOOR : 58;
  return ROOMS.some(center => Math.abs(y - center) + dy <= margin);
}

function carry(state, piece, crew, inputs, step) {
  const now = state.roundElapsedMs;
  if (now - piece.bumpedAt < 300) return;
  const pushes = crew.map(p => normalizeInput(inputs?.get(p.id)));
  const moving = pushes.filter(d => Math.hypot(d.x, d.y) > .1);
  const speed = FURNITURE[piece.kind].speed * step / 1000;
  let x = piece.x, y = piece.y, angle = piece.angle;
  if (piece.turnUntil > 0) {
    const left = Math.max(step, piece.turnUntil - now + step);
    angle += (piece.target - angle) * step / left;
    if (now >= piece.turnUntil) piece.turnUntil = 0;
  } else if (moving.length === 1) {
    // A lone mover can swing their end around the opposite handle. Ignore
    // brief differences in arrival time between two players' directions.
    const mover = crew[pushes.indexOf(moving[0])];
    const dx = piece.x - mover.x, dy = piece.y - mover.y;
    const torque = (moving[0].x * dy - moving[0].y * dx) / Math.hypot(dx, dy);
    if (Math.abs(torque) < .35) return;
    const turn = torque * step / 700;
    angle += turn;
    x += dx * (1 - Math.cos(turn)) + dy * Math.sin(turn);
    y += dy * (1 - Math.cos(turn)) - dx * Math.sin(turn);
  } else if (moving.length >= 2) {
    for (const d of pushes) {
      x += d.x * speed / crew.length;
      y += d.y * speed / crew.length;
    }
    const straight = Math.round(angle / QUARTER) * QUARTER;
    if (Math.abs(straight - angle) < .25) angle = straight;
  } else return;

  const fitsX = fits(piece, x, piece.y, angle);
  if (fitsX) piece.x = x;
  const fitsY = fits(piece, piece.x, y, angle);
  if (fitsY) piece.y = y;
  if (fitsX && fitsY) piece.angle = angle;
  else if (now - piece.bumpedAt >= 1100) {
    piece.bumpedAt = now;
    piece.turnUntil = 0;
    piece.bumps++;
    if (piece.kind === 'cabinet' && piece.bumps >= 3) {
      piece.resetAt = now + 1300;
      for (const p of crew) p.haul = 0;
    }
  }
}

function advance(state, round, active, step, inputs) {
  const now = state.roundElapsedMs, groups = round.runs.length;
  for (const id of round.participantIds) {
    const p = state.players.get(id);
    if (p && !p.connected) p.haul = 0;
  }
  for (const [i, piece] of state.moving.pieces.entries()) {
    if (piece.resetAt || piece.delivered) {
      if (piece.resetAt && now >= piece.resetAt) unpack(state, round, i, active.length);
      continue;
    }
    const crew = holders(state, i);
    // Lost hands are replaceable. Keep existing grips when a helper drops.
    const need = Math.max(2, Math.floor((active.length + groups - 1 - i) / groups));
    if (piece.hands > need) {
      piece.hands = Math.max(need, crew.length);
      crew.sort((a, b) => a.lane - b.lane).forEach((p, lane) => { p.lane = lane; });
    }
    if (crew.length === piece.hands) carry(state, piece, crew, inputs, step);
    const points = grips(piece);
    for (const p of crew) Object.assign(p, points[p.lane]);
    if (piece.resetAt || Math.hypot(piece.x - RUG, piece.y - ROOMS[piece.room]) > 43) continue;
    for (const p of crew) {
      credit(round, p.id, 'furniture');
      p.haul = 0;
      p.jumpedAtMs = now;
    }
    piece.delivered = true;
    if (++round.runs[i] < 4) piece.resetAt = now + 900;
    if (++state.team.done === state.team.goal) return teamResult(state, round, 'cleared', 'Home sweet home!');
  }
}

export function updateRound(state, round, frame) {
  return playTeam(state, round, frame, (s, r, active, step) => advance(s, r, active, step, frame.inputs));
}
