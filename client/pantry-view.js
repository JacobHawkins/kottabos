import { atExit, BELLS, CAGE, DISTRACT, DRAGON, EXIT, FLAME, HOARDS, trapped, WINDUP } from '../shared/pantry.js';
import { pose } from './crew.js';
import { fieldSurface, scatter, sceneryFrame } from './field-surface.js';
import { CREAM, GOLD, INK } from './landscape.js';

const soot = '#171632', mint = '#74ffbb', ruby = '#f34842';
const palette = {
  '#': soot, y: GOLD, l: CREAM, w: '#ffffff', o: '#e68634', d: '#8e4543', r: ruby,
  x: '#52203f', p: '#ed3972', h: '#ff8e70', b: '#754979', n: '#41365d', t: '#a5eedc',
  f: '#33b77e', g: '#217071', a: '#783c4b', s: '#af675a', v: '#3d2141',
};
const chest = [
  '..###########..', '.#yyyyyyyyyyo#.', '#yoddodddddoyo#', '#yoaaohhaaaoyo#',
  '#yossossossoso#', '###############', '#yyyyy###yyyyo#', '#yodo#ly#odoyo#',
  '#yosss#oy#osyo#', '#yoddd###ddoyo#', '.#############.',
];
const bell = [
  '......###......', '.....#yly#.....', '....#######....', '...#ylllyyo#...',
  '..#ylllyyood#..', '..#ylyyyyood#..', '..#yyyyyyood#..', '.#oyyyyyyoood#.',
  '.#lllllllllly#.', '#ooooooooooood#', '###############', '.....#lyo#.....', '......###......',
];

function gem(p, x, y, size = 1) {
  p.stamp(['..###..', '.#ltt#.', '#ltfff#', '.#tfg#.', '..#g#..', '...#...'], palette, x - size * 3, y - size * 3, size);
}

function coinPile(p, x, y, radius, random) {
  p.oval(soot, x, y + 2, radius + 2, 5);
  for (let i = 0; i < radius * 2; i++) {
    const u = x - radius + random(radius * 2);
    const v = y + 4 - random(Math.max(2, Math.round((radius - Math.abs(u - x)) * .65)));
    p.oval('#89364a', u, v + 1, 3, 2);
    p.oval(i % 2 ? GOLD : '#ff942d', u, v, 3, 1);
    p.box(CREAM, u - 1, v - 1, 2);
  }
}

function arch({ box, oval }, x, y) {
  oval(soot, x, y, 21, 19);
  oval('#674474', x, y, 19, 17);
  oval('#c47571', x, y - 2, 16, 14);
  oval(soot, x, y, 15, 14);
  box(soot, x - 15, y, 31, 13);
  for (const dx of [-18, 18]) {
    box('#55385e', x + dx - 3, y, 7, 14);
    box('#895375', x + dx - 2, y, 2, 13);
    box(soot, x + dx - 5, y + 10, 11, 5);
    box('#a96272', x + dx - 4, y + 11, 9, 2);
  }
  for (let i = -2; i <= 2; i++) {
    box('#735376', x + i * 6 - 2, y - 15 + i * i, 5, 28 - i * i);
    box('#392849', x + i * 6, y - 14 + i * i, 3, 27 - i * i);
  }
  box(soot, x - 5, y - 20, 11, 10);
  box('#e28861', x - 3, y - 19, 7, 8);
  box(GOLD, x - 2, y - 18, 4, 2);
}

function vault(p, w, h, pad) {
  const { box, oval } = p, random = scatter(712);
  box('#522149', 0, 0, w, h);
  for (let y = 0; y < h; y += 7) {
    for (let x = -10; x < w; x += 19) {
      const u = x + random(6);
      box('#9c2942', u, y - 2, 25, 9);
      box(ruby, u - 4, y + 1, 19, 5);
      box('#ff8829', u + 1, y + 1, 14, 3);
      box(GOLD, u + 2, y + 1, 10, 2);
      box(CREAM, u + 3, y + 1, 5);
    }
  }
  for (let y = pad - 8; y < h - pad + 3; y += 12) {
    for (let x = 16; x < w - 16; x += 16) {
      box(soot, x - 1, y, 18, 18);
      box('#322342', x, y, 16, 13);
      box(random(2) ? '#443359' : '#3e3155', x, y, 15, 11);
      box('#574369', x + 1, y, 11);
      box('#563b60', x + 3, y + 3, 2 + random(6));
      if (x < 20 || x > w - 36) box('#e3634c', x < 20 ? x : x + 14, y, 2, 11);
    }
  }
  for (let v = 0; v < 32; v += 8) {
    for (let u = -12; u < w; u += 22) {
      const x = u + (v % 16 ? 11 : 0);
      box(soot, x, v, 23, 8);
      box('#533a60', x + 1, v, 21, 7);
      box('#89556c', x + 2, v, 19);
      box('#714768', x + 2, v + 1, 6, 2);
    }
  }
  box(soot, 0, 30, w, 3);
  for (const x of [23, 76, 132, 204, 260, 313]) arch(p, x, 19);
  for (let i = 0; i < 180; i++) {
    const x = 23 + random(w - 46), y = 37 + random(h - 68);
    if (i % 6 === 0) {
      oval('#231934', x, y, 4, 2);
      box('#7e5261', x - 2, y + 1, 4);
    } else if (i % 3 === 0) {
      oval('#843444', x, y, 2, 1);
      box(GOLD, x - 1, y - 1, 3);
    }
  }
  // Treasury dais and masonry around the drawbridge.
  const cx = pad + DRAGON.x / 2, cy = pad + DRAGON.y / 2;
  for (const [r, tint] of [[48, soot], [46, '#80465c'], [45, '#c15c50'], [43, '#4a2948'],
    [41, '#9e3551'], [34, '#c25451'], [33, '#54294e']]) oval(tint, cx, cy, r, r - 10);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const x = cx + side * (72 + 25 * i);
      box(soot, x - 12, h - 31, 26, 16);
      box('#835775', x - 11, h - 30, 24, 9);
      box('#bf756b', x - 11, h - 30, 24, 3);
      box('#412c54', x - 11, h - 20, 24, 4);
      if (i === 0 || i === 3) coinPile(p, x, h - 37, 13, random);
    }
  }
  for (const pos of HOARDS) coinPile(p, pad + pos.x / 2, pad + pos.y / 2, 33, random);
  for (const x of [42, w - 42]) {
    coinPile(p, x, 44, 14, random);
    gem(p, x, 41, 2);
  }
  for (const x of [14, 158, 178, w - 14]) {
    for (let y = 0; y < 26; y += 5) {
      box(soot, x - 2, y, 5, 8);
      box('#965c75', x - 1, y + 1, 3, 5);
      box(soot, x, y + 2, 1, 3);
    }
  }
  const exit = pad + EXIT.y / 2;
  for (let y = exit; y < h; y += 8) {
    box(soot, cx - 63, y, 126, 10);
    box('#924547', cx - 60, y, 120, 7);
    box('#cb7149', cx - 60, y, 120, 5);
    box('#ffab64', cx - 60, y, 119);
    for (const dx of [-55, -43, 43, 55]) box('#582743', cx + dx, y + 2, 2, 2);
  }
  for (const dx of [-62, 62]) {
    box(soot, cx + dx - 3, exit, 6, h - exit);
    box('#8d5b68', cx + dx - 2, exit, 4, h - exit);
    oval(soot, cx + dx, exit, 7);
    oval('#8d5b68', cx + dx, exit - 2, 5);
    gem(p, cx + dx, exit - 3);
  }
  return p.copy();
}

// Cinder is drawn facing right. Reflect the clusters at the dais when the
// other bell rings. Her neck stretches into the flame on the attacking beat.
function dragon(p, x, y, side, age, beat) {
  const { oval, box, stamp } = p;
  const d = side === 0 ? -1 : 1;
  const breathing = age >= WINDUP && age < WINDUP + FLAME;
  const windup = age < WINDUP;
  const bob = Math.round(Math.sin(beat / 3) * 2);
  oval('#241433bf', x, y + 13, 38, 16);
  // Curling barbed tail.
  for (let i = 0; i < 29; i++) {
    const u = x - d * (39 - i * 1.3), v = y + 6 + Math.sin(i / 9) * 10 + bob * (1 - i / 29);
    const r = 2 + Math.floor(i / 5);
    oval(soot, u, v, r + 1);
    oval('#b82c50', u, v, r);
    box('#ff6252', u - 1, v - r, 3, 3);
  }
  gem(p, x - d * 40, y + 6 + bob, 2);
  // Bat wings with scalloped membranes, knuckles and cream spurs.
  for (const sign of [-1, 1]) {
    const wing = sign === d ? 3 : 0;
    for (let i = 0; i <= 41; i++) {
      const u = x + sign * i;
      const top = y - 11 - Math.round(Math.sin(i / 15) * (24 + bob * 2)) + wing;
      const bottom = y - 10 - Math.round(Math.sin(i % 14 * Math.PI / 14) * 5) + wing;
      if (bottom <= top) continue;
      box(soot, u, top - 2, 1, bottom - top + 4);
      box('#922546', u, top, 1, bottom - top);
      box('#e84956', u, top, 1, (bottom - top) * .7);
      box('#ff9a60', u, top, 1, 2);
      if (i % 14 === 0) box(soot, u, top - 1, 1, bottom - top + 3);
    }
    const wy = y - 36 - bob * 2 + wing;
    oval(soot, x + sign * 23, wy, 4);
    oval(GOLD, x + sign * 23, wy, 2);
  }
  const cx = x - 6 * d;
  for (const [rx, ry, dy, shade] of [[24, 23, 0, soot], [22, 21, 0, '#922344'], [21, 18, -3, '#e83948'],
    [17, 14, -6, '#ff654d'], [16, 13, 7, '#a62f45'], [13, 11, 8, '#ff9c51']]) {
    oval(shade, cx, y + dy + bob, rx, ry);
  }
  for (let i = 0; i < 3; i++) {
    box('#cc4a46', cx - 9, y + i * 5 + 4 + bob, 18, 2);
    box(GOLD, cx - 8, y + i * 5 + 3 + bob, 14);
  }
  for (const offset of [-1, 1]) {
    const fx = cx + offset * 14;
    oval(soot, fx, y + 17, 10, 6);
    oval('#d5394c', fx, y + 16, 9, 5);
    for (let i = -1; i <= 1; i++) oval(CREAM, fx + i * 4, y + 20, 1, 2);
  }
  const dx = x + d * (breathing ? 15 : windup ? 4 : 10);
  const dy = y - 11 + bob - (windup ? 5 : 0);
  // Horns, cheek fins and brow ridges.
  for (const sign of [-1, 1]) {
    for (const border of [2, 0]) {
      for (let i = 0; i < 13; i++) {
        const u = dx + sign * (9 + i * .55), v = dy - 8 - i;
        const r = Math.ceil(5 - i * .4);
        oval(border ? soot : i < 6 ? GOLD : CREAM, u, v, r + border);
      }
    }
    for (let i = 0; i < 3; i++) {
      const u = dx + sign * (16 + i * 2), v = dy - 6 + i * 4;
      oval(soot, u, v, 6, 4);
      oval('#ad2444', u, v, 5, 3);
      box('#f6534d', u - 3, v - 2, 7, 2);
    }
  }
  oval(soot, dx, dy, 19, 16);
  oval('#a5224c', dx, dy, 17, 14);
  oval('#eb3d4b', dx, dy - 3, 16, 12);
  oval('#ff7556', dx, dy - 9, 8, 4);
  gem(p, dx, dy - 11);
  for (const sign of [-1, 1]) {
    const u = dx + sign * 9, v = dy - 2;
    oval(soot, u, v, 6, 6);
    if (windup || breathing || beat % 31 !== 30) {
      oval(windup ? '#ffffff' : CREAM, u, v, 5, 5);
      oval(windup ? ruby : '#27b097', u + d * 2, v, 3, 4);
      oval(soot, u + d * 2, v, 1, 3);
      box('#ffffff', u + d * 2 - 1, v - 3, 2, 2);
    }
    for (let j = 0; j < 6; j++) box(soot, u - sign * (j - 2) * 2, v - 8 + j, 3, 3);
  }
  const sx = dx + d * 4, sy = dy + 6;
  oval(soot, sx, sy + 3, 13, breathing ? 10 : 6);
  if (breathing) {
    oval('#b82252', sx, sy + 5, 11, 6);
    oval(GOLD, sx + d * 6, sy + 6, 7, 4);
  }
  oval('#ce314b', sx, sy - 1, 12, 6);
  oval('#ff8259', sx, sy - 2, 11, 5);
  for (const sign of [-1, 1]) {
    oval(soot, sx + sign * 5, sy - 2, 1, 2);
    stamp(['lll', 'lll', '.l.', '.l.'], palette, sx + sign * 8 - 1, sy + 3);
    if (windup) {
      const v = (beat * 2 + sign * 3) % 9;
      oval('#ffddba99', sx + sign * (6 + v), sy - 5 - v, v / 3 + 1);
    }
  }
}

function breath(p, cx, cy, side, age, beat) {
  if (age >= WINDUP + FLAME) return;
  const d = side ? 1 : -1;
  for (let i = 10; i <= 144; i++) {
    const h = Math.round(9 + i * .2), u = cx + i * d;
    p.box(age < WINDUP ? '#fe5c3b67' : '#ff493499', u, cy - h, 1, h * 2);
    if ((i + beat * 2) % 10 < 6) {
      for (const sign of [-1, 1]) p.box(age < WINDUP ? '#ffd894' : GOLD, u, cy + sign * h, 2, 2);
    }
  }
  if (age < WINDUP) {
    for (let i = 0; i < 3; i++) {
      const u = cx + d * (61 + i * 31);
      p.oval(soot, u, cy + 12, 6);
      p.text('!', u, cy + 12, GOLD);
    }
    return;
  }
  for (const [tint, radius] of [['#ff4b32', 1.22], ['#ff9b24', 1], ['#ffe559', .65], ['#fffbd1', .3]]) {
    for (let i = 15; i >= 0; i--) {
      const length = 20 + i * 8, r = 3 + i;
      const v = cy + Math.sin(beat + i) * i * .5;
      p.oval(tint, cx + d * length, v, r * radius + 2, Math.max(2, r * radius));
    }
  }
}

function tag(p, text, x, y, tint) {
  const width = text.length * 3 + 4;
  p.box(soot, x - width, y - 6, width * 2, 13);
  p.box(tint, x - width + 2, y + 6, width * 2 - 4);
  p.text(text, x, y, tint);
}

function stations(p, state, pad, now, beat, gamepad) {
  const { side, ringAt } = state.pantry;
  const age = now - ringAt, escape = state.gameStage === 'escape';
  const { box, oval, stamp } = p;
  for (const [i, hoard] of HOARDS.entries()) {
    const x = pad + hoard.x / 2, y = pad + hoard.y / 2;
    const open = !escape && age < DISTRACT && side !== i;
    if (open) {
      oval('#7dffd045', x, y, 30 + beat % 3, 25);
      gem(p, x, y - 21 - beat % 3, 2);
    }
    stamp(chest, palette, x - 15, y - 12, 2);
    tag(p, open ? gamepad ? 'A LOOT' : 'LOOT' : 'LOCKED', x, y + 18, open ? mint : '#ffae87');
    if (open) box(mint, x - 21, y + 24, (1 - age / DISTRACT) * 42, 2);
  }
  for (const [i, bellPos] of BELLS.entries()) {
    const x = pad + bellPos.x / 2, y = pad + bellPos.y / 2;
    const ringing = age < WINDUP && side === i;
    const ready = !escape && age >= DISTRACT;
    oval(soot, x, y + 6, 18, 6);
    if (ringing || ready) oval('#ffd65963', x, y - 4, 20 + beat % 3, 20);
    stamp(bell, palette, x - 15 + (ringing ? Math.sin(beat * 2) * 3 : 0), y - 18, 2);
    if (ready) tag(p, gamepad ? 'A RING' : 'RING', x, y + 17, GOLD);
  }
  const cx = pad + CAGE.x / 2, cy = pad + CAGE.y / 2;
  if (Object.values(state.players).some(q => q.participating && trapped(state, q))) {
    tag(p, gamepad ? 'A RESCUE' : 'RESCUE', cx, cy + 14, mint);
  }
  const exit = pad + EXIT.y / 2;
  box(mint, cx - 60, exit, 120, 2);
  for (const dx of [-44, 44]) {
    p.text('↓', cx + dx, exit + 14 + beat % 4, mint, 2);
  }
  tag(p, escape ? 'EVERYONE OUT!' : 'EXIT', cx, exit + 36, escape ? mint : CREAM);
}

export function draw(g, state, pad, now, localId, overlay, usingPad) {
  const paint = fieldSurface(g.scene, 'embervault', (p, w, h) => {
    const restore = vault(p, w, h, pad / 2);
    return (s, time, beat, gamepad) => {
      restore();
      const { side, ringAt } = s.pantry, age = time - ringAt;
      const cx = (pad + DRAGON.x) / 2, cy = (pad + DRAGON.y) / 2;
      for (let i = 0; i < 40; i++) {
        const x = i % 2 ? 5 + i % 9 : w - 6 - i % 9;
        const y = h - (beat + 33 * i) % h;
        p.box(i % 3 ? CREAM : GOLD, x, y, 2, 3);
      }
      for (const [tint, height] of [['#ff6028', 13], ['#ffcf39', 8], [CREAM, 4]]) {
        for (let i = -3; i <= 3; i++) {
          const tip = Math.max(2, height - Math.abs(i) * 2 + Math.abs((beat + i * 2) % 5));
          p.oval(tint, cx + i * 3, 27 - tip / 2, 2, tip / 2);
        }
      }
      p.stamp(['#...........#', '##.........##', '#y#########y#', '.#byyyyyyyb#.', '..#bbbbbbb#..', '...#######...'],
        palette, cx - 13, 22, 2);
      stations(p, s, pad / 2, time, beat, gamepad);
      dragon(p, cx, cy, age > DISTRACT ? -1 : side, age, beat);
      breath(p, cx, cy, side, age, beat);
      if (age < WINDUP) tag(p, 'DODGE!', (pad + BELLS[side].x) / 2, cy - 27, '#ffb876');
    };
  });
  paint(state, now, sceneryFrame(now, 105), usingPad);
  const first = state.players[state.pantry.first], second = state.players[state.pantry.second];
  if (first && second) {
    g.lineStyle(6, 0x251331).lineBetween(first.x + pad, first.y + pad, second.x + pad, second.y + pad);
    g.lineStyle(3, 0xffce49).lineBetween(first.x + pad, first.y + pad, second.x + pad, second.y + pad);
  }
}

export function mark(g, p, state, x, y, size, now, local, character) {
  if (trapped(state, p)) {
    pose(character, 'stun', now);
    const h = 40 * size;
    for (let i = -2; i <= 2; i++) {
      const u = x + i * 9 * size;
      g.fillStyle(0x1a1c39).fillRect(u - 2, y - h, 6, h + 3);
      g.fillStyle(0xaabfe3).fillRect(u - 1, y - h, 2, h + 3);
    }
    for (const v of [y - h, y + 3]) {
      g.fillStyle(0x1a1c39).fillRect(x - 24 * size, v - 4, 48 * size, 8);
      g.fillStyle(0x8594ba).fillRect(x - 23 * size, v - 2, 46 * size, 3);
    }
    g.fillStyle(0xffc84a).fillRect(x - 6, y - 10, 13, 13);
    g.fillStyle(0x201932).fillRect(x - 1, y - 7, 3, 7);
  } else if (p.haul) {
    const u = x + 18 * size, v = y - 13 * size;
    g.fillStyle(0x211939).fillCircle(u, v, 13);
    if (p.haul === 2) {
      g.fillStyle(0xffc43d).fillTriangle(u - 8, v + 5, u, v - 10, u + 8, v + 5)
        .fillTriangle(u - 10, v - 7, u - 8, v + 8, u + 2, v + 8)
        .fillTriangle(u + 10, v - 7, u + 8, v + 8, u - 2, v + 8);
      g.fillStyle(0xff4b50).fillCircle(u, v + 2, 3);
    } else {
      g.fillStyle(0x64f5a6).fillTriangle(u, v - 10, u - 10, v, u + 10, v)
        .fillTriangle(u, v + 10, u - 10, v, u + 10, v);
      g.fillStyle(0xfff8cf).fillRect(u - 3, v - 6, 5, 6);
    }
  } else if ((p.jumpedAtMs >= 0 && now - p.jumpedAtMs < 650) || (atExit(p) && state.gameStage === 'escape')) {
    pose(character, 'cheer', now);
  } else if (now - p.actionAtMs < 350) pose(character, 'throw', now);
}
