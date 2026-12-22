import { FILM, FOCUS, FRAME, SUBJECTS, photoValue, subjectX } from '../shared/safari.js';
import { fieldSurface, scatter, sceneryFrame } from './field-surface.js';
import { CREAM, GOLD, INK, ridge } from './landscape.js';

const DIGITS = [
  ['XXX','X.X','X.X','X.X','XXX'], ['.X.','XX.','.X.','.X.','XXX'],
  ['XXX','..X','XXX','X..','XXX'], ['XXX','..X','XXX','..X','XXX'],
  ['X.X','X.X','XXX','..X','..X'], ['XXX','X..','XXX','..X','XXX'],
  ['XXX','X..','XXX','X.X','XXX'], ['XXX','..X','.X.','.X.','.X.'],
  ['XXX','X.X','XXX','X.X','XXX'], ['XXX','X.X','XXX','..X','XXX'],
];

function number({ stamp, box }, value, x, y, paint, size = 2, plus = false) {
  const digits = String(value);
  let u = x - Math.floor((digits.length * 4 + (plus ? 4 : 0) - 1) * size / 2);
  if (plus) {
    box(paint, u + size, y + size, size, size * 3);
    box(paint, u, y + size * 2, size * 3, size);
    u += 4 * size;
  }
  for (const c of digits) {
    stamp(DIGITS[c], { X: paint }, u, y, size);
    u += 4 * size;
  }
}

function acacia({ box, oval }, x, y, size, random, dark) {
  const ink = dark ? '#271d3d' : '#874265', shade = dark ? '#493055' : '#a2495c';
  const h = Math.round(size * .72);
  for (let i = 0; i < h; i++) {
    const drift = Math.round(Math.sin(i / h * 5) * size / 16);
    const r = Math.max(1, Math.floor(size / 16 * (1 - i / h)));
    box(ink, x + drift - r, y - i, 2 * r + 2);
    if (dark) box('#9d4856', x + drift + r, y - i);
  }
  for (let j = 0; j < 5; j++) {
    const dx = (j - 2) * size * .28;
    const dy = random(Math.ceil(size / 8)) + Math.abs(j - 2) * size / 13;
    for (let i = 0; i < h; i++) {
      const t = i / h;
      box(ink, x + Math.round(size / 30 + t * dx), y - h * (.56 + t * .44) + t * dy,
        Math.ceil(size / 21), Math.ceil(size / 25));
    }
    const w = Math.ceil(size * .28);
    oval(ink, x + dx, y - h + dy, w, Math.ceil(w * .36));
    oval(shade, x + dx, y - h + dy - 2, w - 1, Math.ceil(w * .27));
    for (let i = 0; i < w * 2; i++) {
      oval(random(3) ? ink : shade, x + dx + random(w * 2) - w, y - h + dy - random(Math.ceil(w / 3)), 3, 2);
    }
  }
}

function plains(p, width, height, pad) {
  const { box, oval } = p, random = scatter(9907);
  box('#653965', 0, 0, width, height);
  for (const [i,c] of ['#935275','#ce5a6d','#ef715f','#f89355','#ffb957','#ffda83'].entries()) {
    box(c, 0, 12 + i * 14, width, 55);
  }
  oval('#ffcb6e', 93, 75, 43);
  oval(CREAM, 93, 75, 37);
  for (let i = 0; i < 22; i++) {
    const x = random(width), y = 7 + random(76);
    box('#ffae78', x, y, 16 + random(40), 3);
    box('#f48a66', x + 12, y - 3, 20, 3);
    box('#ffbe85', x - 11, y + 5, 24);
  }
  ridge(p, width, 110, 32, ['#b74e68','#dd635b','#f08761'], 85);
  ridge(p, width, 122, 29, ['#763b59','#91405a','#c55664'], 171);
  for (let i = 0; i < 13; i++) acacia(p, random(width), 118, 15 + random(20), random, false);
  box('#df7353', 0, 117, width, height);
  for (const [i, paint] of ['#e98a55','#ffae54','#d96f45','#ab4b47','#843e4b','#50294a'].entries()) {
    for (let x = 0; x < width; x += 3) {
      const y = 126 + i * 21 + Math.floor(4 * Math.sin(i + x / 32));
      box(paint, x, y, 3, 40);
    }
  }
  for (let i = 0; i < 800; i++) {
    const x = random(width), y = random(98) + 120;
    box(random(2) ? '#fff29166' : '#62334e66', x, y, 1 + random(9));
  }
  acacia(p, 383, 173, 109, random, true);
  acacia(p, 46, 164, 68, random, true);
  for (let i = 0; i < 350; i++) {
    const x = random(width), y = 146 + random(127), h = 1 + random(y > 216 ? 14 : 4);
    const color = y > 216 ? INK : random(3) ? '#9c4450' : '#ffcf5d';
    box(color, x, y, 2, h);
    box(color, x - 2, y + 2, 1, h);
    if (i % 4 === 0) box(color, x - 1, y - 2, 2, 3);
  }
  const restore = p.copy();
  const dust = Array.from({ length: 42 }, () => [random(width), 118 + random(101)]);
  return (state, me, now) => {
    restore();
    const beat = sceneryFrame(now, 80);
    for (const [x, y] of dust) box('#ffdd9588', (x + beat) % width, y + Math.sin((beat + x) / 3) * 2, 2, 1);
    for (const subject of state.entities) {
      const x = pad + Math.round(subjectX(subject, now) / 2);
      const y = pad + subject.y / 2;
      const side = Math.sign(subject.power);
      if (subject.kind === 'bird') kingfisher(p, x, y, side, beat);
      else mammal(p, x, y, side, subject.kind, beat);
    }
    camera(p, width, height, me, now);
    for (const subject of state.entities) {
      const x = pad + Math.round(subjectX(subject, now) / 2);
      const y = pad + subject.y / 2;
      const value = photoValue(subject, now);
      const doubled = value > SUBJECTS[subject.kind];
      const paint = doubled ? GOLD : value ? '#bfffb3' : '#cebac1';
      const u = x - Math.sign(subject.power) * 26;
      box(INK, u - 10, y - 19, 21, 13);
      if (doubled) box(paint, u - 10, y - 6, 21, 2);
      number(p, value || SUBJECTS[subject.kind], u, y - 17, paint);
    }
  };
}

function mammal({ oval, box }, x, y, side, kind, beat) {
  const zebra = kind === 'zebra', cat = kind === 'lion';
  const sub = zebra ? '#91899b' : cat ? '#a8502e' : '#9e4c3c';
  const fur = zebra ? '#fff4d6' : cat ? '#ffac31' : '#e88247';
  const u = dx => x + dx * side;
  const phase = (beat % 8) / 8 * Math.PI * 2, step = Math.round(Math.cos(phase) * 4);
  const legs = cat ? 12 : zebra ? 15 : 16;
  oval('#51274280', x, y + legs, 24, 4);
  y -= Math.round(Math.abs(Math.sin(phase)) * 2);
  // Far legs pass behind the torso, then the two near hooves swing through.
  for (const layer of [-1, 1]) {
    for (const end of [-1, 1]) {
      const hip = end * 10, foot = hip + step * layer * end;
      const reach = legs - (layer * end * Math.sin(phase) > 0 ? 3 : 0);
      for (let j = 0; j < reach; j++) {
        const px = u(hip + (foot - hip) * j / reach);
        box(INK, px - 2, y + j, 5, 3);
        box(layer > 0 ? fur : sub, px - 1, y + j, 3, 2);
      }
    }
  }
  const tail = Math.round(Math.sin(phase) * 2);
  for (let i = 0; i < 12; i++) box(INK, u(-13 - i), y - 4 + Math.round((i * .6) + i * tail / 10), 3, 2);
  oval(INK, u(-24), y + 4 + tail, 2, 3);
  oval(INK, x, y, 18, zebra ? 9 : 8);
  oval(fur, x, y, 16, zebra ? 7 : 6);
  if (zebra) {
    for (let j = -2; j <= 2; j++) for (let k = -6; k <= 6; k++) {
      box(INK, u(5 * j + (k + 6) * .25), y + k, 2);
    }
  } else oval(cat ? '#ffda6d' : CREAM, x, y + 4, 10, 2);
  if (cat) {
    const a = u(16);
    oval(INK, a, y - 3, 12, 12);
    oval('#8b332c', a, y - 3, 11);
    oval('#d65020', a, y - 6, 10, 7);
    for (const dx of [12, 23]) {
      oval(INK, u(dx), y - 10, 3);
      oval(GOLD, u(dx), y - 10, 2);
    }
    oval(GOLD, u(19), y - 4, 7, 6);
    oval(CREAM, u(23), y - 1, 5, 3);
    box(INK, u(19), y - 6, 2, 2);
    box(INK, u(25) - 1, y - 3, 3, 2);
  } else {
    for (let i = 0; i < 13; i++) {
      box(INK, u(11 + i / 2) - 5, y - i, 11, 4);
      box(zebra && i % 5 < 2 ? INK : fur, u(12 + i / 2) - 4, y - i, 7, 3);
    }
    for (const k of [0, 4]) {
      for (let i = 0; i < (zebra ? 5 : 10); i++) box(INK, u(16 + k - i / 2), y - 16 - i, 2, 2);
    }
    oval(INK, u(20), y - 12, 8, 6);
    oval(fur, u(20), y - 12, 6, 5);
    oval(zebra ? INK : CREAM, u(25), y - 9, 5, 3);
    box(INK, u(20), y - 14, 2, 3);
    box(INK, u(28), y - 10, 2, 2);
  }
}

function kingfisher({ oval, box }, x, y, side, beat) {
  const swing = Math.sin(beat * Math.PI / 3);
  y += Math.round(2 * swing);
  oval('#ffe68477', x, y, 23);
  oval(INK, x, y, 15, 7);
  oval('#39dfdc', x, y, 13, 6);
  oval('#fff1bd', x + 4 * side, y + 3, 8, 3);
  for (let i = 0; i < 13; i++) {
    const wing = Math.round((6 + i) * swing);
    box(INK, x - i * side, y + wing - 5, 3, 10);
    box(i % 4 ? '#2d7cb6' : '#3bdacd', x - i * side, y + wing - 4, 2, 8);
    box('#1b436d', x - side * (9 + i), y + i / 3, 3, 4);
  }
  oval(INK, x + side * 11, y - 4, 7);
  oval('#57f7e7', x + side * 11, y - 4, 6);
  oval(INK, x + side * 13, y - 6, 2);
  for (let i = 0; i < 10; i++) box('#ff7b21', x + side * (16 + i), y - 4, 2, 4 - Math.floor(i / 3));
}

function camera(p, width, height, me, now) {
  const { box, oval } = p;
  const cx = width / 2, left = cx - FRAME / 2, right = cx + FRAME / 2;
  const top = 53, bottom = 226;
  const dark = '#1b143861', focus = FOCUS / 2;
  box(dark, 0, 0, width, top);
  box(dark, 0, bottom, width, height - bottom);
  for (const x of [0, right]) box(dark, x, top, left, bottom - top);
  box('#ffe13426', cx - focus, top, FOCUS, bottom - top);
  const recent = me && now - me.hitAtMs < 240;
  const color = recent ? '#8effcb' : '#fffbe5';
  for (const sign of [-1,1]) {
    const x = cx + sign * focus;
    for (let y = top; y < bottom; y += 8) box('#fff279', x, y, 1, 4);
    for (const dy of [-1,1]) {
      const u = cx + sign * FRAME / 2, v = dy < 0 ? top : bottom;
      box(INK, u - 3, v - (dy < 0 ? 2 : 21), 6, 24);
      box(INK, u - (sign < 0 ? 2 : 21), v - 3, 24, 6);
      box(color, u - 1, v - (dy < 0 ? 1 : 20), 3, 21);
      box(color, u - (sign < 0 ? 1 : 20), v - 1, 21, 3);
    }
  }
  box(INK, cx - 18, top - 9, 36, 17);
  box(GOLD, cx - 16, top - 7, 32, 13);
  p.stamp(['X.X','.X.','X.X'], { X: INK }, cx - 10, top - 3, 2);
  number(p, 2, cx + 6, top - 6, INK);
  if (!me?.participating) return;
  // Remaining exposures and the last server-scored photo sit outside the
  // viewfinder. Scoring feedback never blocks the next animal.
  box(INK, 12, 12, 84, 26);
  oval(GOLD, 28, 25, 9);
  oval(INK, 28, 25, 6);
  box(GOLD, 25, 22, 6, 6);
  number(p, me.fieldScore, 64, 18, CREAM, 3);
  if (now - me.hitAtMs < 1200) {
    box(INK, width - 91, 12, 72, 26);
    number(p, me.lastPhoto, width - 55, 18, me.lastPhoto ? '#9affa0' : '#ffa185', 3, true);
  }
  box(INK, cx - 102, 244, 204, 31);
  for (let i = 0; i < 32; i++) for (const y of [246, 270]) box('#f5be78', cx - 95 + i * 6, y, 4, 3);
  for (let i = 0; i < FILM; i++) {
    const x = cx + (i - (FILM - 1) / 2) * 24;
    box(i < me.film ? GOLD : '#4c3a55', x - 10, 251, 20, 17);
    box(i < me.film ? '#f4a343' : '#342946', x - 8, 253, 16, 13);
    if (i < me.film) oval(CREAM, x - 4, 256, 2);
  }
  if (!me.alive) kingfisher(p, cx, 257, 1, sceneryFrame(now, 90));
}

export function drawSafari(g, state, pad, now, localId) {
  const paint = fieldSurface(g.scene, 'safari', (p, width, height) => plains(p, width, height, pad / 2));
  paint(state, state.players[localId], now);
}
