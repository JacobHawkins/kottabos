import { echoCue } from '../shared/echo.js';
import { choiceButtons, PAD_LABELS } from './gamepad.js';
import { fieldSurface, scatter, sceneryFrame } from './field-surface.js';
import { CREAM, GOLD, INK, ridge } from './landscape.js';

const FRUIT = [
  ['.......#..gg.', '......#..ggg.', '......#gg....', '..###.#.###..', '.#hhrr#rrrr#.',
    '#hwwrrrrrrrr#', '#hwrrrrrrrrr#', '#hrrrrrrrrrd#', '#rrrrrrrrrdd#', '.#rrrrrrrdd#.',
    '.#drrrdrddd#.', '..#ddd#ddd#..', '...###.###...'],
  ['......#......', '...gg.#......', '....gg#......', '.....###.....', '....#hrr#....',
    '....#hrr#....', '...#hrrrr#...', '..#hwrrrrr#..', '.#hwwrrrrrd#.', '.#hrrrrrrrd#.',
    '.#rrrrrrrdd#.', '..#ddddddd#..', '...#######...'],
  ['....ggg..#...', '.....ggg#....', '......####...', '....##rrrd#..', '...#hwrrrdd#.',
    '..#hwwrrrrd#.', '..#hwrrrrrd#.', '.#hrrrrrrdd#.', '.#rrrrrrrdd#.', '.#rrrrrrdd#..',
    '..#drrrdd#...', '...#dddd#....', '....####.....'],
  ['.......#.....', '.....gg##....', '...ggg#.#....', '.....#...#...', '....#....#...',
    '..####...#...', '.#hhrr#..#...', '#hwrrrd####..', '#hrrrr#hhrr#.', '#rrrd#hwrrrd#',
    '.#ddd#hrrrrd#', '..###.#rrdd#.', '.......####..'],
];
const PAINT = [
  ['#ff4b40','#ff9d64','#a91c3d'], ['#ffd232','#fff67c','#da8323'],
  ['#9167ff','#d9adff','#592f9a'], ['#ff5dab','#ffc1e3','#bd266d'],
];
const LEAVES = [
  ['#164340','#227450','#46ad4d','#97db55'], ['#31532f','#659333','#94bf4f','#d5ec74'],
  ['#273252','#355476','#448c8c','#7fcdc2'], ['#633858','#aa4866','#ef7983','#ffb090'],
];
const TREES = [
  [[-21,142,23],[21,142,23],[0,139,32],[-16,117,23],[17,117,23],[0,105,22]],
  [[-18,151,20],[18,151,20],[0,143,31],[-13,121,18],[13,121,18],[0,105,20],[0,85,13]],
  [[-23,127,21],[22,126,23],[-14,151,21],[12,149,24],[0,119,28],[9,95,23],[-14,97,14]],
  [[-29,141,17],[28,141,17],[-21,122,23],[21,122,23],[-5,115,27],[6,133,23],[15,106,16]],
];
const FONT = {
  B:'1110/1001/1110/1001/1110', X:'10001/01010/00100/01010/10001', Y:'10001/01010/00100/00100/00100',
  A:'010/101/111/101/101', C:'111/100/100/100/111', E:'111/100/110/100/111', G:'111/100/101/101/111',
  H:'101/101/111/101/101', I:'111/010/010/010/111', K:'101/101/110/101/101', L:'100/100/100/100/111',
  M:'10001/11011/10101/10001/10001', O:'111/101/101/101/111', P:'111/101/111/100/100', R:'110/101/110/101/101',
  S:'111/100/111/001/111', T:'111/010/010/010/010', U:'101/101/101/101/111', W:'10001/10001/10101/11011/10001',
  1:'010/110/010/010/111', 2:'111/001/111/100/111', 3:'111/001/111/001/111', 4:'101/101/111/001/001',
};

function text({ stamp }, word, x, y, color, scale) {
  const glyphs = [...word].map(c => FONT[c].split('/'));
  x -= Math.round((glyphs.reduce((n, rows) => n + rows[0].length + 1, 0) - 1) * scale / 2);
  for (const rows of glyphs) {
    stamp(rows, { 1: color }, x, y, scale);
    x += (rows[0].length + 1) * scale;
  }
}

function fruit({ stamp }, index, x, y, size, ghost = false) {
  const [r,h,d] = PAINT[index];
  const palette = ghost ? { '#': '#96fffb' } : { '#': INK, g:'#84df52', r, h, d, w: '#fffcd6' };
  stamp(FRUIT[index], palette, x - 6.5 * size, y - 6.5 * size, size);
}

function tree(p, index, x, random) {
  const { box, oval } = p;
  const palette = LEAVES[index];
  oval('#15334f66', x, 205, 41, 9);
  oval('#1f564a', x, 205, 28, 5);
  for (let v = 0; v < 73; v++) {
    const u = x + Math.round(Math.sin(v / 15 + index) * 4), w = 7 + Math.max(0, v - 61);
    box(INK, u - w, 133 + v, 2 * w);
    box('#743e43', u - w + 2, 133 + v, w * 2 - 4);
    box('#b36247', u - w + 3, 133 + v, w);
    box('#f2a65d', u - w + 3, 133 + v, 2);
  }
  for (const side of [-1,1]) for (let i = 0; i < 25; i++) {
    box(INK, x + side * i - 5, 167 - i, 10, 7);
    box('#914544', x + side * i - 3, 168 - i, 6, 4);
  }
  for (const [dx,y,r] of TREES[index]) {
    const u = x + dx;
    oval(INK, u, y, r, r - 1);
    oval(palette[0], u, y - 1, r - 1, r - 2);
    oval(palette[1], u, y - 4, r - 3, r - 5);
    oval(palette[2], u, y - 8, r - 6, r - 9);
    for (let j = 0; j < r * 5; j++) {
      const a = random(r * 2) - r, b = random(r * 2) - r;
      if (Math.hypot(a,b) >= r - 1) continue;
      const shade = (b < -4 ? 1 : 0) + random(2);
      box(palette[shade], u + a - 2, y + b, 5, 2);
      box(palette[shade + 1], u + a - 1, y + b - 1, 4);
      box(palette[shade + 1], u + a, y + b - 2, 2);
    }
  }
  for (let i = 0; i < 8; i++) {
    const a = x + (i % 2 ? 1 : -1) * (23 + random(10)), b = 118 + random(37);
    oval(INK, a, b, 3); oval(PAINT[index][0], a, b, 2); box(CREAM, a - 1, b - 1);
  }
}

const BUTTON_COLORS = ['#95f593', '#ff827d', '#8cdcff', '#ffdd61'];
function treeButton(p, x, index, buttons, lit) {
  if (!buttons) {
    p.oval(INK, x, 190, 14);
    p.oval(GOLD, x, 190, 12);
    p.oval('#442846', x, 190, 11);
    text(p, String(index + 1), x, 183, CREAM, 3);
    return;
  }
  const button = buttons[index], color = BUTTON_COLORS[button];
  p.oval(INK, x, 76, 16);
  p.oval(lit ? CREAM : color, x, 76, 14);
  p.oval(lit ? color : INK, x, 76, 12);
  text(p, PAD_LABELS[button], x, 69, lit ? INK : color, 3);
}

function orchard(p, width, height, pad) {
  const { box, oval } = p, random = scatter(1315);
  box('#293561', 0, 0, width, height);
  for (const [i, paint] of ['#455d89','#577fab','#5fb6b4','#a6e4b8','#fff6ab'].entries()) {
    box(paint, 0, 20 + i * 21, width, 43);
  }
  oval('#b5f6c3', 53, 49, 24);
  oval(CREAM, 53, 49, 20);
  for (let i = 0; i < 90; i++) box(CREAM, random(width), random(55));
  for (let i = 0; i < 12; i++) {
    const x = random(width), y = 45 + random(68);
    box('#b9ecd1', x, y, 39, 2);
    box('#e6f3cb', x + 12, y - 2, 16, 3);
    box('#adddbc', x - 5, y + 4, 18);
  }
  ridge(p, width, 145, 54, ['#447591','#478591','#699e95'], 29);
  ridge(p, width, 163, 53, ['#245060','#327773','#489782'], 17);
  box('#207569', 0, 158, width, height);
  for (let i = 0; i < 95; i++) oval('#3e9267', random(width), 179 + random(40), 21, 9);
  for (let x = 0; x < width; x += 16) {
    box('#643449', x, 165, 6, 20);
    box('#dc9656', x, 165, 3, 18);
    box('#8a454b', x, 168, 16, 3);
    box(GOLD, x, 168, 16);
  }
  for (let i = 0; i < 640; i++) {
    const x = random(width), y = 180 + random(height - 175);
    box(i % 3 ? '#20665b' : '#8fcd4b', x, y, 3);
    box('#539e49', x + 1, y - 2, 1, 3);
    if (i % 9 === 0) box([CREAM,'#ff67a5',GOLD][random(3)], x, y - 3, 3, 2);
  }
  const centers = TREES.map((_, i) => pad + (i + .5) * (width - 2 * pad) / 4);
  centers.forEach((x, i) => tree(p, i, x, random));
  const restore = p.copy();
  const motes = Array.from({ length: 35 }, () => [random(width), 60 + random(155)]);
  return (state, now, me, answer, gamepad) => {
    restore();
    const beat = sceneryFrame(now, 90), cue = echoCue(state, now);
    const buttons = gamepad && choiceButtons(state, me);
    for (const [x, y] of motes) {
      const u = x + Math.round(6 * Math.sin(beat / 8 + y));
      if ((beat + y) % 18 < 10) oval('#f8ff7366', u, y, 3);
      box(CREAM, u, y);
    }
    centers.forEach((x, index) => {
      const active = cue?.index === index;
      const ghost = active && cue.ghost;
      const y = 137 - (active ? 5 : 0);
      if (active) {
        oval(ghost ? '#65d7ff77' : '#ffe16699', x, y, 47);
        oval(ghost ? '#7ff9ff' : '#fffadb', x, y, 39);
        oval(ghost ? '#182044' : '#ffca49', x, y, 35);
        for (let i = 0; i < 10; i++) {
          const theta = i * Math.PI / 5 + beat / 20;
          const a = x + Math.round(43 * Math.cos(theta)), b = y + Math.round(43 * Math.sin(theta));
          box(CREAM, a - 3, b, 7);
          box(CREAM, a, b - 3, 1, 7);
        }
      } else oval('#142a41a6', x, y, 24);
      fruit(p, index, x, y, active ? 4 : 3, ghost);
      if (ghost) {
        for (let j = 0; j < 5; j++) oval('#96fffb', x + 11 + j * 7, y + 18 + j * 2 + Math.sin(j) * 4, 5 - j);
        for (const d of [-5, 5]) box('#96fffb', x + d - 1, y, 3, 6);
      }
      treeButton(p, x, index, buttons, active && !ghost);
    });
    const keeper = me?.id === state.echo.keeperId;
    const reveal = state.gameStage === 'reveal', recall = state.gameStage === 'recall';
    const role = keeper && !state.echo.ghostPlaced ? 'GHOST' : reveal ? 'CHECK'
      : recall ? 'REPEAT' : cue?.ghost ? 'SKIP' : 'WATCH';
    const color = role === 'SKIP' || role === 'GHOST' ? '#9dfffa' : recall ? '#b2ff87' : CREAM;
    box(INK, width / 2 - 64, 6, 128, 28);
    box(color, width / 2 - 62, 8, 124, 24);
    box('#292447', width / 2 - 60, 10, 120, 20);
    text(p, role, width / 2, 13, color, 3);
    for (let i = 0; i < state.echo.length; i++) {
      const x = width / 2 + (i - (state.echo.length - 1) / 2) * 23;
      oval(INK, x, 49, 10);
      if (reveal) {
        fruit(p, state.echo.tune[i], x, 49, 1);
        if (me?.alive || me?.dingAtMs >= 0) box(me.echoNotes[i] === state.echo.tune[i] ? '#95ff98' : '#ff4169', x - 6, 57, 13, 3);
      } else if (recall && i < answer.length) {
        // Show progress without leaving a visible answer for a neighbor.
        oval('#bcfa86', x, 49, 6);
      } else oval('#62567a', x, 49, 6);
    }
    ledger(p, width, state, me);
  };
}

function ledger({ box, stamp }, width, state, me) {
  const players = Object.values(state.players).filter(p => p.participating);
  const cols = Math.min(6, Math.max(1, players.length)), compact = players.length > 6;
  const cell = Math.min(105, Math.floor((width - 16) / cols));
  const half = Math.floor((cell - 3) / 2), height = compact ? 12 : 22;
  players.forEach((p, i) => {
    const x = width / 2 + (i % cols - (cols - 1) / 2) * cell, y = compact ? 237 + 28 * Math.floor(i / cols) : 250;
    const local = p.id === me?.id, keeper = p.id === state.echo.keeperId;
    const reveal = state.gameStage === 'reveal' && (p.alive || p.dingAtMs >= 0);
    box(local ? CREAM : keeper ? '#8bfffc' : INK, x - half, y - height, 2 * half, 2 * height + 1);
    box('#262441', x - half + 2, y - height + 2, 2 * half - 4, 2 * height - 3);
    const size = compact ? 2 : 3;
    const top = y - Math.round(2.5 * size) - Number(reveal) * (compact ? 4 : 7);
    stamp(['.###.','#####','#.#.#','#####','.###.'], { '#': p.color }, x - half + 6, top, size);
    if (!p.alive) stamp(['.###.','#.#.#','#####','#.#.#'], { '#': '#94f8ff' }, x, top, size);
    for (let h = 0; h < p.hearts; h++) {
      stamp(['.X.X.', 'XXXXX','XXXXX','.XXX.','..X..'], { X: '#ff5773' }, x - 7 + h * size * 6, top, size);
    }
    if (!reveal) return;
    const spacing = Math.min(15, Math.floor((2 * half - 4) / state.echo.length));
    for (let j = 0; j < state.echo.length; j++) {
      const u = x + (j - (state.echo.length - 1) / 2) * spacing;
      const pick = p.echoNotes[j];
      if (spacing >= 13 && !compact && pick != null) fruit({ stamp }, pick, u, y + 10, 1);
      else box(PAINT[pick]?.[0] ?? '#534c69', u - spacing / 2, y + 2, spacing - 1, compact ? 5 : 12);
      box(state.echo.tune[j] === pick ? '#a6fa81' : '#ff575e', u - spacing / 2, y + height - 4, spacing - 1, 2);
    }
  });
}

export function drawEcho(g, state, pad, now, localId, answer = [], gamepad = false) {
  if (!state.echo) return;
  const paint = fieldSurface(g.scene, 'echo', (p, width, height) => orchard(p, width, height, pad / 2));
  paint(state, now, state.players[localId], answer, gamepad);
}
