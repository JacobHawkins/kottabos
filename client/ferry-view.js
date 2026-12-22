import { BOARDING_MS, REVEAL_MS } from '../shared/ferry.js';
import { pose } from './crew.js';
import { fieldSurface, scatter, sceneryFrame } from './field-surface.js';
import { CREAM, GOLD, INK, ridge } from './landscape.js';

// The harbor is painted at half resolution. Deck positions double as the
// landing marks for the full-resolution adventurers that jump from the pier.
const DECK = 148, WATERLINE = 185, PIER = 252;
const SAILS = [
  ['#983749', '#ea5547', '#ff9460', '#ffe98b'],
  ['#255683', '#3279aa', '#64c6dc', '#bdf9ef'],
  ['#684198', '#9a5dc1', '#e89add', '#fff3d1'],
];
const SYMBOLS = [
  ['.....X.....', '.X...X...X.', '..X.....X..', '....XXX....', '...XXXXX...', 'XX.XXXXX.XX',
    '...XXXXX...', '....XXX....', '..X.....X..', '.X...X...X.', '.....X.....'],
  ['....XXXX...', '..XXXX.....', '.XXXX......', '.XXX.......', 'XXXX.......', 'XXXX.......',
    'XXXXX.....X', '.XXXXX...XX', '.XXXXXXXXX.', '..XXXXXXX..', '....XXX....'],
  ['.....X.....', '....XXX....', '....XXX....', '...XXXXX...', 'XXXXXXXXXXX', '.XXXXXXXXX.',
    '..XXXXXXX..', '..XXXXXXX..', '..XXX.XXX..', '.XXX...XXX.', '.X.......X.'],
];
const DIGITS = [
  ['XXX','X.X','X.X','X.X','XXX'], ['.X.','XX.','.X.','.X.','XXX'],
  ['XXX','..X','XXX','X..','XXX'], ['XXX','..X','XXX','..X','XXX'],
  ['X.X','X.X','XXX','..X','..X'], ['XXX','X..','XXX','..X','XXX'],
  ['XXX','X..','XXX','X.X','XXX'], ['XXX','..X','.X.','.X.','.X.'],
  ['XXX','X.X','XXX','X.X','XXX'], ['XXX','X.X','XXX','..X','XXX'],
];
const GHOST = [
  '...####...', '..#wwww#..', '.#wwwwww#.', '#wwwwwwww#', '#wwxwwxww#',
  '#wwxwwxww#', '#wppwwppw#', '#wwwwwwww#', '#bwbyywbb#', '#byy##yyb#', '.###..###.',
];
const clamp = x => Math.min(1, Math.max(0, x));
const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
const crossing = (state, now) => state.gameStage === 'reveal' ? Math.max(0, now - state.stageEndsMs + REVEAL_MS) : 0;
const deck = (boat, beat) => DECK + Math.round(1.5 * Math.sin(beat / 3 + boat * 2));
const boatX = (index, width) => Math.round((index + .5) * width / 3);
const ghost = p => !p.alive && p.dingAtMs < 0;

function harbor(p, width, height) {
  const { box, oval } = p, random = scatter(718);
  box('#37305f', 0, 0, width, height);
  for (const [y, paint] of [[14,'#59407a'], [27,'#86558b'], [39,'#b96786'], [50,'#ee8172'], [62,'#ffc470']]) {
    box(paint, 0, y, width, 35);
  }
  for (let i = 0; i < 77; i++) box('#fff9be', random(width), random(37));
  oval('#ffa869', 330, 49, 27);
  oval('#ffdf79', 330, 49, 24);
  oval(CREAM, 330, 49, 22);
  for (let i = 0; i < 19; i++) {
    const x = random(width), y = 15 + random(47);
    box('#ffb182', x, y, 23 + random(30), 2);
    box('#f48a80', x + 7, y - 2, 18, 2);
    box('#ffc48a', x - 6, y + 3, 17);
  }
  ridge(p, width, 82, 31, ['#a44b74','#b9546d','#ef836e'], 54);
  ridge(p, width, 82, 22, ['#543b69','#7d4a7c','#c66375'], 64);
  // Lantern windows step down the hillside toward the water.
  for (let x = 0; x < width; x += 12) {
    const y = 72 - random(10) - Math.max(0, 25 - Math.abs(x - 72) / 3);
    box('#323057', x, y, 12, 84 - y);
    for (let i = 0; i < 6; i++) box('#432e58', x - 2 + i, y - i, 16 - 2 * i, 2);
    box('#e68b71', x - 2, y + 1, 16);
    for (let j = y + 4; j < 80; j += 6) {
      for (const u of [2, 7]) if (random(3)) box(random(2) ? GOLD : '#df7070', x + u, j, 2, 3);
    }
  }
  box('#327d96', 0, 81, width, 145);
  box('#275f85', 0, 113, width, 99);
  box('#17486e', 0, 168, width, 58);
  for (let i = 0; i < 940; i++) {
    const y = 82 + random(134), x = random(width);
    box(y < 110 && Math.abs(x - 330) < 28 ? '#ffd080' : i % 2 ? '#67cec255' : '#172c5f55', x, y, random(14) + 1);
  }
  // Pier, weathered planks, iron studs and a pair of hanging lanterns.
  box(INK, 0, 218, width, height - 218);
  for (let x = 0; x < width; x += 18) {
    box(x % 36 ? '#b5624f' : '#c77252', x, 221, 17, 55);
    box('#ef9964', x, 221, 2, 55);
    for (let i = 0; i < 6; i++) box('#7a3e4c', x + 3 + random(13), 222 + random(44), 1, random(9) + 1);
    for (const y of [228, 272]) box('#55334a', x + 8, y, 2, 2);
    box('#753f48', x, 279, 17, 9);
  }
  for (const y of [220, 276]) {
    box('#6e3946', 0, y, width, 5);
    box('#f6a96b', 0, y, width, 2);
  }
  for (const x of [12, width - 13]) {
    box(INK, x - 5, 208, 11, 70);
    box('#76334a', x - 4, 209, 9, 67);
    box('#de7954', x - 3, 216, 3, 59);
    oval('#ffd05535', x, 222, 18);
    box(INK, x - 7, 211, 15, 22);
    box('#ff7047', x - 6, 214, 13, 16);
    box(GOLD, x - 4, 214, 9, 14);
    box(CREAM, x - 2, 216, 5, 10);
    box(GOLD, x - 7, 235, 15, 2);
  }
  const restore = p.copy();
  const glints = Array.from({ length: 75 }, () => [random(width), 82 + random(134)]);
  let lastTick, lastBeat;
  return (state, now) => {
    const beat = sceneryFrame(now, 80), elapsed = crossing(state, now);
    if (state.tick === lastTick && lastBeat === beat && !elapsed) return;
    lastTick = state.tick;
    lastBeat = beat;
    restore();
    for (const [x,y] of glints) {
      const phase = (beat + x) % 20;
      if (phase < 10) box('#a2f5df', x - phase, y, Math.max(1, 5 - Math.abs(phase - 5)));
    }
    for (let i = 0; i < 3; i++) {
      const x = (beat + 32 + i * 12) % (width + 16), y = 34 + Math.abs(i - 1) * 4;
      for (const s of [-1,1]) {
        box(INK, x + s, y, 2);
        box(INK, x + s * 3, y - (beat % 4 < 2 ? 1 : 0), 2);
      }
    }
    for (let i = 0; i < 3; i++) ship(p, boatX(i, width), i, state, beat, elapsed);
    wave(p, width, state, beat, elapsed);
    bell(p, width / 2, state, now);
  };
}

function ship(p, x, i, state, beat, elapsed) {
  const [shade, paint, light, emblem] = SAILS[i];
  const sink = state.sunkBoat === i ? clamp((elapsed - 760) / 730) : 0;
  const y = deck(i, beat) + Math.round(80 * sink * sink);
  // Clip the hull at the waterline as the mast goes under.
  const box = (c, u, v, w = 1, h = 1) => {
    if (y + v < WATERLINE) p.box(c, x + u, y + v, w, Math.min(h, WATERLINE - y - v));
  };
  p.oval('#132d54aa', x, WATERLINE - 5, 57, 6);
  if (sink < 1) {
    box(INK, -2, -86, 5, 86);
    box('#ffc266', -1, -86, 2, 86);
    for (let u = 1; u <= 21; u++) {
      const flap = Math.round(Math.sin(beat * .5 + u / 6) * u / 12);
      box(paint, u, -85 + flap, 1, 11 - Math.floor(u / 3));
      box(emblem, u, -85 + flap);
    }
    for (const u of [-43, 43]) {
      box(INK, u - 2, -64, 4, 65);
      box('#b66348', u - 1, -64, 2, 65);
      box(GOLD, u - 2, -64, 4, 3);
    }
    box(INK, -48, -69, 96, 6);
    box('#ea9959', -47, -68, 94, 2);
    // A curved square sail with a colored border and a bold central crest.
    for (let v = 0; v < 38; v++) {
      const edge = 38 + Math.round(4 * Math.sin(v / 38 * Math.PI));
      box(INK, -edge, v - 64, edge * 2 + 1);
      box(shade, -edge + 1, v - 64, edge * 2 - 2);
      box(v < 3 || v === 34 ? light : paint, -edge + 4, v - 64, edge * 2 - 10);
      if (v > 3 && v < 34) for (const s of [-1, 1]) box(light, s * (edge - 10), v - 64, 2);
    }
    SYMBOLS[i].forEach((row, v) => {
      for (let u = 0; u < row.length; u++) if (row[u] === 'X') {
        box(shade, u * 2 - 11, v * 2 - 54, 2, 3);
        box(emblem, u * 2 - 11, v * 2 - 56, 2, 2);
      }
    });
    for (let v = 0; v < 31; v++) {
      const edge = 61 - Math.floor(v * v / 46);
      box(INK, -edge, v, edge * 2);
      if (v < 29) box(v < 10 ? '#c56a49' : shade, 2 - edge, v, edge * 2 - 4);
      if (v < 26) box(v < 5 ? '#fbad66' : v < 10 ? '#894252' : v === 10 ? GOLD : paint, 5 - edge, v, edge * 2 - 10);
    }
    for (const s of [-1,1]) {
      box(INK, 57 * s - 6, -7, 12, 10);
      box(GOLD, 57 * s - 5, -6, 10, 4);
      for (const u of [18, 31, 44]) {
        box(INK, u * s - 3, 15, 7, 7);
        box(GOLD, u * s - 2, 16, 5, 5);
        box(CREAM, u * s - 2, 16, 3, 2);
      }
    }
    box(INK, -11, 5, 22, 22);
    box(emblem, -10, 6, 20, 20);
    box(INK, -9, 7, 18, 18);
    DIGITS[i + 1].forEach((row, v) => {
      for (let u = 0; u < 3; u++) if (row[u] === 'X') box(CREAM, u * 3 - 4, 3 * v + 9, 3, 3);
    });
  }
  const aboard = Object.values(state.players).filter(player => player.participating && player.ferryBoat === i);
  const hasGhost = aboard.some(ghost);
  if (hasGhost && sink < .5) {
    const bob = Math.round(2 * Math.sin(beat / 2));
    p.oval('#64efff66', x - 48, DECK - 20 + bob, 15);
    p.stamp(GHOST, { '#': INK, w: '#eaffff', x: INK, b: '#a7faff', y: '#65dcde', p: '#f58c96' },
      x - 58, DECK - 31 + bob, 2);
  }
  if (elapsed > 0 && aboard.some(player => !ghost(player))) {
    const digits = String(aboard.length);
    p.oval(INK, x, 65, 18, 13);
    p.oval(state.sunkBoat === i ? '#e64651' : '#06766d', x, 65, 16, 11);
    for (let j = 0; j < digits.length; j++) {
      p.stamp(DIGITS[digits[j]], { X: CREAM }, x + (j - (digits.length - 1) / 2) * 12 - 4, 58, 3);
    }
  }
  if (sink > 0) {
    for (let j = -10; j <= 10; j++) {
      const t = (sink * 1.8 + Math.abs(j) / 10) % 1;
      const dy = Math.round((1 - t) * t * (80 + (j % 3) * 20));
      p.oval(j % 2 ? '#91fbf7' : CREAM, x + j * 6, WATERLINE - dy, 3, 4);
    }
    p.oval('#48b5c7', x, WATERLINE, 57, 4);
    p.box('#adffef', x - 49, WATERLINE - 3, 98, 2);
  }
}

function wave({ box, oval }, width, state, beat, elapsed) {
  const direction = state.waveFromRight ? -1 : 1;
  const start = direction < 0 ? width - 23 : 23;
  const finish = boatX(state.sunkBoat, width);
  const t = clamp((elapsed - 270) / 490);
  const x = Math.round(start + (finish - start) * t);
  for (let i = 0; i < 9; i++) {
    const u = (i + .5) * width / 9;
    const active = (direction * i - Math.floor(beat / 2) + 90) % 3 === 0;
    const paint = active ? '#ffdf77' : '#89e9eb';
    box(paint, u - 12, 201, 24, 3);
    for (let j = 0; j < 8; j++) box(paint, u + direction * (11 - j), 202 - j, 2, 2 * j + 1);
  }
  if (t >= 1) return;
  const y = 198 - Math.round(t * 15);
  oval('#288fba', x, y, 21, 13);
  oval('#95f4e8', x, y - 3, 17, 13);
  oval('#43bacc', x - 2 * direction, y, 13, 11);
  oval('#17486e', x + 9 * direction, y + 1, 10, 9);
  for (let i = 0; i < 6; i++) oval('#fffadb', x + direction * (i * 5 - 11), y - 13 + Math.abs(2 - i) * 2, 4);
  box('#7ae4e6', x - 20, y + 9, 40, 5);
}

function bell({ box, oval }, x, state, now) {
  const left = state.gameStage === 'boarding' ? clamp((state.stageEndsMs - now) / BOARDING_MS) : 0;
  box(INK, x - 81, 11, 162, 12);
  box('#795777', x - 78, 14, 156, 6);
  box(left < .25 ? '#ff835b' : '#76ffe0', x - 78, 14, Math.round(left * 156), 6);
  oval(INK, x - 86, 17, 13);
  oval(GOLD, x - 86, 16, 6, 7);
  box(CREAM, x - 90, 13, 2, 5);
  box(GOLD, x - 94, 20, 17, 2);
  box(CREAM, x - 87, 23, 3, 2);
}

function dockX(state, id, width) {
  const line = Object.values(state.players).filter(p => p.participating);
  const slot = line.findIndex(p => p.id === id);
  return width / 2 + (slot - (line.length - 1) / 2) * Math.min(91, (width - 90) / line.length);
}

export function drawFerry(g, state, pad, now, localId, choice) {
  const paint = fieldSurface(g.scene, 'ferry', harbor);
  paint(state, now);
  // Confirm the private choice without marking a boat on the public scene.
  if (state.gameStage === 'boarding' && state.players[localId]?.alive && choice != null) {
    const x = dockX(state, localId, state.columns * state.cellSize + pad * 2) + 25, y = 2 * PIER - 45;
    g.fillStyle(0x14444c).fillCircle(x, y, 12);
    g.lineStyle(4, 0x84ffce).lineBetween(x - 6, y, x - 2, y + 5).lineBetween(x - 2, y + 5, x + 6, y - 5);
  }
}

export function drawFerryPlayer(character, g, p, state, local, pad, now) {
  character.container.setVisible(p.participating);
  if (!p.participating) return;
  const width = state.columns * state.cellSize + 2 * pad;
  const start = dockX(state, p.id, width), elapsed = crossing(state, now);
  const specter = ghost(p);
  const lost = p.dingAtMs >= 0;
  const beat = sceneryFrame(now, 80);
  let x = start, y = PIER * 2, size = 1.15, alpha = 1, action = 'rest';
  if (specter) {
    y -= 6 + 4 * Math.sin(beat / 3);
    alpha = .58;
    size = .94;
  } else if (state.gameStage === 'reveal') {
    const group = Object.values(state.players).filter(q => q.participating && q.ferryBoat === p.ferryBoat && !ghost(q));
    const i = group.findIndex(q => q.id === p.id);
    const columns = Math.min(6, group.length), row = Math.floor(i / columns);
    const seats = Math.min(columns, group.length - columns * row);
    const u = 2 * boatX(p.ferryBoat, width / 2) + ((i % columns) - (seats - 1) / 2) * Math.min(49, 196 / columns);
    const v = 2 * deck(p.ferryBoat, beat) - (group.length > 6 && !row ? 28 : 0);
    const jump = reduced?.matches ? 1 : clamp(elapsed / 510);
    const fall = lost ? clamp((elapsed - 760) / 640) : 0;
    x += (u - x) * jump;
    y += (v - y) * jump - 82 * Math.sin(jump * Math.PI) + 94 * fall * fall;
    size += (Math.min(1, 4 / columns) - size) * jump;
    alpha = clamp((1 - fall) * 3);
    action = jump < 1 ? 'jump' : !lost ? 'cheer' : fall > 0 ? 'fall' : 'idle';
  }
  pose(character, action, now);
  character.container.setPosition(Math.round(x), Math.round(y)).setScale(size).setRotation(0)
    .setAlpha(alpha * (p.connected ? 1 : .55)).setDepth(10 + y + Number(local));
  character.ring.setVisible(local);
  character.label.setVisible(local);
  if (local) character.label.setText('YOU').setFontSize(15).setPosition(0, -55);
  const hearts = p.hearts + Number(lost && elapsed < 760);
  for (let i = 0; i < hearts; i++) {
    const u = Math.round(start + (i - (hearts - 1) / 2) * 19), v = PIER * 2 + 21;
    g.fillStyle(0x451d39).fillRect(u - 9, v - 3, 18, 9).fillTriangle(u - 9, v + 4, u + 9, v + 4, u, v + 13);
    g.fillStyle(0xff4365).fillRect(u - 7, v, 14, 5).fillRect(u - 6, v - 2, 5, 2).fillRect(u + 1, v - 2, 5, 2);
    g.fillTriangle(u - 7, v + 4, u + 7, v + 4, u, v + 11).fillStyle(0xffddb7).fillRect(u - 5, v, 3, 2);
  }
}
