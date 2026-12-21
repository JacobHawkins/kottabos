import {
  mazeCourse, MAZE_COURSES, MAZE_SIZE, FALL_MS, bridgeAt, bridgeCenter,
} from '../shared/maze.js';
import { fieldSurface, scatter, sceneryFrame } from './field-surface.js';
import { canopy, CREAM, GOLD, INK } from './landscape.js';

const SIZE = MAZE_SIZE / 2;

function drawBridge({ box }, course, col, row, pad) {
  const x = pad + col * SIZE, y = pad + row * SIZE;
  const n = bridgeAt(col, row - 1, course) >= 0, s = bridgeAt(col, row + 1, course) >= 0;
  const w = bridgeAt(col - 1, row, course) >= 0, e = bridgeAt(col + 1, row, course) >= 0;
  if (!s) {
    box('#111331aa', x, y + SIZE, SIZE, 6);
    box('#542e40', x, y + SIZE, SIZE, 3);
    box('#8f4e43', x, y + SIZE, SIZE);
  }
  const across = (w || e) && !(n && s);
  function plank(color, dx, dy, width, height) {
    if (across) box(color, x + dy, y + dx, height, width);
    else box(color, x + dx, y + dy, width, height);
  }
  for (let i = 0; i < SIZE; i += 4) {
    plank('#793f38', 0, i, SIZE, 4);
    plank(i % 8 ? '#d9854d' : '#e89f51', 0, i, SIZE, 3);
    plank('#ffc873', 2, i, 10, 1);
    plank('#bc613f', (i + 3 * col + row) % 7 + 3, i + 2, 4, 1);
    plank('#723b40', 2, i + 1, 1, 1);
    plank('#723b40', SIZE - 3, i + 1, 1, 1);
  }
  // Only the outer edge is gilded. Every fork remains open to the exact
  // boundary checked by bridgeAt, including the full width of the junction.
  if (!n) box(CREAM, x, y, SIZE);
  if (!s) box(CREAM, x, y + SIZE - 1, SIZE);
  if (!w) box(CREAM, x, y, 1, SIZE);
  if (!e) box(CREAM, x + SIZE - 1, y, 1, SIZE);
}

function lagoon(p, width, height, course, pad) {
  const { box, oval, stamp } = p;
  const region = MAZE_COURSES.indexOf(course);
  const random = scatter(836 + region);
  const [water, light, dark, shine] = [
    ['#154467', '#175476', '#19385b', '#217891'],
    ['#235873', '#2d6783', '#214765', '#519aa6'],
    ['#0f5059', '#116262', '#183f55', '#1e8a83'],
    ['#323265', '#404377', '#232c59', '#575a98'],
  ][region];
  box(water, 0, 0, width, height);
  for (let i = 0; i < 620; i++) {
    const x = random(width), y = random(height);
    oval(i % 2 ? light : dark, x, y, random(16) + 2, random(4) + 1);
    box(shine, x - 4, y, random(6) + 2);
  }
  const falls = [width * .19, width * .48, width * .76].map(x => Math.round(x));
  for (let x = -3; x < width; x += 16) {
    const bottom = 12 + random(6);
    box(INK, x, 0, 16, bottom + 4);
    box('#37315b', x, 0, 15, bottom + 2);
    box('#584673', x + 2, 0, 11, bottom + 1);
    box('#8c6982', x + 2, 0, 4, bottom - 4);
    box('#13655e', x, 0, 16, 5);
    box('#56b977', x, 0, 16, 2);
    box('#299170', x + 2, 2, 2, random(7) + 1);
    box('#2496ab', x, bottom + 5, 9);
  }
  for (const x of falls) {
    box('#2184bd', x - 10, 0, 21, 23);
    box('#43c2d0', x - 9, 0, 14, 22);
    oval('#268ca7', x, 23, 16, 4);
  }
  for (let i = 0; i < 55; i++) {
    const x = random(width), y = random(height);
    const col = Math.floor((x - pad) / SIZE), row = Math.floor((y - pad) / SIZE);
    if (y < 32 || bridgeAt(col, row, course) >= 0) continue;
    oval('#0f3254', x, y + 1, 5, 3);
    oval('#147672', x, y, 5, 3);
    box('#41af88', x - 3, y - 2, 6);
    box(water, x, y, 5);
    if (i % 3 === 0) {
      box('#d487bb', x - 3, y - 2, 4, 2);
      box('#ffddcf', x - 2, y - 3, 2);
    }
  }
  const ripples = [];
  for (let i = 0; i < 130; i++) {
    const x = 16 + random(width - 44), y = 32 + random(height - 56);
    const col = Math.floor((x - pad) / SIZE), row = Math.floor((y - pad) / SIZE);
    if ([col, col + 1].every(c => bridgeAt(c, row, course) < 0 && bridgeAt(c, row - 1, course) < 0)) {
      ripples.push([x, y]);
    }
  }
  for (let x = 0; x < width; x += 4) {
    const blade = random(6);
    box('#133849', x, height - blade - 2, 5, 9);
    box('#20795c', x + 2, height - blade - 2, 1, blade + 2);
    box('#72b953', x + 1, height - blade - 4, 1, 3);
  }
  for (const x of [0, width]) {
    for (const y of [12, height - 12]) {
      canopy(p, x, y, random(200));
      canopy(p, x + (x ? -20 : 20), y + (y > 20 ? 12 : -12), random(200));
    }
  }
  const lamps = [];
  course.layout.forEach((line, row) => {
    for (let col = 0; col < line.length; col++) {
      if (line[col] === '.') continue;
      drawBridge(p, course, col, row, pad);
      if (line[col] === '#' && bridgeAt(col, row - 1, course) < 0 &&
          bridgeAt(col, row + 1, course) >= 0 && (col + row) % 3 !== 0) {
        lamps.push([pad + col * SIZE + 2, pad + row * SIZE]);
      }
    }
  });
  for (const [x, y] of lamps) {
    oval('#ff7d3222', x, y - 4, 15);
    oval('#ff962c38', x, y - 4, 9);
    box(INK, x - 1, y - 9, 3, 12);
    box(INK, x - 4, y - 9, 9, 2);
    box('#ef974c', x - 3, y - 9, 6);
    box(INK, x - 3, y - 7, 7, 7);
    box('#ff8b30', x - 2, y - 7, 5, 6);
  }
  const start = bridgeCenter(course.start), finish = bridgeCenter(course.finish);
  const fx = pad + finish.x / 2, fy = pad + finish.y / 2;
  stamp(['w..w..', 'ww.ww.', '.ww.ww', 'ww.ww.', 'w..w..'], { w: CREAM }, pad + start.x / 2 - 6, pad + start.y / 2 - 5, 2);
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) box((x + y) % 2 ? INK : CREAM, fx - 8 + x * 2, fy - 8 + y * 2, 2, 2);
  }
  box(INK, fx + 2, fy - 21, 3, 25);
  box(GOLD, fx + 3, fy - 21, 1, 24);
  oval(CREAM, fx + 3, fy - 21, 2);
  const restore = p.copy();
  let last;
  return time => {
    const beat = sceneryFrame(time, 140);
    if (last === beat) return;
    last = beat;
    restore();
    for (const [x, y] of ripples) {
      const offset = (beat + y) % 5;
      box(offset < 3 ? '#3499ac' : '#237794', x + offset, y, 2 + offset);
    }
    for (const x of falls) {
      for (let dx = -9; dx <= 9; dx += 3) {
        box('#96f7ee', x + dx, (beat * 3 + dx * dx) % 17, 1, 6);
        oval('#b3fff1', x + dx, 20 + (beat + dx + 9) % 3, 3, 2);
      }
      box('#65dcd7', x - 7, 25 + beat % 2, 15);
    }
    for (const [x, y] of lamps) box(CREAM, x - 1, y - 6, 3, 3 + (x + beat) % 2);
    for (let i = 0; i < 14; i++) {
      const wave = Math.round(Math.sin(i * .5 + beat));
      box(CREAM, fx + 4 + i, fy - 18 + wave, 1, 10 - Math.floor(i / 2));
      box('#dc3353', fx + 4 + i, fy - 17 + wave, 1, 8 - Math.floor(i / 2));
    }
  };
}

export function drawMaze(g, state, pad) {
  const course = mazeCourse(state);
  const paint = fieldSurface(g.scene, 'lagoon-' + course.name,
    (p, width, height) => lagoon(p, width, height, course, pad / 2));
  paint(state.roundElapsedMs);
  for (const player of Object.values(state.players)) {
    if (!player.participating || player.stunnedUntilMs <= state.roundElapsedMs) continue;
    const fraction = Math.min(1, (player.stunnedUntilMs - state.roundElapsedMs) / FALL_MS);
    const x = pad + player.x, y = pad + player.y;
    g.lineStyle(2, 0xffd179, .8).strokeCircle(x, y, 7 + 13 * fraction);
    g.lineStyle(3, 0xffde8f).lineBetween(x - 10, y + 10, x - 10 + 20 * fraction, y + 10);
  }
}
