import { BAKE_MS, BUN, DOUGH, STATIONS, STATION_RADIUS } from '../shared/coop.js';
import { fieldSurface, scatter, sceneryFrame } from './field-surface.js';
import { CREAM, GOLD, INK } from './landscape.js';

const crust = '#b24d29', honey = '#ff9c34';
const labels = {
  A: '010101111101101', C: '111100100100111', D: '110101101101110',
  E: '111100110100111', G: '111100101101111', H: '101101111101101',
  K: '101101110101101', N: '1000111001101011001110001', O: '111101101101111',
  R: '110101110101101', T: '111010010010010', U: '101101101101111', V: '101101101101010',
};

function sign({ box }, text, x, y) {
  const width = [...text].reduce((sum, c) => sum + labels[c].length / 5 + 1, -1) * 2;
  box(INK, x - width / 2 - 4, y - 4, width + 8, 19);
  box('#85403b', x - width / 2 - 3, y - 3, width + 6, 16);
  x -= width / 2;
  for (const c of text) {
    const bits = labels[c], w = bits.length / 5;
    for (let i = 0; i < bits.length; i++) {
      if (bits[i] === '1') box(CREAM, x + i % w * 2, y + Math.floor(i / w) * 2, 2, 2);
    }
    x += w * 2 + 2;
  }
}

function roll({ box, oval }, x, y, baked) {
  oval(INK, x, y, 12, 9);
  oval(baked ? crust : '#c48a69', x, y, 11, 8);
  oval(baked ? honey : CREAM, x, y - 2, 10, 6);
  for (const d of [-5, 0, 5]) {
    box(baked ? CREAM : '#fffdf3', x + d - 1, y - 5, 3, 2);
    box(baked ? CREAM : '#fffdf3', x + d - 2, y - 3, 3, 2);
  }
}

function kitchen(p, w, h, pad) {
  const { box, oval } = p, random = scatter(78);
  box('#562b3c', 0, 0, w, h);
  for (let x = 0; x < w; x += 16) {
    for (let y = 0; y < h; y += 16) {
      box((x + y) % 32 ? '#d69b69' : '#e8b77a', x, y, 16, 16);
      box('#7a394640', x, y, 16);
      box('#fada9833', x, y, 1, 16);
    }
  }
  for (const x of [0, w - pad]) {
    box('#4c2637', x, 0, pad, h);
    for (let y = 0; y < h; y += 32) {
      box('#894539', x + 2, y, 20, 30);
      box('#bd6541', x + 2, y, 20, 2);
      oval(INK, x + 12, y + 17, 9);
      oval('#c07b4a', x + 12, y + 16, 8);
      for (let i = 0; i < 6; i++) {
        const u = x + 8 + random(9), v = y + 12 + random(8);
        oval(random(2) ? '#dd473e' : GOLD, u, v, 3);
        box('#57b35e', u - 1, v - 4, 3, 2);
      }
    }
  }
  for (const y of [0, h - pad]) {
    box('#4b2535', 0, y, w, pad);
    for (let x = 0; x < w; x += 32) {
      box('#b85838', x + 1, y + 2, 30, pad - 6);
      box('#f29d51', x + 1, y + 2, 30, 3);
      roll(p, x + 16, y + 12, true);
    }
  }
  // Scalloped shop awning and a pair of woven runners.
  for (let x = 0; x < w; x += 16) {
    const tint = x % 32 ? '#ffe3a2' : '#dd4552';
    box(tint, x, 0, 16, 16);
    oval(x % 32 ? '#cc865a' : '#94304b', x + 8, 17, 8, 7);
    oval(tint, x + 8, 14, 8, 7);
  }
  for (const x of [pad + 4, w / 2 + 7]) {
    box('#5d3443', x, 81, 133, 78);
    box('#a24d45', x + 2, 83, 129, 74);
    box('#ea9b52', x + 3, 85, 127, 70);
    box('#974349', x + 4, 87, 125, 66);
    for (let i = 7; i < 132; i += 8) {
      for (const y of [90, 149]) box('#bd6350', x + i, y, 3, 2);
    }
  }
  STATIONS.forEach(({ x, y }, i) => {
    sign(p, ['DOUGH', 'OVEN', 'RACK', 'COUNTER'][i], (x + pad * 2) / 2, (y + pad * 2) / 2 + 47);
  });
  const restore = p.copy();
  return (state, beat) => {
    restore();
    const mid = w / 2, y = h / 2;
    for (const [i, station] of STATIONS.entries()) {
      const x = pad + station.x / 2;
      oval(INK, x, y + 2, 21);
      oval(i < 2 ? '#409599' : '#b46430', x, y, 19);
      oval('#392542', x, y, 16);
      if (i === 0) roll(p, x, y, false);
      if (i === 1) {
        oval('#c66337', x, y, 14);
        box('#843342', x - 14, y, 29, 14);
        oval(INK, x, y, 10);
        box(INK, x - 10, y, 21, 10);
        for (let j = -7; j < 9; j += 5) {
          const r = 4 + (beat + j + 8) % 5;
          oval('#ff592a', x + j, y + 8 - r, 3, r);
          oval(GOLD, x + j, y + 5, 2, 3);
        }
      }
      if (i === 2) {
        box('#a26443', x - 13, y + 3, 27, 8);
        box(GOLD, x - 14, y + 2, 29, 2);
        if (state.team.ready) roll(p, x, y - 4, true);
      }
      if (i === 3) {
        oval(GOLD, x, y, 11, 9);
        box('#fff5a3', x - 2, y - 12, 5, 4);
        box('#fff5a3', x - 7, y - 5, 3, 5);
        box(INK, x - 12, y + 3, 25, 7);
        box('#d89655', x - 13, y + 6, 27, 3);
      }
    }
    for (const x of [mid - 74, mid + 74]) {
      for (let i = 0; i < 3; i++) {
        const u = x - 13 + i * 9;
        for (let d = -5; d <= 5; d++) box(beat % 3 === i ? '#fff5b8' : '#da8758', u - Math.abs(d), y + d, 4);
      }
    }
    for (const bun of state.entities) {
      const t = 1 - (bun.due - state.roundElapsedMs) / BAKE_MS;
      roll(p, mid - 30 + 60 * t, y - 48 - Math.sin(t * Math.PI) * 12, t >= .5);
    }
  };
}

export function drawBakery(g, state, pad, now, playerId) {
  const paint = fieldSurface(g.scene, 'bakery', (p, w, h) => kitchen(p, w, h, pad / 2));
  paint(state, sceneryFrame(now));
  const me = state.players[playerId];
  for (const [i, station] of STATIONS.entries()) {
    const target = me?.participating && (me.haul === DOUGH ? i === 1 : me.haul === BUN ? i === 3
      : i === 0 || i === 2 && state.team.ready);
    g.lineStyle(target ? 5 : 2, target ? 0xfffebc : 0xe5ab78).strokeCircle(pad + station.x, pad + station.y, STATION_RADIUS);
  }
}

export function markBaker(g, player, x, y, size) {
  if (!player.haul || !player.connected) return;
  const u = x + 18 * size, v = y - 16 * size;
  g.fillStyle(0x251832).fillEllipse(u, v, 30, 23);
  g.fillStyle(player.haul === BUN ? 0xff902c : 0xffecb8).fillEllipse(u, v - 1, 25, 18);
  g.fillStyle(player.haul === BUN ? 0xb84224 : 0xffffff);
  for (const d of [-6, 0, 6]) g.fillRect(u + d - 2, v - 6, 3, 6);
}
