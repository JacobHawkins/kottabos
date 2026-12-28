import { brush, scatter } from './field-surface.js';
import { CREAM, GOLD } from './landscape.js';

const INK = '#171334';
const FLAGS = ['#ff5373', '#ffbc36', '#39e6c4', '#9f79ff', '#ff7953', '#6acfff'];

export function glint({ box }, x, y, color, r = 2) {
  box(color, x - r, y, 2 * r + 1);
  box(color, x, y - r, 1, 2 * r + 1);
  box('#fffde2', x, y);
}

function night(p, random) {
  const { box, oval } = p;
  const shades = ['#0c0d32', '#10113e', '#141648', '#1b1c58', '#242165', '#312773',
    '#432f83', '#58388f', '#724198', '#984d9e', '#c361a1', '#f7889b', '#ffb093'];
  shades.forEach((color, i) => {
    box(color, 0, 8 * i, 384, 8);
    for (let x = 0; x < 384; x += 2) box(color, x, 8 * i - 1, 1);
  });
  // The star river curves up out of the valley. Keep a dark patch for the cup.
  for (let i = 0; i < 650; i++) {
    const x = random(384), y = Math.round(63 - x * .19 + 7 * Math.sin(x / 33)) + random(19) - random(19);
    oval(i % 3 ? '#6e65ff0d' : '#35baff12', x, y, 4 + random(14), 1 + random(4));
    if (i % 2) box(['#a09cff', '#56a2de', '#8176cd'][i % 3], x, y);
  }
  for (let i = 0; i < 240; i++) {
    const x = random(384), y = random(83);
    if (i % 19) box(['#7466b2', '#c8ceff', '#577dd1', '#ffe9ab'][random(4)], x, y);
    else glint(p, x, y, '#87c3ff', 1);
  }
  for (const r of [32, 25, 19, 15, 13]) oval('#78dfff14', 329, 23, r);
  oval('#ffe88d', 329, 23, 11);
  oval('#fff9c9', 329, 22, 10);
  oval('#25306d', 333, 19, 10);
  glint(p, 335, 20, '#ffce75', 2);
  // Stepped cloud banks with the last light caught on their lower edges.
  for (const [x, y, w] of [[4, 49, 76], [78, 70, 82], [131, 59, 36], [208, 75, 83],
    [257, 58, 118], [299, 40, 79], [345, 29, 50], [20, 23, 35]]) {
    for (const [dy, tint] of [[2, '#ee83cd55'], [0, '#432e76']]) {
      box(tint, x, y + dy, w, 2);
      for (let i = 1; i < 7; i++) {
        const r = 3 + (i * 7 + w) % 9;
        oval(tint, x + i * w / 8, y + dy - (r >> 2), r, r >> 2);
      }
    }
    box('#ef91bc99', x - 6, y + 3, w / 4);
    box('#b274ba', x + w / 2, y + 5, w / 3);
  }
}

function valley({ box, oval }, random) {
  // Ridges, firs, a walled town and its reflection in the mill pond.
  for (let layer = 0; layer < 3; layer++) {
    const color = ['#734590', '#47377c', '#2a2861'][layer];
    for (let x = 0; x < 384; x += 2) {
      const y = 80 + layer * 9 + 6 * Math.sin(x / 20 + layer) - 4 * Math.sin(x / 9) + random(3);
      box(color, x, y, 2, 110 - y);
      if (!layer) box('#ac62a2', x, y, 2, 1 + random(3));
      if (layer === 2 && !random(4)) {
        const h = 2 + random(7);
        box(color, x, y - h, 1, h);
        box(color, x - 1, y - h / 2, 3, h);
      }
    }
  }
  for (let x = 58; x < 325; x += 7) {
    const h = 3 + random(10), y = 107 - h;
    box('#242053', x, y, 7, h);
    for (let i = 0; i < 4; i++) box('#242053', x + i, y - i, 8 - 2 * i);
    for (let i = 0; i < 4; i++) box(i % 2 ? '#ed907f' : '#ffe28d', x + random(6), y + random(h), 1, 2);
  }
  box('#282663', 0, 107, 384, 35);
  for (let i = 0; i < 480; i++) {
    box(['#52418e', '#393579', '#82509a', '#211e52'][i % 4], random(384), 107 + random(28), 2 + random(9));
  }
  for (let x = 66; x < 330; x += 7 + random(8)) {
    oval('#ff90611c', x, 104, 6, 4);
    box('#ffcd7d', x - 1, 103, 2, 2);
    for (let i = 0; i < 8; i++) box(i < 2 ? GOLD : '#fa817a88', x - random(4), 107 + 2 * i, 1 + random(6));
  }
}

function windowLight({ box, oval }, x, y, w, h) {
  oval('#ff673427', x, y + h / 2, w + 5, h + 4);
  box(INK, x - w - 2, y, w * 2 + 5, h + 2);
  oval(INK, x, y, w + 2);
  oval('#ff9944', x, y, w);
  box('#ffae4d', x - w, y, w * 2 + 1, h);
  box('#ffe780', x - w + 1, y, w * 2 - 1, h - 1);
  box('#fff7ad', x - w + 1, y + 1, w - 1, h - 3);
  box('#833935', x, y - w, 1, w + h);
  box('#833935', x - w, y + 1, w * 2 + 1);
  box('#cd7061', x - w - 2, y + h + 1, w * 2 + 5, 2);
  box('#ffb968', x - w - 1, y + h + 1, 2 * w + 1);
  oval('#ffa03018', x, y + 2, 2 * w + 4, h);
}

// A scalloped tile roof, built from the eaves up in overlapping courses.
function roof({ box }, x, y, half, rows, blue) {
  const [dark, shadow, tile, light] = blue
    ? ['#222052', '#28437b', '#2276a0', '#60c5cf']
    : ['#411d49', '#812951', '#bf3d56', '#fa7954'];
  for (let i = 0; i < rows; i++) {
    const r = half - i * 3, v = y - i * 4;
    box(INK, x - r - 2, v - 4, r * 2 + 5, 7);
    box(dark, x - r, v - 4, r * 2 + 1, 6);
    for (let u = x - r; u <= x + r - 4; u += 6) {
      const lit = (u + i) % 5 !== 0;
      box(shadow, u, v - 3, 5, 4);
      box(lit ? tile : shadow, u + 1, v - 3, 4, 3);
      box(lit ? light : tile, u + 1, v - 2, 2);
    }
    for (const s of [-1, 1]) {
      box(shadow, x + s * r - 1, v - 3, 3, 4);
      box(light, x + s * r, v - 3, 1, 3);
    }
  }
  const r = half - rows * 3 + 4;
  box(INK, x - r - 1, y - rows * 4 - 2, 2 * r + 3, 4);
  box(light, x - r, y - rows * 4 - 1, 2 * r + 1, 2);
}

function cottage(p, x, y, r, blue) {
  const { box } = p;
  box(INK, x - r, y, r * 2, 53);
  box('#673149', x - r + 2, y, 2 * r - 4, 45);
  box('#9c504a', x - r + 4, y + 6, 2 * r - 8, 31);
  for (let i = -r + 5; i < r - 5; i += 4) box('#6b3441', x + i, y + 4, 1, 34);
  for (const s of [-1, 1]) {
    box('#391f39', x + s * (r - 4) - 2, y, 5, 36);
    box('#c0745a', x + s * (r - 4) - 1, y, 1, 36);
    windowLight(p, x + s * Math.round(r * .53), y + 12, 4, 9);
  }
  box(INK, x - r, y + 24, 2 * r, 3);
  box('#e8905c', x - r, y + 24, 2 * r, 1);
  windowLight(p, x, y + 30, 5, 10);
  roof(p, x, y, r + 4, r > 24 ? 6 : 4, blue);
  box(INK, x - 8, y - 12, 17, 13);
  box('#bb5d4f', x - 7, y - 13, 15, 13);
  roof(p, x, y - 12, 10, 3, blue);
  windowLight(p, x, y - 7, 3, 5);
}

function clockTower(p) {
  const { box, oval } = p;
  box(INK, 29, 49, 31, 57);
  box('#693451', 31, 49, 27, 53);
  for (const x of [32, 55]) {
    box('#c16a5b', x, 49, 2, 48);
    box('#f5aa69', x, 54, 1, 24);
  }
  windowLight(p, 44, 83, 4, 9);
  for (const [r, c] of [[11, INK], [10, '#df7959'], [9, '#ffcf75'], [8, '#633550'], [7, CREAM]]) oval(c, 44, 65, r);
  for (let i = 0; i < 12; i++) box('#8f4146', 44 + Math.cos(i * Math.PI / 6) * 6, 65 + Math.sin(i * Math.PI / 6) * 6);
  box('#432043', 44, 60, 1, 6);
  for (let i = 0; i <= 3; i++) box('#432043', 44 + i, 65 + i, 2);
  box('#eb584c', 43, 64, 3, 3);
  roof(p, 44, 51, 20, 6, true);
  box('#e28558', 44, 14, 1, 13);
  oval(GOLD, 44, 14, 1);
}

function leaves({ box, oval }, x, y, size, random) {
  for (let i = 0; i < size; i++) {
    const u = x + random(size) - random(size), v = y + random(size) - (size >> 1);
    const r = 6 + random(9);
    oval('#141a39', u, v, r, r - 2);
    oval('#193354', u, v - 3, r - 1, r - 3);
    oval('#195667', u, v - 5, r - 3, r - 5);
    for (let j = 0; j < 14; j++) {
      const a = u + random(r) - (r >> 1), b = v - 2 - random(r - 2);
      box(j % 3 ? '#228078' : '#4aa579', a, b, 3);
      box('#237775', a + 1, b + 1, 3);
    }
  }
}

function lantern({ box, oval }, x, y, r) {
  for (const k of [4, 3, 2]) oval('#ff94391a', x, y, r * k);
  box('#6b2c3d', x, y + r, 1, 7);
  box(GOLD, x - 1, y + r + 4, 3, 3);
  oval('#852441', x, y, r + 1, r + 2);
  oval('#ff653d', x, y, r, r + 1);
  oval('#ffa633', x, y, r - 1, r);
  oval('#ffef88', x, y, r - 2, r);
  box('#ffffc5', x - 1, y - r + 1, 2, r + 2);
  for (const v of [y - r - 2, y + r + 1]) {
    box('#642637', x - r + 1, v, r * 2 - 1, 2);
    box(GOLD, x - r + 1, v, r * 2 - 1);
  }
}

function garland(p, x, y, end, h, sag, large) {
  const { box } = p;
  const height = t => y + (h - y) * t + sag * 4 * t * (1 - t);
  for (let u = x; u <= end; u++) {
    const base = height((u - x) / (end - x));
    box(INK, u, base, 1, 2);
    box('#f69259', u, base);
  }
  const count = Math.floor((end - x) / (large ? 12 : 8));
  for (let i = 0; i < count; i++) {
    const t = (i + .5) / count, u = x + t * (end - x), v = height(t) + 1;
    if (i % 3 === 1) {
      if (large) lantern(p, u, v + 5, 3);
      else {
        p.oval('#ffb94744', u, v + 1, 4);
        p.oval(CREAM, u, v + 1, 1);
      }
      continue;
    }
    for (let j = 0; j < (large ? 10 : 6); j++) {
      const r = (large ? 4 : 2) - (j >> 1);
      box(FLAGS[(i + x) % FLAGS.length], u - r, v + j, 2 * r + 1);
      box('#fff7ba99', u - r, v + j);
      box('#7c1e5766', u + r, v + j);
    }
  }
}

function waterfront(p, random) {
  const { box } = p;
  valley(p, random);
  cottage(p, 109, 105, 19, true);
  cottage(p, 271, 108, 19, false);
  clockTower(p);
  cottage(p, 70, 98, 22, false);
  cottage(p, 13, 90, 28, false);
  cottage(p, 309, 95, 25, false);
  box(INK, 364, 42, 11, 34);
  box('#914759', 365, 44, 8, 31);
  box('#db7670', 362, 42, 14, 3);
  cottage(p, 354, 79, 33, true);
  for (const x of [5, 135, 251, 383]) leaves(p, x, x === 5 || x === 383 ? 109 : 128, 16, random);
  for (const x of [78, 306]) {
    box(INK, x - 2, 62, 5, 75);
    box('#b5634d', x - 1, 63, 2, 70);
    p.oval(GOLD, x, 61, 2);
  }
  garland(p, 78, 63, 165, 88, 12, false);
  garland(p, 219, 88, 306, 63, 12, false);
  garland(p, 0, 40, 78, 63, 23, true);
  garland(p, 306, 63, 383, 33, 24, true);
  for (const x of [78, 306]) lantern(p, x, 73, 5);
  for (const x of [0, 383]) {
    leaves(p, x, 44, 16, random);
    leaves(p, x, 12, 24, random);
    const u = x ? 366 : 17;
    box(INK, u, 10, 1, 26);
    lantern(p, u, 38, 6);
  }
}

function stage(p, random) {
  const { box, oval } = p;
  // Back rail, warm boards, then the runner that comes down to the footlights.
  box(INK, 0, 132, 384, 84);
  box('#ba5661', 0, 133, 384, 4);
  box(GOLD, 0, 134, 384);
  for (let y = 138; y < 174; y += 6) {
    for (let x = -random(50); x < 384; x += 48) {
      box('#793449', x, y, 48, 6);
      box(['#c56050', '#b64849', '#d97151'][random(3)], x, y, 47, 5);
      box('#ffac61', x, y, 47);
      box('#ffa25e', x + random(30), y + 2, 12 + random(6));
      box('#852f42', x + 2, y + 3, 2);
    }
  }
  for (let d = 0; d < 38; d++) {
    const r = 91 + d * 2;
    box('#772340', 192 - r, 136 + d, 2 * r);
    box(d % 6 ? '#ad2548' : '#bf2f47', 195 - r, 136 + d, 2 * r - 6);
    for (const s of [-1, 1]) {
      box('#ffba55', 191 + s * (r - 3), 136 + d, 4);
      box('#ff7c47', 191 + s * (r - 10), 136 + d, 2);
    }
  }
  for (let x = 0; x < 384; x += 48) {
    // Scalloped velvet valance with a gold braid along each pleat.
    for (let i = 0; i < 48; i++) {
      const sag = 1 - ((i - 24) / 24) ** 2;
      const base = 185 + 12 * sag;
      box('#641643', x + i, 182, 1, base - 181);
      box('#ac2048', x + i, 182, 1, 2 + 7 * sag);
      box('#ee4046', x + i, 182, 1, 1 + 5 * sag);
      box('#ad2548', x + i, 182, 1, 3 * sag);
      box('#e87343', x + i, base - 2, 1, 2);
      box('#ffda6a', x + i, base - 2);
    }
    oval('#782445', x, 186, 4);
    oval(GOLD, x, 185, 3);
    oval('#fffa8a', x - 1, 184, 1);
    box('#ff9741', x - 1, 188, 3, 5);
  }
  box('#622338', 0, 174, 384, 9);
  box('#ff9d41', 0, 174, 384, 2);
  box('#ffde6a', 0, 174, 384);
  box('#d9543d', 0, 181, 384, 2);
  for (let x = 6; x < 384; x += 12) {
    oval('#ffad3322', x, 178, 8);
    oval('#ff842f', x, 178, 3);
    oval('#ffdb55', x, 178, 2);
    box('#fffed2', x - 1, 177, 3, 3);
  }
  for (const x of [10, 374]) {
    box(INK, x - 5, 112, 11, 50);
    box('#743248', x - 4, 112, 8, 49);
    box('#da7151', x - 3, 114, 2, 46);
    for (const y of [121, 131, 151, 156]) {
      box('#ac4943', x - 6, y, 13, 4);
      box(GOLD, x - 6, y, 13, 2);
    }
    lantern(p, x, 107, 9);
    for (let i = 0; i < 34; i++) {
      const u = x - 10 + random(21), v = 155 + random(18);
      oval('#154147', u, v + 2, 3, 4);
      oval('#4b9252', u, v + 1, 3, 2);
      oval(i % 2 ? '#ff5655' : '#ffb82e', u, v, 2);
      box(CREAM, u, v - 1, 2, 2);
    }
  }
}

// Heads seen from behind. Bake the three rows once and animate their bobs
// independently, so all the hoods, ears, ribbons and highlights cost one blit each.
function audience(random) {
  const sheet = document.createElement('canvas');
  sheet.width = 416;
  sheet.height = 96;
  const { oval, box } = brush(sheet.getContext('2d'));
  const people = [];
  for (const [row, r, baseline] of [[0, 5, 129], [1, 9, 204], [2, 12, 218]]) {
    const pitch = 2 * r + 2, y = row * 32 + 17;
    for (let i = 0; i * pitch < 402; i++) {
      const x = i * pitch + r + 1;
      const [shade, rim] = [
        ['#362453', '#a65067'], ['#22315a', '#6284ad'], ['#542044', '#e26d63'],
        ['#342153', '#9a6fae'], ['#173753', '#3f98a3'], ['#542b41', '#dd8663'],
      ][random(6)];
      const light = row === 0 ? '#dc876f' : '#ffbb74';
      const base = row === 0 ? '#24204b' : '#120f2e';
      box(base, x - r - 1, y + r / 2, pitch, row ? 14 - Math.floor(r / 2) : 4);
      oval(base, x, y, r + 1, r);
      oval(rim, x, y - 1, r, r - 1);
      oval(shade, x, y + 1, r, r);
      oval(base, x, y + 4, r - 1, r - 1);
      box(light, x - r / 2, y - r, r);
      if (!row) {
        if (i % 3 === 0) {
          oval(rim, x + 2, y - 5, 3);
          oval(shade, x + 2, y - 4, 2);
        }
        box(rim, x - r, y - 3, 10, 2);
        oval(i % 3 ? '#975266' : '#643953', x, y + 1, 4, 3);
        for (const s of [-1, 1]) {
          box(base, x + s * 2, y, 1, 2);
          box('#e48170', x + s * 3, y + 2);
        }
        box(i % 3 ? '#ffb579' : base, x - 1, y + 2, 3);
        box(shade, x - r, y + 4, r * 2, 2);
      } else if (i % 4 === 1) {
        for (const s of [-1, 1]) {
          const ear = x + s * (r - 3);
          for (let j = 0; j < 9; j++) {
            box(rim, ear - (j >> 1), y - 16 + j, 1 + 2 * (j >> 1));
            box(shade, ear - (j >> 1), y - 14 + j, 1 + 2 * (j >> 1));
          }
        }
      } else if (i % 4 === 2) {
        for (const s of [-1, 1]) {
          oval(rim, x + s * (r - 2), y - r + 2, 5, 5);
          oval(shade, x + s * (r - 2), y - r + 3, 5, 5);
          oval('#b43762', x + s * 3, y, 3, 2);
          box('#ff8b69', x + s * 3 - 1, y - 2, 2);
        }
      } else if (i % 4 === 3) {
        box(rim, x - r, y - 6, r * 2 + 1, 3);
        box(light, x - r + 2, y - 6, r * 2 - 3);
      }
      people.push({ row, r, sx: i * pitch, x: i * pitch - row * 7 - 4,
        y: baseline - 17 + random(5) - 2, phase: random(32), flag: row === 1 && i % 5 === 2 });
    }
  }
  return (p, ctx, time, cheer, front) => {
    for (const person of people) {
      const { row, r, sx, x, phase, flag } = person;
      if (Boolean(row) !== front) continue;
      const wave = Math.sin(time / 145 + phase * .4 + x * .04);
      const y = person.y - Math.round(Math.max(0, wave) * (cheer ? 5 : 2));
      if (flag) {
        const pole = x + 2 * r - 1;
        p.box('#572344', pole, y - 12, 2, 31);
        p.box('#ffb871', pole, y - 12, 1, 24);
        for (let d = 1; d <= 14; d++) {
          const h = y - 13 + Math.sin(time / 160 + d * .4) * 1.4;
          p.box(FLAGS[(sx / 20) % 6], pole + d, h, 1, 10 - (d >> 1));
          p.box(CREAM, pole + d, h);
        }
      } else if (row !== 2 && (phase % 3 || cheer)) {
        const hand = x + (wave > .2 ? 2 : -1), v = y + 8 - wave * 3 + (row ? 0 : 4);
        p.box(INK, hand - 1, v, 3, row ? 15 : 8);
        p.oval(row ? '#6c3658' : '#33234f', hand, v, row ? 3 : 2);
        p.box('#ffb377', hand - 1, v - (row ? 3 : 2), 3);
      }
      const h = row ? 32 : 24;
      ctx.drawImage(sheet, sx, row * 32, 2 * r + 2, h, x, y, 2 * r + 2, h);
    }
  };
}

// Fireworks go between sky and skyline. The opening in the crowd stays
// transparent so actors can enter from either side, behind the front row.
export function festivalVillage(p, ctx) {
  const random = scatter(629);
  night(p, random);
  const sky = p.copy();
  const layer = document.createElement('canvas');
  layer.width = 384;
  layer.height = 216;
  const village = brush(layer.getContext('2d'));
  waterfront(village, random);
  stage(village, random);
  const crowd = audience(random);
  return {
    sky,
    square(time) {
      ctx.drawImage(layer, 0, 0);
      // The little pennant above the clock and reflected points of light.
      for (let i = 0; i < 15; i++) {
        const y = 16 + Math.sin(time / 220 - i * .4) * 1.4;
        p.box('#f7425a', 45 + i, y, 1, 8 - (i >> 1));
        p.box(GOLD, 45 + i, y);
      }
      for (let i = 0; i < 8; i++) {
        const phase = Math.sin(time / 360 + i);
        p.box(i % 2 ? '#ffb470' : '#ab87ff', 141 + i * 14 + phase * 4, 110 + i % 4 * 3, 3 + 2 * phase);
      }
      for (let i = 0; i < 32; i++) {
        if ((i + Math.floor(time / 130)) % 5 === 0) glint(p, 6 + i * 12, 178, CREAM, 3);
      }
    },
    crowd: (time, cheer, front) => crowd(p, ctx, time, cheer, front),
  };
}
