import { ROOMS, SWING_MS, craneX, massOffset, stackSubject } from '../shared/stack.js';
import { fieldSurface, scatter, sceneryFrame } from './field-surface.js';
import { CREAM, GOLD, INK, ridge } from './landscape.js';

// Half-resolution pixel art. A story is always 19 pixels high, leaving room
// for the trolley and its load even on the tenth drop.
const BASE = 275, STORY = 19, HOOK = 68, FALL_MS = 390;
const RED = '#de4240', RUST = '#a44132', BRASS = '#fa9c32';
const DIGITS = ['75557', '26227', '71747', '71717', '55711', '74717', '74757', '71111', '75757', '75717'];
const bounded = t => Math.max(0, Math.min(1, t));

function sky(p, width, height) {
  const { box, oval } = p, random = scatter(4201);
  for (const [i, color] of ['#4189b0','#529dc0','#6bb9cc','#8ed6d6','#ade1d5','#ffebc1','#ffcc92','#f19778'].entries()) {
    box(color, 0, i * 24, width, height - i * 24);
  }
  for (const [radius, color] of [[47,'#fffaad33'],[37,'#ffed9c'],[32,'#fff8c3']]) oval(color, 264, 115, radius);
  for (let i = 0; i < 15; i++) {
    const x = random(width), y = 28 + random(100);
    oval('#fef9ce88', x, y, random(29) + 11, 2);
    oval('#fdfbdd88', x - 5, y - 2, random(12) + 7, 4);
    box('#fff4d488', x + 15, y + 3, 30);
  }
  ridge(p, width, 218, 68, ['#d58376','#e89b75','#fbbc81'], 33);
  ridge(p, width, 224, 51, ['#936e80','#b87071','#e19273'], 54);
  for (let x = -3; x < width; x += 12) {
    const top = 180 + random(38);
    box('#745c79', x, top, 13, 81);
    box('#a86f7b', x, top, 8, 81);
    box('#ea9e7c', x, top, 13);
    box('#805573', x + 2, top - 5, 3, 6);
    for (let y = top + 5; y < 224; y += 5) {
      for (let j = 0; j < 2; j++) box(random(4) ? '#805676' : CREAM, x + 2 + 3 * j, y, 2, 3);
    }
  }
  // Yellow truss, steel joints, operator's cab and counterweight.
  for (const x of [86, width - 102]) {
    box(INK, x, 12, 16, BASE);
    box('#995337', x + 1, 14, 14, BASE);
    for (let y = 13; y < BASE; y += 14) {
      for (let j = 0; j < 11; j++) {
        box(BRASS, x + 2 + j, y + j, 3, 3);
        box(GOLD, x + 12 - j, y + j, 2, 3);
      }
    }
    for (const u of [x + 1, x + 12]) {
      box(GOLD, u, 12, 3, BASE);
      box(CREAM, u, 12, 1, BASE);
    }
  }
  box(INK, 58, 6, width - 116, 16);
  box(RUST, 59, 7, width - 118, 13);
  for (let x = 61; x < width - 66; x += 14) {
    for (let i = 0; i < 12; i++) {
      box(BRASS, x + i, 8 + i, 3, 2);
      box(GOLD, x + i, 19 - i, 3, 2);
    }
  }
  box(CREAM, 59, 7, width - 118, 2);
  box(GOLD, 59, 18, width - 118, 2);
  box(INK, 75, 21, 38, 24);
  box(GOLD, 76, 22, 36, 21);
  box('#31546a', 79, 24, 30, 12);
  box('#7dd9db', 80, 25, 27, 7);
  for (const x of [84, 96]) box(INK, x, 24, 2, 12);
  for (let i = 0; i < 4; i++) box('#ad4937', 84 + i * 6, 39, 4, 2);
  box('#424363', 0, 233, width, 87);
  for (let x = 0; x < width; x += 15) {
    box('#635975', x, 234, 14, 16);
    box('#918086', x, 234, 14, 2);
    box('#463950', x + 6, 240, 2, 2);
  }
  box('#7e6a77', 0, 252, width, 68);
  for (let i = 0; i < 620; i++) {
    box(i % 3 ? '#694f65' : '#ac7d75', random(width), 255 + random(65), random(6) + 1, 1);
  }
  for (const x of [10, width - 74]) {
    for (let i = 0; i < 3; i++) {
      box(INK, x + 8 * (2 - i), 262 + i * 11, 32 + 16 * i, 12);
      box(RUST, x + 1 + 8 * (2 - i), 263 + i * 11, 30 + 16 * i, 8);
      box(BRASS, x + 1 + 8 * (2 - i), 263 + i * 11, 30 + 16 * i, 2);
      for (let j = 0; j < 2 + i; j++) box(INK, x + 29 - i * 8 + j * 16, 264 + i * 11, 2, 8);
    }
  }
}

function counters(p, width, floor, subject) {
  const { box, stamp } = p;
  for (const x of [5, width - 56]) {
    box(INK, x, 6, 51, 19);
    box('#333453', x + 1, 7, 49, 16);
    box('#675172', x + 1, 7, 49);
  }
  [...String(floor).padStart(2, '0') + '/10'].forEach((digit, index) => {
    const x = 10 + 9 * index;
    if (digit === '/') {
      for (let y = 0; y < 10; y++) box('#9396bd', x + 5 - y / 2, 10 + y, 2);
    } else [...DIGITS[digit]].forEach((row, y) => {
      for (let col = 0; col < 3; col++) if (row & (4 >> col)) box(index < 2 ? GOLD : CREAM, x + 2 * col, 10 + y * 2, 2, 2);
    });
  });
  for (let i = 0; i < 3; i++) {
    stamp(['.xx.xx.', 'xwxxxxx', 'xxxxxxx', '.xxxxx.', '..xxx..', '...x...'],
      i < subject.hearts ? { x: '#ff5267', w: '#fff0b1' } : { x: '#61567b', w: '#86729b' }, width - 53 + i * 15, 9, 2);
  }
}

function skyline(p, width, players, subject, beat) {
  const { box } = p;
  const rivals = Object.values(players).filter(q => q.participating && q.id !== subject.id);
  rivals.forEach((q, i) => {
    const span = Math.floor(i / 2) * 14 + 7;
    const x = i % 2 ? width - span : span;
    const roof = 234 - 8 * q.tower.length;
    box(INK, x - 6, 232, 13, 5);
    box(q.color, x - 5, 233, 11, 2);
    for (let j = 0; j < q.tower.length; j++) {
      const floor = q.tower[j], v = 226 - 8 * j;
      const u = x + Math.round(floor.x / 62);
      box(INK, u - 5, v, 11, 9);
      box(q.color, u - 4, v + 1, 9, 7);
      box(floor.kind === 1 ? '#77dfb8' : floor.kind === 2 ? RED : '#5c4661', u - 4, v + 1, 9, 2);
      for (const d of [-3, 1]) box(floor.centered ? CREAM : INK, u + d, v + 4, 2, 3);
    }
    box(INK, x, roof - 12, 2, 12);
    if (q.alive) {
      for (let j = 0; j < 8; j++) box(q.color, x + j, roof - 13 + Math.sin(beat + j), 1, 6 - j / 2);
    } else box(CREAM, x - 2, roof - 11, 6, 3);
  });
}

function room(p, x, bottom, kind, color, weight, centered) {
  const { box, oval } = p;
  const half = ROOMS[kind].half / 2, y = bottom - STORY;
  box(INK, x - half, y, half * 2, STORY);
  box(color, x - half + 1, y + 1, half * 2 - 2, 16);
  box('#66335466', x - half + 1, y + 1, half * 2 - 2, 16);
  if (kind === 1) {
    // Glass bays, seedlings and a large clay planter on the weighted end.
    for (let i = -24; i <= 24; i += 8) {
      box('#285769', x + i - 3, y + 2, 7, 14);
      box('#6ad7c8', x + i - 3, y + 3, 6, 12);
      box('#cef2c4', x + i - 2, y + 3, 2, 5);
      oval('#11975a', x + i - 2, y + 12, 2, 3);
      oval('#a5db48', x + i + 1, y + 10, 2, 2);
    }
    const pot = x + Math.sign(weight) * 17;
    oval('#136850', pot, y + 7, 8, 6);
    oval('#69be4c', pot - 2, y + 5, 5, 4);
    box(INK, pot - 7, y + 10, 14, 7);
    box('#bd4a31', pot - 6, y + 11, 12, 5);
    box('#ff9b44', pot - 8, y + 10, 16, 2);
  } else if (kind === 2) {
    // The striped awning overhangs a narrower brick shop.
    box('#853d49', x - 19, y + 2, 38, 15);
    for (let i = -6; i <= 6; i++) {
      const stripe = i % 2 ? RED : CREAM;
      box(INK, x + 5 * i - 3, y + 2, 7, 7);
      box(stripe, x + 5 * i - 2, y + 2, 5, 5);
      oval(stripe, x + i * 5, y + 6, 2);
    }
    for (const offset of [-11, 0, 11]) {
      oval(GOLD, x + offset, y + 13, 5, 2);
      box(CREAM, x + offset - 2, y + 11, 4);
      box(RUST, x + offset, y + 11, 1, 2);
    }
  } else {
    for (const offset of [-18, 0, 18]) {
      const u = x + offset;
      box(INK, u - 6, y + 3, 12, 11);
      box('#ffda88', u - 5, y + 4, 10, 9);
      box(CREAM, u - 5, y + 4, 10, 4);
      box('#8b5052', u - 1, y + 3, 2, 11);
      box('#703945', u - 7, y + 14, 14, 2);
      box(color, u - 7, y + 13, 14);
    }
  }
  box(color, x - half + 1, y + 1, half * 2 - 2);
  box('#673645', x - half + 1, bottom - 2, half * 2 - 2);
  if (centered) {
    oval(INK, x, y + 9, 5);
    p.stamp(['..y..', '.yyy.', 'yywyy', '.yyy.', '..y..'], { y: GOLD, w: CREAM }, x - 2, y + 7);
  }
}

function trolley({ box, oval }, x, released) {
  box(INK, x - 15, 12, 30, 14);
  box(GOLD, x - 14, 13, 28, 10);
  for (let i = 0; i < 4; i++) {
    for (let y = 0; y < 7; y++) box(INK, x - 10 + i * 6 - y / 2, 15 + y, 3);
  }
  for (const s of [-1, 1]) {
    oval(INK, x + s * 9, 11, 4);
    oval('#9397ad', x + s * 9, 11, 2);
    for (let i = 0; i < 20; i++) {
      box(INK, x + s * (6 + i / 2), 26 + i * (released ? .35 : 1), 2, 2);
    }
    box(BRASS, x + s * 16 - 2, released ? 32 : 46, 6, 4);
  }
}

function target(p, x, y, half, aim, available, beat) {
  const { box, stamp } = p;
  box(INK, x - half, y - 3, 2 * half, 5);
  box('#65ffca', x - half, y - 2, 2 * half, 2);
  box(CREAM, x - 7, y - 3, 14, 4);
  for (const s of [-1, 1]) box(INK, x + s * half - 1, y - 7, 3, 8);
  if (!available) return;
  for (let v = HOOK + 12; v < y - 6; v += 7) {
    box('#17183299', aim - 1, v, 3, 5);
    box(CREAM, aim, v, 1, 4);
  }
  const diamond = ['...#...', '..#y#..', '.#yyy#.', '#yywyy#', '.#yyy#.', '..#y#..', '...#...'];
  stamp(diamond, { '#': INK, y: GOLD, w: CREAM }, aim - 7, HOOK + (beat % 2), 2);
}

function site(p, width, height) {
  const { box, oval } = p;
  sky(p, width, height);
  const restore = p.copy();
  let frame;
  return (state, now, me) => {
    const subject = stackSubject(state, me);
    const tick = Math.floor(now / 16);
    if (!subject || frame === tick) return;
    frame = tick;
    restore();
    const beat = sceneryFrame(now, 120);
    for (const n of [0, 1, 2, 3]) {
      const x = (beat + 13 * n + 10) % (width + 20) - 10, y = 76 + 4 * Math.abs(n - 2);
      for (const s of [-1, 1]) {
        box(INK, x + s, y, 2);
        box(INK, x + 3 * s, y - Number(beat % 5 < 3), 2);
      }
    }
    skyline(p, width, state.players, subject, beat);
    counters(p, width, state.stackFloor, subject);
    const cx = width / 2;
    oval('#2c204c66', cx, BASE + 18, 57, 7);
    box(INK, cx - 29, BASE, 58, 21);
    box('#a88776', cx - 28, BASE + 1, 56, 18);
    box(subject.color, cx - 28, BASE + 2, 56, 5);
    for (let d = -24; d < 24; d += 7) box('#625766', cx + d, BASE + 11, 4, 4);
    const { stackResult: result, tower, actionAtMs } = subject;
    const age = now - actionAtMs, landed = result === 'landed' || result === 'centered';
    const count = tower.length - Number(landed);
    let roofX = 0, half = ROOMS[0].half;
    for (let i = 0; i < count; i++) {
      const floor = tower[i];
      room(p, cx + floor.x / 2, BASE - i * STORY, floor.kind, subject.color, massOffset(floor.kind, roofX), floor.centered);
      roofX = floor.x;
      half = ROOMS[floor.kind].half;
    }
    const roofY = BASE - count * STORY;
    const kind = state.stackRoom, weight = massOffset(kind, roofX);
    const carried = !result && subject.alive;
    const x = cx + (carried ? craneX(state, now) : subject.stackDropX) / 2;
    trolley(p, x, !carried);
    if (carried || result === 'miss' || (landed && age < FALL_MS)) {
      target(p, cx + roofX / 2, roofY, half / 2, x + weight / 2, carried, beat);
    }
    if (carried || landed || (result === 'miss' && age < FALL_MS)) {
      const t = carried ? 0 : bounded(age / FALL_MS);
      const finalX = landed ? cx + tower[count].x / 2 : x;
      const v = HOOK + (roofY - HOOK) * t * t;
      room(p, x + (finalX - x) * t, v, kind, subject.color, weight, t === 1 && result === 'centered');
      if (carried) box(GOLD, x - ROOMS[kind].half / 2, HOOK - 2, ROOMS[kind].half, 2);
    }
    if (result === 'miss' && age >= FALL_MS) {
      const t = bounded((age - FALL_MS) / 460);
      const side = Math.sign(x + weight / 2 - cx - roofX / 2);
      for (let j = 0; j < 22; j++) {
        const u = x + side * (t * 25 + (j * 29 % 46) - 18);
        const v = roofY + (BASE + 20 - roofY) * t * t - (j % 5) * 3 - 24 * Math.sin(t * Math.PI);
        box(INK, u, v, 7, 6);
        box([subject.color, RED, GOLD, CREAM][j % 4], u + 1, v + 1, 5, 4);
      }
    }
    if (landed && age > FALL_MS && age < FALL_MS + 450) {
      const t = (age - FALL_MS) / 450;
      for (let i = 0; i < 12; i++) {
        const u = x + (i % 2 ? -1 : 1) * (22 + t * (i + 24));
        const v = roofY - Math.sin(t * Math.PI) * (i + 8);
        oval(result === 'centered' ? GOLD : CREAM, u, v, 2);
      }
    }
    const left = state.gameStage === 'swing' ? bounded((state.stageEndsMs - now) / SWING_MS) : 0;
    box(INK, 79, height - 14, width - 158, 9);
    box(left < .25 ? '#ff5c57' : '#78efc0', 81, height - 12, (width - 162) * left, 5);
  };
}

export function drawStack(g, state, pad, now, localId) {
  fieldSurface(g.scene, 'sunrise-works', site)(state, now, state.players[localId]);
}
