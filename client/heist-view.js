import {
  BEAM_HALF_ANGLE, COVER, DOCK, FLASH_MS, HEIST, LAMP, MIRRORS, REFLECTION_RADIUS, SWEEP_MS,
  heistAction, onDock, rayEnd, reflection, sheltered, sweepAt,
} from '../shared/heist.js';
import { fieldSurface, scatter, sceneryFrame } from './field-surface.js';
import { CREAM, GOLD, INK } from './landscape.js';

const navy = 0x231d40, gold = 0xffbf38, white = 0xfffbe3, mint = 0x67ffd1;
const DIGITS = ['010110010010111', '111001111100111', '111001111001111'];

function rock({ box, oval }, x, y, radius) {
  oval('#33234280', x + 1, y + 5, radius + 4, radius - 1);
  oval(INK, x, y, radius, radius - 1);
  oval('#554e78', x, y - 2, radius - 1, radius - 2);
  oval('#777ca1', x - 2, y - 4, radius - 4, radius - 4);
  oval('#9fabc7', x - 4, y - 8, radius - 8, 5);
  box('#d9e7db', x - 8, y - 11, 7, 2);
  for (const [dx, dy] of [[-8, 6], [7, 9], [11, 1]]) {
    oval('#393453', x + dx, y + dy, 5, 4);
    oval('#787698', x + dx - 1, y + dy - 1, 4, 3);
    box('#abb7b9', x + dx - 3, y + dy - 3, 4);
  }
  for (const [dx, dy] of [[-11, -8], [4, -12], [7, -10]]) {
    box('#0e7663', x + dx, y + dy, 6, 3);
    box('#9ade63', x + dx, y + dy - 1, 4, 2);
  }
}

function rowboat({ box, oval }, x, y, side) {
  oval('#38244488', x, y + 5, 19, 12);
  for (let d = -17; d <= 16; d++) {
    const h = d < 0 ? 11 : Math.max(1, 12 - Math.floor(d * d / 24));
    const u = x + side * d;
    box(INK, u, y - h, 1, 2 * h + 5);
    if (d === -17 || d === 16) continue;
    box('#b43250', u, y - h + 2, 1, 2 * h + 1);
    box(CREAM, u, y - h + 1, 1, h * 2 - 2);
    if (h > 4 && d > -14) box('#76454b', u, y - h + 4, 1, h * 2 - 8);
  }
  for (const dx of [-9, -1, 7]) {
    box('#4c3548', x + side * dx - 2, y - 7, 4, 14);
    box('#df8d50', x + side * dx - 2, y - 7, 3, 13);
    box('#ffd58a', x + side * dx - 2, y - 6, 1, 12);
  }
  for (let i = -14; i < 15; i++) {
    box(INK, x + i, y + i * side, 4, 3);
    box('#f7b460', x + i, y + i * side, 3, 2);
  }
  box('#ffdea0', x - 15, y - side * 14, 6, 5);
}

function lighthouse({ box, oval, stamp }, x, y) {
  oval('#79557a77', x, y + 23, 22, 7);
  oval(INK, x, y + 23, 17, 5);
  for (let d = 0; d < 25; d++) {
    const r = 8 + Math.floor(d / 4);
    const red = d % 13 < 6;
    box(INK, x - r, y + d, 2 * r + 1);
    box(red ? '#ad2f54' : '#b79093', x - r + 1, y + d, 2 * r - 1);
    box(red ? '#f45150' : '#ffe5ab', x - r + 1, y + d, 2 * r - 5);
    box(red ? '#ff9472' : '#fffbce', x - r + 3, y + d, 2);
  }
  box(INK, x - 3, y + 14, 7, 11);
  box('#6a4665', x - 2, y + 15, 5, 9);
  box(GOLD, x + 1, y + 20, 1, 2);
  box(INK, x - 13, y + 5, 27, 4);
  box(GOLD, x - 12, y + 6, 25);
  stamp(['......#......', '.....#y#.....', '....#rrd#....', '..##rrrdd##..', '.#rrrrrdddd#.', '#############'],
    { '#': INK, y: GOLD, r: '#ff6453', d: '#af344c' }, x - 13, y - 16, 2);
  box(INK, x - 8, y - 5, 17, 10);
  box(GOLD, x - 6, y - 4, 13, 9);
  box(CREAM, x - 4, y - 3, 9, 7);
}

function dock({ box, oval, stamp }, pad) {
  const x = pad + DOCK.x / 2, y = pad + DOCK.y / 2, w = DOCK.width / 2;
  box(INK, x - 2, y - 1, w + 4, 62);
  for (let i = 0; i < 8; i++) {
    const v = y + i * 8;
    box('#a45242', x, v, w, 7);
    box(i % 2 ? '#ed9f62' : '#dd8751', x, v, w, 5);
    box('#ffc57b', x, v, w);
    for (const u of [x + 3, x + w - 5]) box('#683843', u, v + 2, 2, 2);
  }
  for (const u of [x, x + w]) {
    for (const v of [y, y + 33]) {
      box(INK, u - 5, v - 7, 11, 14);
      box('#aa4943', u - 4, v - 7, 9, 13);
      box(CREAM, u - 4, v - 3, 9, 4);
      oval(INK, u, v - 7, 5, 4);
      oval('#62ffe2', u, v - 7, 4, 3);
      box('#fffbe5', u - 2, v - 9, 3, 2);
    }
  }
  box(INK, x + 26, y + 3, 54, 16);
  box('#0a786e', x + 27, y + 4, 52, 14);
  stamp(['###...##..#..#.#..#', '#..#.#..#.##.#.#.#.', '###..####.#.##.##..',
    '#..#.#..#.#..#.#.#.', '###..#..#.#..#.#..#'], { '#': CREAM }, x + 34, y + 6, 2);
  for (const dx of [15, w - 15]) {
    stamp(['..##..', '..##..', '######', '.####.', '..##..'], { '#': INK }, x + dx - 6, y + 7, 2);
    stamp(['..##..', '..##..', '######', '.####.', '..##..'], { '#': '#81ffd7' }, x + dx - 6, y + 6, 2);
  }
}

function beach(p, width, height, pad) {
  const { box, oval, stamp } = p, random = scatter(3141);
  box('#125477', 0, 0, width, height);
  for (let i = 0; i < 600; i++) {
    const x = random(width), y = random(height);
    oval(i % 2 ? '#0c4067' : '#1a8998', x, y, random(14) + 2, random(4) + 1);
    box('#26a5af', x - 4, y, random(6) + 1);
  }
  const wave = [];
  for (let y = pad - 14; y < height - pad + 14; y++) {
    const side = Math.abs(y - height / 2);
    const inset = Math.max(side - 118, 0);
    const x = pad - 12 + Math.round(Math.sin(y / 7) * 2) + Math.min(22, inset);
    const rim = Math.abs(y - height / 2) - (height / 2 - pad);
    for (const [n, color] of [[0, '#26bcc0'], [4, '#9ef3da'], [6, '#fff0be'], [8, '#c47b59'], [11, '#f4b976']]) {
      if (rim <= 14 - n) box(color, x + n, y, width - (x + n) * 2);
    }
    if (y % 6 === 0) wave.push([x, y]);
  }
  for (let i = 0; i < 360; i++) {
    const x = pad + random(width - 2 * pad), y = pad + random(height - 2 * pad);
    oval(i % 2 ? '#edad6d' : '#f8c580', x, y, 2 + random(11), 1 + random(3));
    box('#d88b5d', x, y, 2);
    box('#ffe195', x + 1, y - 1, 3);
  }
  for (let i = 0; i < 44; i++) {
    const x = pad + random(width - 2 * pad), y = pad + random(height - 2 * pad);
    stamp(i % 2 ? ['..p..', 'ppppp', '.php.', '.p.p.'] : ['.hhh.', 'hphph', 'ppppp', '.ppp.'],
      { p: i % 2 ? '#e77457' : '#ec9664', h: '#fff1ad' }, x, y);
  }
  // Rasterize the actual occlusion test once so the visible blue wedges
  // agree with the server all the way to the waterline.
  for (let y = pad; y < height - pad; y++) {
    let start = -1;
    for (let x = pad; x <= width - pad; x++) {
      const shade = x < width - pad && sheltered({ x: (x - pad) * 2, y: (y - pad) * 2 });
      if (shade && start < 0) start = x;
      if (!shade && start >= 0) {
        box('#174896bf', start, y, x - start);
        box('#85e2ee', start, y);
        box('#85e2ee', x - 1, y);
        start = -1;
      }
    }
  }
  for (const c of COVER) {
    const x = pad + c.x / 2, y = pad + c.y / 2;
    if (c.boat) rowboat(p, x, y, c.x < LAMP.x ? 1 : -1);
    else rock(p, x, y, c.r / 2);
  }
  dock(p, pad);
  lighthouse(p, pad + LAMP.x / 2, pad + LAMP.y / 2);
  const restore = p.copy();
  let last;
  return beat => {
    if (beat === last) return;
    last = beat;
    restore();
    for (const [x, y] of wave) {
      const offset = (y + beat) % 6;
      for (const u of [x - offset, width - x + offset]) {
        box('#73eddf', u, y, 3, 2);
        box('#c7ffdf', u + 2, y + 1, 3);
      }
    }
  };
}

function light(g, pad, now) {
  const x = pad + LAMP.x, y = pad + LAMP.y;
  const beam = sweepAt(now);
  const end = angle => {
    const a = Math.max(-1.528, Math.min(1.528, angle));
    const point = rayEnd(LAMP, Math.sin(a), Math.cos(a));
    return { x: pad + point.x, y: pad + point.y };
  };
  if (beam.active) {
    for (const [radius, color, alpha] of [[BEAM_HALF_ANGLE, 0xffde31, .74], [.032, 0xfffbd7, .8]]) {
      const points = [{ x, y }];
      for (let i = -18; i <= 18; i++) points.push(end(beam.angle + radius * i / 18));
      g.fillStyle(color, alpha).fillPoints(points, true);
    }
    const edge = end(beam.angle + BEAM_HALF_ANGLE * beam.direction);
    g.lineStyle(3, 0xe74735).lineBetween(x, y, edge.x, edge.y);
  }
  // Preview where the beam will be in one second. The arrows point into
  // the sweep even while the lamp pauses to reverse direction.
  const future = sweepAt(now + 1000);
  if (future.active && future.sweep * SWEEP_MS < HEIST.duration) {
    const to = end(future.angle);
    const count = Math.ceil(Math.hypot(to.x - x, to.y - y) / 15);
    for (let i = 1; i < count; i++) {
      const u = x + (to.x - x) * i / count, v = y + (to.y - y) * i / count;
      g.fillStyle(0xab4026).fillCircle(u, v, 4);
      g.fillStyle(white).fillCircle(u, v, 2.5);
    }
  }
  const direction = now % SWEEP_MS >= 6800 ? -beam.direction : beam.direction;
  for (let i = 0; i < 3; i++) {
    const u = x + direction * (31 + i * 14);
    g.fillStyle(gold).fillTriangle(u, y - 7, u + direction * 10, y, u, y + 7);
  }
  g.fillStyle(gold, .26).fillCircle(x, y, 24);
  g.fillStyle(white).fillCircle(x, y, 7);
}

function mirror(g, m, index, pad, now, available) {
  const x = pad + m.x, y = pad + m.y, end = reflection(m);
  const dx = end.x - m.x, dy = end.y - m.y;
  if (m.owner && now < m.due) {
    const count = Math.ceil(Math.hypot(dx, dy) / 16);
    for (let i = 1; i < count; i++) {
      const u = x + i * dx / count, v = y + i * dy / count;
      g.fillStyle(navy).fillCircle(u, v, 4);
      g.fillStyle(0xff83ca).fillCircle(u, v, 3);
    }
  } else if (m.owner && now < m.due + FLASH_MS) {
    g.lineStyle(REFLECTION_RADIUS * 2, 0xf32375, .65).lineBetween(x, y, x + dx, y + dy);
    g.lineStyle(6, white).lineBetween(x, y, x + dx, y + dy);
  }
  // The glass lies halfway between the incoming and reflected directions.
  const angle = m.owner ? (Math.atan2(m.y - LAMP.y, m.x - LAMP.x) + Math.atan2(dy, dx)) / 2
    : index === 1 ? 0 : Math.PI / 2;
  const a = Math.cos(angle) * 25, b = Math.sin(angle) * 25;
  const color = m.owner ? 0xff75b4 : available ? mint : gold;
  g.lineStyle(14, navy).lineBetween(x - a, y - b, x + a, y + b);
  g.lineStyle(9, color).lineBetween(x - a, y - b, x + a, y + b);
  g.lineStyle(4, white).lineBetween(x - a, y - b, x + a, y + b);
  g.fillStyle(navy).fillCircle(x, y, 19);
  g.lineStyle(3, color).strokeCircle(x, y, 17);
  for (let i = 0; i < 15; i++) {
    if (DIGITS[index][i] === '1') g.fillStyle(white).fillRect(x - 6 + i % 3 * 4, y - 10 + Math.floor(i / 3) * 4, 4, 4);
  }
}

function jewel(g, x, y, ruby, scale) {
  const r = scale * (ruby ? 16 : 12);
  for (const [size, color] of [[1, navy], [.8, ruby ? 0xd4215b : 0x007668], [.52, ruby ? 0xff7289 : mint]]) {
    const d = size * r;
    g.fillStyle(color).fillTriangle(x - d, y, x, y - d * 1.3, x + d, y)
      .fillTriangle(x - d, y, x + d, y, x, y + d * 1.3);
  }
  g.fillStyle(white).fillRect(x - .4 * r, y - .54 * r, .36 * r, .38 * r);
}

export function drawHeist(g, state, pad, now, playerId) {
  const beat = sceneryFrame(now, 145);
  const paint = fieldSurface(g.scene, 'ruby-cove', (p, w, h) => beach(p, w, h, pad / 2));
  paint(beat);
  light(g, pad, now);
  const me = state.players[playerId];
  for (let i = 0; i < MIRRORS.length; i++) {
    mirror(g, state.entities[i], i, pad, now, heistAction(state, me, i));
  }
  g.lineStyle(5, mint).lineBetween(pad + DOCK.x, pad + DOCK.y, pad + DOCK.x + DOCK.width, pad + DOCK.y);
  for (const gem of state.entities) {
    if (gem.kind === 'mirror' || gem.owner || gem.due > now) continue;
    const x = gem.x + pad, y = gem.y + pad, ruby = gem.kind === 'ruby';
    g.fillStyle(navy, .38).fillEllipse(x, y + 8, 27, 10);
    if (ruby) g.lineStyle(3, white).strokeCircle(x, y, 25 + beat % 3);
    jewel(g, x, y - 4 - (beat + Math.round(gem.x)) % 3, ruby, 1);
  }
}

export function markHeistPlayer(g, p, state, x, y, size, now, local) {
  if (!p.alive) return;
  if (now - p.hitAtMs < 650) {
    g.lineStyle(4, 0xff455b, 1 - (now - p.hitAtMs) / 650).strokeCircle(x, y - 12, 20 + (now - p.hitAtMs) / 15);
  }
  if (p.immuneUntilMs > now || sheltered(p) || onDock(p)) {
    g.lineStyle(3, 0x74f3ff).strokeEllipse(x, y + 1, 42 * size, 21 * size);
  }
  const scale = Math.min(1.7, size);
  const v = y + (local && y < 90 * size ? 33 : 12) * size;
  g.fillStyle(navy, .9).fillRect(x - 19 * scale, v, 38 * scale, 12 * scale);
  for (let i = 0; i < 3; i++) {
    const u = x + (i - 1) * 12 * scale;
    g.fillStyle(i < p.hearts ? 0xff586a : 0x68516d)
      .fillRect(u - 5 * scale, v + 2 * scale, 4 * scale, 4 * scale)
      .fillRect(u + scale, v + 2 * scale, 4 * scale, 4 * scale)
      .fillTriangle(u - 5 * scale, v + 5 * scale, u + 5 * scale, v + 5 * scale, u, v + 10 * scale);
  }
  for (let i = 0; i < Math.min(p.haul, 3); i++) jewel(g, x + 19 * size, y - (8 + 10 * i) * size, false, .45 * size);
}
