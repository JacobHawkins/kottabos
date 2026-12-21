import { scatter } from './field-surface.js';

export const INK = '#212041', CREAM = '#fff3bd', GOLD = '#ffc252';
const LEAVES = ['#143847', '#126049', '#25834b', '#63ac43', '#a8d543', '#deec71'];

function leafCluster({ box, oval }, x, y, r, light, random) {
  oval(LEAVES[0], x, y, r, r - 1);
  oval(LEAVES[1], x, y - 1, r - 1, r - 2);
  oval(LEAVES[2], x, y - 3, r - 2, r - 3);
  for (let i = 0; i < r * 3; i++) {
    const u = x + random(2 * r - 4) - r + 2, v = y + random(r) - r + 3;
    if (Math.hypot(u - x, v - y) > r - 1) continue;
    const shade = (v < y - 2 ? 2 : 1) + light + random(2);
    box(LEAVES[shade - 1], u - 2, v, 4, 2);
    box(LEAVES[shade], u - 2, v - 1, 2);
    box(LEAVES[shade], u, v - 2, 2);
  }
}

export function canopy(p, x, y, seed) {
  const random = scatter(seed);
  p.oval('#13374b77', x + 4, y + 7, 19, 14);
  for (const [dx, dy, radius, sun] of [[-8, 3, 10, 0], [6, 6, 10, 0], [11, -2, 8, 1],
    [-3, 4, 9, 1], [-10, -6, 9, 1], [3, -8, 11, 2]]) {
    leafCluster(p, x + dx, y + dy, radius, sun, random);
  }
}

export function pillar({ box, oval }, x, y, height) {
  const top = y - height;
  oval('#17254688', x + 3, y, 11, 3);
  box(INK, x - 9, y - 6, 19, 7);
  box('#997172', x - 8, y - 5, 17, 4);
  box('#ecbc87', x - 8, y - 5, 14, 2);
  box(INK, x - 7, top, 15, height - 4);
  box('#886076', x - 6, top, 13, height - 5);
  box('#e3a575', x - 6, top, 10, height - 5);
  for (const dx of [-5, -1, 3]) {
    box('#ffd793', x + dx, top + 2, 2, height - 8);
    box('#bc7e65', x + dx + 2, top + 2, 1, height - 8);
  }
  box(INK, x - 8, top - 3, 17, 6);
  box('#ae7465', x - 7, top - 2, 15, 4);
  box('#f4be7c', x - 7, top - 2, 13, 3);
  box(CREAM, x - 6, top - 2, 10);
  box('#74a944', x + 1, top - 3, 5, 2);
  box('#48874b', x + 4, top - 1, 2, 5);
}

export function frame({ box }, x, y, w, h) {
  box(INK, x, y, w, h);
  box('#904449', x + 1, y + 1, w - 2, h - 2);
  box('#ef8b49', x + 1, y + 1, w - 3, h - 4);
  box(CREAM, x + 2, y + 1, w - 4);
  box('#794156', x + 3, y + 3, w - 6, h - 7);
  box(GOLD, x + 4, y + 4, w - 8, h - 9);
  for (const u of [x + 4, x + w - 5]) {
    for (const v of [y + 4, y + h - 6]) {
      box(INK, u - 2, v - 1, 5, 3);
      box(INK, u - 1, v - 2, 3, 5);
      box('#d76241', u - 1, v - 1, 3, 3);
      box(GOLD, u - 1, v - 1, 2, 2);
      box(CREAM, u - 1, v - 1);
    }
  }
}

// Distant escarpments step in whole pixels. Two or three passes make
// distinct planes of scenery behind the side-on races and the high temple.
export function ridge({ box }, width, base, height, colors, seed) {
  const random = scatter(seed);
  let elevation = height * .5, slope = 0;
  for (let x = 0; x < width; x += 2) {
    if (x % 8 === 0 || elevation >= height || elevation <= 2) {
      slope = elevation >= height ? -2 : elevation <= 2 ? 2 : random(7) - 3;
    }
    elevation = Math.max(1, Math.min(height, elevation + slope));
    const y = base - elevation;
    box(colors[0], x, y, 2, elevation);
    box(colors[1], x, y, 2, Math.min(1 + random(3) + (slope > 0 ? 5 : 0), elevation));
    box(colors[2], x, y, 2);
  }
}
