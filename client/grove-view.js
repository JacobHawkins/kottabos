import { ALL_CAPS, CAPS, GROVE_EXIT, WIND_FLOWERS } from '../shared/lobby.js';
import { STEP_MS } from '../shared/constants.js';
import { fieldSurface, scatter, sceneryFrame } from './field-surface.js';
import { CREAM, GOLD, INK } from './landscape.js';

const TAU = Math.PI * 2;
const MINT = '#84ffe1';
const STAR = [
  '......w......', '.....wyw.....', '.....wyw.....', '....wyyyw....', 'wwwwyyyyywwww',
  'wayyyyyyyyyao', '.wayyyyyyyao.', '..wayyyyyao..', '...wyyyyyo...', '..wyyyayaao..',
  '..wyyaoaaao..', '..wao...oao..', '..wo.....oo..',
];
const CAP = [
  '.......#####.......', '.....##hhwwh##.....', '....#haaaawwaa#....',
  '...#hwwaaaawaaa#...', '..#hwwwaaaabbwwb#..', '..#hwaaabbbbbwwb#..',
  '.#aaabbbwwwbbbbbc#.', '.#abwbbbwwwbbbwbc#.', '#abwwbbbbbbbccwwcc#',
  '#bcccccbbccccccccc#', '.#gggcccccccccggg#.', '..#ggsgggggggsgg#..',
  '...###gspppsg###...', '......#sppps#......', '......#pswws#......',
  '.....#pwwwwps#.....', '.....#ppwwpss#.....', '......#######......',
];
const DARK = { '#': '#15183e', h: '#c49ffd', a: '#a074f0', b: '#8151c4', c: '#533887',
  w: '#ceecff', g: '#9ce7ed', p: '#a1a4d9', s: '#6b5ca2' };
const GLOW = { '#': '#743753', h: '#fff592', a: GOLD, b: '#ff8445', c: '#df475b',
  w: '#ffffd6', g: '#fff794', p: '#ffcf67', s: '#f38757' };

function sparkle({ box }, x, y, r, color) {
  box(color, x - r, y, r * 2 + 1);
  box(color, x, y - r, 1, r * 2 + 1);
  box('#ffffff', x, y);
}

// Stepped leaf clusters turn from indigo in shadow to sea green in the light.
function foliage({ box, oval }, x, y, r, random) {
  const shades = ['#101334', '#15204a', '#133459', '#15506a', '#2c8984', '#67d4a1'];
  oval(shades[0], x, y + 2, r + 1, r - 2);
  oval(shades[1], x, y - 1, r, r - 3);
  oval(shades[2], x - 2, y - 4, r - 3, r - 6);
  for (let i = 0; i < r * 5; i++) {
    const u = random(2 * r) - r, v = random(2 * r) - r;
    if (u * u + v * v > (r - 1) ** 2) continue;
    const light = (v < -r / 3 ? 3 : v < 0 ? 2 : 1) + random(2);
    box(shades[light - 1], x + u - 2, y + v, 5, 2);
    box(shades[light], x + u - 2, y + v - 1, 4, 2);
    box(shades[light + 1], x + u, y + v - 2, 2);
  }
}

function elder(p, x, y, side, random) {
  const { oval, box } = p;
  oval('#16144188', x, y + 2, 36, 8);
  // Flared roots and a split trunk with a seam of moonlight on the bark.
  for (let i = 0; i < 52; i++) {
    const root = Math.max(0, 14 - i) ** 2 / 10;
    const u = x + side * (5 * Math.sin(i / 9) + root / 2);
    const w = Math.round(12 + root + Math.max(0, i - 32) * .7);
    box('#171637', u - w, y - i, w * 2);
    box('#422856', u - w + 2, y - i, w * 2 - 4);
    for (const d of [-.7, -.4, .1, .65]) {
      const v = u + side * (w * d + Math.sin(i / 6 + d * 4) * 2);
      box('#28204a', v - 2, y - i, 4);
      box(d > 0 ? '#94638c' : '#633a69', v + side * 2, y - i, 2);
    }
  }
  for (const [u, v, r] of [[-12, 30, 21], [21, 39, 18], [1, 45, 24], [-13, 3, 13]]) {
    foliage(p, x + u * side, y - v, r, random);
  }
  for (const [u, v] of [[4, 1], [10, 3], [13, 1]]) {
    box('#208273', x + u * side, y - v, 2, 6);
    box('#53bca0', x + u * side - 1, y - v, 4, 2);
    box('#86eed3', x + u * side, y - v - 1, 2);
  }
}

function woods(p, w, h, pad) {
  const { box, oval } = p, random = scatter(91275);
  const cx = w / 2, cy = h / 2;
  box('#111339', 0, 0, w, h);
  box('#193d57', pad, pad, w - pad * 2, h - pad * 2);
  for (const [rx, ry, color] of [[196, 112, '#13545e'], [176, 96, '#156367'], [145, 78, '#1a716d']]) {
    oval(color, cx, cy, rx, ry);
    for (let i = 0; i < 115; i++) {
      const a = random(360) * TAU / 360;
      oval(color, cx + rx * Math.cos(a), cy + ry * Math.sin(a), 9 + random(14), 4 + random(6));
    }
  }
  for (let i = 0; i < 680; i++) {
    oval(i % 2 ? '#61bd9926' : '#162d592b', random(w), random(h), 2 + random(10), 1 + random(3));
  }
  for (let i = 0; i < 1600; i++) {
    const x = random(w), y = random(h);
    box('#10183955', x, y, 4);
    box('#89e4ba60', x, y - 1, 2);
    if (!(i % 3)) box('#89e4ba60', x + 2, y - 2, 1, 2);
  }
  // Stone steps fade into the meadow before reaching the party's spawn.
  for (const side of [-1, 1]) {
    for (let n = 0; n < 14; n++) {
      const x = cx + side * (n * 9 + 7), y = 60 + 14 * Math.sin(n / 4) + random(6);
      const r = n < 4 ? 6 : 3 + random(3);
      oval('#163958', x, y + 2, r, 3);
      oval('#42738b', x, y, r, 3);
      box('#80cabc', x - 2, y - 2, r);
    }
  }
  for (const x of [132, 151, 296, 347]) {
    for (let y = 22; y < 175; y++) {
      const opacity = y < 76 ? '1c' : y < 112 ? '0e' : '07';
      box('#a7fdf5' + opacity, x - y * .6, y, 4 + y * .08);
    }
  }
  for (let x = 0; x < w; x += 13) {
    foliage(p, x, random(11) + 5, 14 + random(8), random);
    foliage(p, x, h - random(10) - 7, 13 + random(9), random);
  }
  for (const side of [-1, 1]) {
    const edge = side === 1 ? 0 : w;
    for (let y = 20; y < h; y += 16) foliage(p, edge + side * 9, y, 17 + random(9), random);
    for (const y of [53, 111, 215, 275]) elder(p, edge + side * (20 + random(8)), y, side, random);
  }
  // Flowering vines along the upper canopy and wildflowers in the banks.
  for (let x = 49; x < w - 40; x += 8 + random(14)) {
    const y = 20 + random(23);
    box('#155056', x, 7, 2, y - 8);
    for (let v = 10; v < y; v += 5) {
      const dx = v % 2 ? 2 : -3;
      box('#288581', x + dx, v, 3, 3);
      box('#6ec59d', x + dx, v, 2);
    }
    oval('#82429e', x, y, 3, 4);
    box('#ef8fce', x - 1, y - 2, 3, 4);
    box(CREAM, x - 1, y + 2, 2, 2);
  }
  for (let i = 0; i < 110; i++) {
    const x = random(w), y = random(h);
    if (Math.abs(x - cx) < 167 && Math.abs(y - cy) < 95) continue;
    for (let j = 0; j < 4; j++) {
      const u = x + random(16), v = y + random(9);
      box('#188171', u, v, 1, 5);
      box('#59c9a0', u + 1, v + 2, 2);
      box(i % 2 ? '#ad7bea' : '#499eec', u - 1, v - 1, 3, 3);
      box(i % 2 ? '#ffd6f3' : MINT, u, v - 2, 1, 2);
    }
  }
}

function arch({ box, oval }, x, y) {
  oval('#80dcff18', x, y - 12, 37, 34);
  oval('#111534aa', x, y + 4, 35, 8);
  for (const [r, shade] of [[27, INK], [25, '#5d579c'], [23, '#bdabe1'], [21, '#694676'],
    [19, GOLD], [18, '#f1fff3'], [17, '#7de5ff'], [16, '#5075d5'], [15, '#382c83']]) {
    oval(shade, x, y - 16, r, r);
    box(shade, x - r, y - 16, 2 * r + 1, 19);
  }
  oval('#55b9e4', x, y, 18, 4);
  oval('#d4fff1', x, y, 13, 2);
  for (let n = -3; n <= 3; n++) {
    const a = n * .415;
    const u = x + 23 * Math.sin(a), v = y - 16 - 23 * Math.cos(a);
    oval(INK, u, v, n ? 2 : 4);
    oval(n ? CREAM : GOLD, u, v, n ? 1 : 3);
    if (!n) oval('#ffffec', u, v, 1);
  }
  for (const side of [-1, 1]) {
    const u = x + 23 * side;
    for (const v of [y - 16, y - 1]) {
      box(INK, u - 6, v - 3, 13, 8);
      box('#a57087', u - 5, v - 2, 11, 5);
      box(GOLD, u - 5, v - 2, 11, 2);
      box(CREAM, u - 5, v - 2, 4);
      box('#ffe693', u - 1, v - 2, 3, 4);
    }
  }
}

function mushroom(p, x, y, lit, beat) {
  const { oval, stamp } = p;
  oval(lit ? '#ffd95533' : '#a98aff25', x, y, lit ? 32 : 24, 19);
  oval('#14133199', x, y + 12, 16, 5);
  if (lit) oval('#ffaa5444', x, y - 4, 21, 21);
  stamp(CAP, lit ? GLOW : DARK, x - 19, y - 21, 2);
  if (!lit) return;
  for (let n = 0; n < 6; n++) {
    const age = (beat + n * 5) % 30;
    sparkle(p, x + Math.sin(n * 4 + age * .1) * 23, y + 10 - age * 1.5, age > 23 ? 1 : 2, GOLD);
  }
}

function pinwheel({ box, oval }, x, y, beat, side) {
  oval('#12204799', x, y + 12, 14, 4);
  box(INK, x - 2, y, 5, 15);
  box('#82e292', x - 1, y, 2, 14);
  for (const dx of [-7, 7]) {
    oval('#189066', x + dx, y + 10, 6, 3);
    box('#a0e881', x + dx - 3, y + 8, 7, 2);
  }
  // Four folded vanes turn together around the amber hub.
  for (let i = 0; i < 4; i++) {
    const a = (beat * side / 32 + i / 4) * TAU, c = Math.cos(a), s = Math.sin(a);
    for (let r = 16; r > 0; r--) {
      const edge = Math.min(18 - r, r * .65);
      for (let u = -edge; u <= r * .56; u++) {
        const color = u < -edge + 1 || r === 16 ? INK : u < 0 ? '#0097be' : u < 1 ? '#ffffff' : MINT;
        box(color, x + r * c - u * s, y - 4 + r * s + u * c, 2, 2);
      }
    }
  }
  oval(INK, x, y - 4, 5);
  oval(GOLD, x, y - 4, 4);
  oval(CREAM, x - 1, y - 5, 2);
  for (let n = 0; n < 3; n++) {
    const u = x + side * (18 + (beat * 2 + n * 9) % 22);
    const len = n === 1 ? 14 : 9;
    box(MINT, side < 0 ? u - len : u, y - 8 + n * 4, len);
  }
}

function fireflies(p, w, h, beat, dance) {
  const { oval, box } = p;
  for (let i = 0; i < (dance ? 42 : 18); i++) {
    const a = i * 2.4 + beat * (dance ? .071 : .009);
    const radius = dance ? 100 + 52 * Math.sin(a * 3 + beat * .04) : 182;
    const x = w / 2 + radius * Math.cos(a), y = h / 2 + radius * Math.sin(a) * .57 + 9 * Math.sin(beat * .16 + i);
    const pulse = Math.sin(beat * .25 + i);
    if (!dance && pulse < -.5) continue;
    const color = !dance || i % 3 === 0 ? '#fff672' : i % 3 === 1 ? MINT : '#ffa4df';
    oval(color + '26', x, y, (dance ? 8 : 4) + Math.round(2 * pulse));
    oval(color + '60', x, y, dance ? 4 : 2);
    if (dance) {
      for (const side of [-1, 1]) oval('#f1ffef', x + 3 * side, y - 2, 1 + (beat + i) % 2, 1);
      oval(color, x, y, 2);
    }
    box('#ffffe6', x, y, 2, 2);
  }
}

export function drawGrove(graphics, state, padding) {
  const paint = fieldSurface(graphics.scene, 'grove', (p, w, h) => {
    const pad = padding / 2;
    const x = pad + GROVE_EXIT.x / 2, y = pad + GROVE_EXIT.y / 2;
    woods(p, w, h, pad);
    arch(p, x, y);
    const restore = p.copy();
    let frame, bits;
    return (beat, lit) => {
      if (frame === beat && bits === lit) return;
      frame = beat;
      bits = lit;
      restore();
      p.stamp(STAR, { w: CREAM, y: '#fff064', a: GOLD, o: '#ef8c46' }, x - 13, y - 29 + Math.sin(beat * .2), 2);
      sparkle(p, x + 10, y - 24, 2 + beat % 3, CREAM);
      CAPS.forEach((cap, i) => mushroom(p, pad + cap.x / 2, pad + cap.y / 2, bits & (1 << i), beat + 4 * i));
      WIND_FLOWERS.forEach((flower, i) => pinwheel(p, pad + flower.x / 2, pad + flower.y / 2, beat, i ? -1 : 1));
      fireflies(p, w, h, beat, bits === ALL_CAPS);
    };
  });
  paint(sceneryFrame(state.tick * STEP_MS, 80), state.litCaps);
}

const wake = { up: [0, 1], down: [0, -1], left: [1, 0], right: [-1, 0] };

export function drawGust(g, x, y, facing, walking, time) {
  g.lineStyle(3, 0x84ffe1).strokeEllipse(x, y, 54, 30);
  if (!walking) return;
  const [dx, dy] = wake[facing];
  const frame = sceneryFrame(time, 55);
  for (let i = -1; i <= 1; i++) {
    const length = 14 + ((frame + 3 * i + 8) % 8) * 3;
    const u = x + 19 * dx - i * 12 * dy, v = y - 12 + 19 * dy + i * 12 * dx;
    g.lineStyle(3, i ? 0x84ffe1 : 0xfffaca, .8).lineBetween(u, v, u + length * dx, v + length * dy);
  }
}
