import { PLAYER_COLORS } from '../shared/constants.js';
import { TILE_LOCK_MS } from '../shared/arena.js';
import { PUNCH_RANGE, PUNCH_IMMUNITY_MS } from '../shared/field.js';
import { fieldSurface, scatter, sceneryFrame } from './field-surface.js';
import { canopy, frame, pillar, CREAM, GOLD, INK } from './landscape.js';

function slab({ box }, x, y, seat, variant) {
  const paint = seat ? PLAYER_COLORS[seat - 1] : ['#677895', '#677895', '#64738c', '#6f7f99'][variant];
  box(INK, x, y, 32, 32);
  box(paint, x + 1, y + 1, 30, 30);
  box('#26204280', x + 1, y + 1, 30, 30);
  box(paint, x + 1, y + 1, 29, 27);
  box('#ffffe455', x + 2, y + 1, 27);
  box('#ffffe455', x + 1, y + 2, 1, 25);
  if (!seat) {
    for (const [dx, dy] of [[3, 3], [24, 3], [3, 22], [24, 22]]) {
      box('#434969', x + dx, y + dy, 4, 4);
      box('#8893ac', x + dx, y + dy, 3, 3);
      box('#c9c8bc', x + dx, y + dy, 2);
    }
    box('#43557166', x + 14, y + 13, 4, 4);
    box('#97a5b9', x + 14, y + 12, 4);
    return;
  }

  // Inset shine leaves the owner's paint color clear across the tile.
  box('#35254655', x + 3, y + 3, 25, 23);
  box(paint, x + 4, y + 4, 23, 21);
  box('#ffffff85', x + 5, y + 5, 7);
  box('#ffffff85', x + 5, y + 6, 2, 2);
}

function mosaic(p, pad, width, height) {
  const { box } = p;
  box('#1c3452', 0, 0, width, height);
  for (let y = 0; y < height; y += 8) {
    for (let x = (y % 16) - 8; x < width; x += 16) {
      box('#2c4964', x, y, 15, 7);
      box('#427486', x, y, 15);
    }
  }
  frame(p, pad - 7, pad - 7, width - 2 * pad + 14, height - 2 * pad + 15);
  for (const x of [8, width - 9]) {
    for (let y = 28; y < height; y += 57) pillar(p, x, y, 21);
  }
  for (const y of [9, height - 10]) {
    for (let x = pad + 8; x < width - pad; x += 16) {
      box('#128886', x - 5, y - 2, 11, 5);
      box('#63caba', x - 2, y - 4, 5, 8);
      box(INK, x - 2, y - 2, 5, 4);
      box(GOLD, x - 1, y - 1, 3, 2);
    }
  }
  const owners = [];
  return (g, state) => {
    const size = state.cellSize / 2;
    for (let i = 0; i < state.tiles.length; i++) {
      const seat = state.tiles[i], col = i % state.columns, row = Math.floor(i / state.columns);
      const x = pad + col * size, y = pad + row * size;
      if (owners[i] !== seat) {
        owners[i] = seat;
        slab(p, x, y, seat, (row * 3 + col) % 4);
      }
      // Keep the lock meter authoritative even after a mid-round refresh.
      const wet = (state.tileGoneAtMs[i] - state.roundElapsedMs) / TILE_LOCK_MS;
      if (!seat || !(wet > 0)) continue;
      g.fillStyle(0xffffff, .2 * wet).fillRect(x * 2 + 3, y * 2 + 3, 57, 52);
      g.fillStyle(0x212041).fillRect(x * 2 + 6, y * 2 + 47, 50, 6);
      g.fillStyle(0xfff8c2).fillRect(x * 2 + 8, y * 2 + 48, Math.ceil(46 * wet), 4);
      if (wet < .63 || !sceneryFrame(state.roundElapsedMs)) continue;
      const d = Math.round((1 - wet) * 24);
      for (const edge of [0, size * 2 - 4]) {
        g.fillStyle(0xfff8c2).fillRect(x * 2 + edge - 1, y * 2 - d, 6, 6);
        g.fillStyle(parseInt(PLAYER_COLORS[seat - 1].slice(1), 16)).fillRect(x * 2 + edge, y * 2 + 1 - d, 4, 4);
      }
    }
  };
}

export function drawTerritory(g, state, pad) {
  const paint = fieldSurface(g.scene, 'mosaic', (p, width, height) => mosaic(p, pad / 2, width, height));
  paint(g, state);
}

const CRUMB = [
  '...#####...', '..#yyyww#..', '.#ywwyyyy#.', '#ywwyooyyy#', '#yyyyoyyyo#',
  '#yoyyyyyoo#', '#yooyoyoyo#', '.#oyyyooo#.', '..#ooooo#..', '...#####...',
];
const BERRY = [
  '......#..####', '..###.###ggg#', '...#ggggggg#.', '....#GGG###..', '..####.####..',
  '.#pprr#rppr#.', '#pwwprrpwwpr#', '#pprrdrrpprr#', '#rrdd###rrrd#', '.#dd#pprr#d#.',
  '..##pwwprr#..', '...#rpprrd#..', '....#rrdd#...', '.....####....',
];
const FLY = [
  '.##.....##.', '...#...#...', '....###....', '...#w#w#...', '...#####...',
  '..#oyyyo#..', '..#ywwwy#..', '..#ywwwy#..', '...#yyy#...', '....###....',
];
const SNACK = {
  '#': INK, y: GOLD, w: '#fffce7', o: '#c66b2f', g: '#cef461', G: '#429749',
  p: '#ff85a8', r: '#f3285b', d: '#a91551',
};

function drawBite({ box, oval, stamp }, bite, x, y, beat) {
  oval('#16264377', x + 1, y + 5, 6, 2);
  if (bite.kind === 'firefly') {
    const flap = (beat + Number(bite.id)) % 2;
    oval('#fff77355', x, y, flap ? 11 : 9);
    oval('#fff77377', x, y, 7);
    for (const side of [-1, 1]) {
      oval(INK, x + side * 5, y - 2 - flap, 4 - flap, 2 + flap);
      oval('#d2faff', x + side * 5, y - 2 - flap, 3 - flap, 1 + flap);
      box('#ffffff', x + side * 5, y - 3 - flap * 2, 2);
    }
    stamp(FLY, SNACK, x - 5, y - 5);
  } else if (bite.kind === 'berry') stamp(BERRY, SNACK, x - 6, y - 7);
  else stamp(CRUMB, SNACK, x - 5, y - 5);
}

function meadow(p, width, height, pad) {
  const { box, oval } = p, random = scatter(834);
  box('#5dac4d', 0, 0, width, height);
  for (let i = 0; i < 500; i++) {
    const x = random(width), y = random(height);
    oval(i & 1 ? '#9ad34b44' : '#35895344', x, y, 3 + random(13), 1 + random(4));
  }
  // Short grass in the clearing, dappled banks and ruined colonnades around it.
  for (let i = 0; i < 1800; i++) {
    const x = random(width), y = random(height);
    box('#29855577', x, y, 3);
    box('#b5da5d88', x + 1, y - 1, 2);
  }
  for (const x of [0, width - pad]) box('#12634b88', x, 0, pad, height);
  for (const y of [0, height - pad]) box('#12634b88', 0, y, width, pad);
  for (const x of [23, width - 28]) {
    for (const y of [19, height - 23]) {
      for (let n = 0; n < 44; n++) {
        const dx = random(46), dy = random(39);
        if (dx + dy > 54) continue;
        oval('#f8e35744', x + (x < 40 ? dx : -dx), y + (y < 40 ? dy : -dy), random(6) + 2, random(3) + 1);
      }
    }
  }
  for (let i = 0; i < 60; i++) {
    const x = random(width), y = random(height), edge = random(2);
    const u = i & 1 ? x : edge ? width - random(16) : random(16);
    const v = i & 1 ? edge ? height - random(16) : random(16) : y;
    oval('#174f49', u, v, 9, 5);
    oval('#288346', u, v - 2, 8, 4);
    oval('#7db338', u - 1, v - 4, 6, 2);
  }
  for (const x of [12, width - 13]) {
    for (const y of [62, 143, height - 34]) pillar(p, x, y, random(17) + 14);
  }
  for (const y of [3, height - 15]) {
    for (const x of [64, 235]) {
      box(INK, x, y, 39, 11);
      box('#b66b5f', x, y + 1, 38, 8);
      box('#f1ac76', x, y + 1, 38, 3);
      box(CREAM, x, y + 1, 38);
      for (let u = 8; u < 29; u += 7) {
        box('#774665', x + u, y + 4, 5, 4);
        box('#fab467', x + u, y + 4, 3, 3);
        box('#885756', x + u, y + 5, 2);
      }
    }
  }
  for (const x of [64, 102, 235, 274]) {
    pillar(p, x, 20, 17);
    pillar(p, x, height - 3, 13);
  }
  for (const [x, y] of [[9, 12], [33, 1], [width - 11, 14], [width - 43, 3],
    [1, 98], [width, 95], [6, height - 18], [28, height - 3], [width - 21, height - 8],
    [139, -8], [190, 0], [147, height], [210, height + 9], [width - 45, height]]) {
    canopy(p, x, y, random(1000));
  }

  const restore = p.copy();
  const grass = Array.from({ length: 85 }, () => [pad + random(width - 2 * pad), pad + random(height - 2 * pad)]);
  const flowers = Array.from({ length: 80 }, (_, i) => {
    const edge = 15 + random(8);
    if (i % 2) return [random(width), i % 4 === 1 ? edge : height - edge];
    return [i % 4 === 0 ? edge : width - edge, random(height)];
  });
  let lastBeat, lastPatch;
  return (state, time) => {
    const beat = sceneryFrame(time, 130);
    if (beat === lastBeat && lastPatch === state.tick) return;
    lastBeat = beat;
    lastPatch = state.tick;
    restore();
    for (const [x, y] of grass) {
      const drift = Math.round(Math.sin((beat + x) / 3));
      box('#338949', x, y, 4);
      box('#338949', x - 1, y - 1, 1, 2);
      box('#458e44', x + 2, y - 2, 1, 3);
      box('#b5de61', x + 2 + drift, y - 3);
      box('#add856', x + 4 + drift, y - 2);
    }
    for (const [x, y] of flowers) {
      const u = x + Math.round(Math.sin(beat / 3 + x));
      box('#274849', x - 2, y, 5);
      box('#8ad026', x, y - 3, 1, 4);
      const color = ['#fff7bc', '#ff8ba4', '#c7abff'][x % 3];
      box(color, u - 2, y - 5, 4, 2);
      box(color, u - 1, y - 6, 2, 4);
      box('#e88935', u - 1, y - 5, 2, 2);
      box('#ffffae', u - 1, y - 5);
    }
    for (let i = 0; i < 5; i++) {
      const x = 32 + i * 59 + 12 * Math.sin(beat / 7 + i), y = (i & 1 ? 21 : height - 21) + 6 * Math.sin(i + beat / 4);
      const wing = 2 + (beat + i) % 2;
      box('#233948', x, y, 1, 3);
      box('#9af1f4', x - wing, y - 1, wing - 1, 2);
      box('#9af1f4', x + 2, y - 1, wing - 1, 2);
    }
    for (const bite of state.entities) drawBite(p, bite, pad + bite.x / 2, pad + bite.y / 2, beat);
  };
}

export function drawMeadow(g, state, pad, time) {
  const paint = fieldSurface(g.scene, 'meadow', (p, width, height) => meadow(p, width, height, pad / 2));
  paint(state, time);
}

export function markPunch(g, player, x, y, size, now) {
  const swing = (now - player.actionAtMs) / 280;
  if (swing >= 0 && swing < 1) {
    const radius = PUNCH_RANGE * (.4 + .6 * Math.sqrt(swing));
    g.lineStyle(9, 0x402042, 1 - swing).strokeCircle(x, y, radius);
    g.lineStyle(5, 0xffe184, 1 - swing).strokeCircle(x, y, radius);
  }
  if (player.stunnedUntilMs > now) {
    // Orbit below the nameplate, including at the upper edge of the arena.
    for (let i = 0; i < 3; i++) {
      const angle = now / 135 + i * 2 * Math.PI / 3;
      const u = Math.round(x + Math.cos(angle) * size * 21);
      const v = Math.max(10, Math.round(y + (Math.sin(angle) * 5 - 32) * size));
      for (const [color, r, w] of [[0x39213d, 10, 5], [0xffdc45, 8, 3], [0xfff8d0, 3, 3]]) {
        g.fillStyle(color).fillRect(u - r, v - w, 2*r, 2*w).fillRect(u - w, v - r, 2*w, 2*r);
      }
    }
  } else if (player.immuneUntilMs > now) {
    const alpha = Math.min(1, (player.immuneUntilMs - now) * 3 / PUNCH_IMMUNITY_MS);
    g.lineStyle(4, 0x7fffee, alpha).strokeEllipse(x, y, 48 * size, 25 * size);
  }
}
